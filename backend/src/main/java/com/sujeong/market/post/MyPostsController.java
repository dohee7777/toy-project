package com.sujeong.market.post;

import com.sujeong.market.auth.AuthInterceptor;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

// 내 글 관리 (MY-02). 마감(CLOSED) 글도 포함.
@RestController
@RequestMapping("/api/users/me")
public class MyPostsController {

    private static final List<String> STATUSES = List.of(
            "ON_SALE", "AVAILABLE", "OPEN", "RESERVED", "RENTING", "SOLD", "DONE", "CLOSED");

    private final PostRepository postRepository;
    private final PostCardMapper cardMapper;
    private final BumpService bumpService;

    public MyPostsController(PostRepository postRepository, PostCardMapper cardMapper,
                             BumpService bumpService) {
        this.postRepository = postRepository;
        this.cardMapper = cardMapper;
        this.bumpService = bumpService;
    }

    private static ApiException bad(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", message);
    }

    // status는 여러 개 가능: status=ON_SALE,AVAILABLE (쉼표) 또는 status=A&status=B
    @GetMapping("/posts")
    @Transactional(readOnly = true)
    public ApiResponse<Map<String, Object>> myPosts(
            @RequestParam(required = false) String direction,
            @RequestParam(required = false) List<String> status,
            @RequestParam(defaultValue = "latest") String sort,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String cursor,
            @RequestParam(defaultValue = "20") int size,
            HttpServletRequest request) {

        Long userId = (Long) request.getAttribute(AuthInterceptor.USER_ID);

        if (direction != null && !"OFFER".equals(direction) && !"REQUEST".equals(direction)) {
            throw bad("direction이 올바르지 않아요.");
        }
        if (status != null) {
            for (String s : status) {
                if (!STATUSES.contains(s)) throw bad("status가 올바르지 않아요.");
            }
        }
        if (!"latest".equals(sort) && !"price".equals(sort)) {
            throw bad("sort가 올바르지 않아요.");
        }
        if (size < 1) size = 1;
        if (size > 50) size = 50;

        int offset = 0;
        if (cursor != null && !cursor.isBlank()) {
            try {
                offset = Integer.parseInt(cursor);
            } catch (NumberFormatException e) {
                throw bad("cursor가 올바르지 않아요.");
            }
            if (offset < 0) throw bad("cursor가 올바르지 않아요.");
        }

        String keyword = (q == null) ? "" : q.trim().toLowerCase();

        Comparator<Post> latest = Comparator
                .comparing((Post p) -> p.getBumpedAt() != null ? p.getBumpedAt() : p.getCreatedAt())
                .reversed()
                .thenComparing(Post::getId, Comparator.reverseOrder());
        Comparator<Post> order = "price".equals(sort)
                ? Comparator.comparing(Post::getPrice, Comparator.nullsLast(Comparator.<Integer>naturalOrder()))
                .thenComparing(latest)
                : latest;

        List<Post> filtered = postRepository.findAll().stream()
                .filter(p -> userId.equals(p.getAuthorId()))
                .filter(p -> direction == null || direction.equals(p.getDirection()))
                .filter(p -> status == null || status.isEmpty() || status.contains(p.getStatus()))
                .filter(p -> keyword.isEmpty() || matchesKeyword(p, keyword))
                .sorted(order)
                .toList();

        int total = filtered.size();
        int from = Math.min(offset, total);
        int to = Math.min(offset + size, total);
        List<Post> page = filtered.subList(from, to);

        // 글 카드에 끌올 정보(bump)를 붙임
        List<Map<String, Object>> cards = cardMapper.toCards(page, userId);
        for (int i = 0; i < page.size(); i++) {
            Map<String, Object> bump = new LinkedHashMap<>();
            bump.put("remainingToday", bumpService.remainingToday(userId));
            bump.put("nextAvailableAt", PostCardMapper.iso(bumpService.nextAvailableAt(page.get(i))));
            cards.get(i).put("bump", bump);
        }

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("items", cards);
        data.put("nextCursor", to < total ? String.valueOf(to) : null);
        data.put("total", total);
        data.put("remainingBumpToday", bumpService.remainingToday(userId));
        return ApiResponse.ok(data);
    }

    private static boolean matchesKeyword(Post p, String keyword) {
        if (p.getTitle().toLowerCase().contains(keyword)) return true;
        if (p.getDescription() != null && p.getDescription().toLowerCase().contains(keyword)) return true;
        for (String tag : p.getTags()) {
            if (tag.toLowerCase().contains(keyword)) return true;
        }
        return false;
    }
}