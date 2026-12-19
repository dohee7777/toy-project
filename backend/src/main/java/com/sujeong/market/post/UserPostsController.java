package com.sujeong.market.post;

import com.sujeong.market.auth.AuthInterceptor;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import com.sujeong.market.user.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

// 상대 프로필의 글 목록 (PF-01). 마감(CLOSED) 글은 빼고 보여줌.
@RestController
@RequestMapping("/api/users")
public class UserPostsController {

    private static final List<String> STATUSES = List.of(
            "ON_SALE", "AVAILABLE", "OPEN", "RESERVED", "RENTING", "SOLD", "DONE");

    private final PostRepository postRepository;
    private final UserRepository userRepository;
    private final PostCardMapper cardMapper;

    public UserPostsController(PostRepository postRepository, UserRepository userRepository,
                               PostCardMapper cardMapper) {
        this.postRepository = postRepository;
        this.userRepository = userRepository;
        this.cardMapper = cardMapper;
    }

    private static ApiException bad(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", message);
    }

    @GetMapping("/{id}/posts")
    @Transactional(readOnly = true)
    public ApiResponse<Map<String, Object>> userPosts(
            @PathVariable Long id,
            @RequestParam(required = false) String direction,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "latest") String sort,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String cursor,
            @RequestParam(defaultValue = "20") int size,
            HttpServletRequest request) {

        Long viewerId = (Long) request.getAttribute(AuthInterceptor.USER_ID);

        if (!userRepository.existsById(id)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "사용자를 찾을 수 없어요.");
        }
        if (direction != null && !"OFFER".equals(direction) && !"REQUEST".equals(direction)) {
            throw bad("direction이 올바르지 않아요.");
        }
        if (status != null && !STATUSES.contains(status)) {
            throw bad("status가 올바르지 않아요.");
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
                .filter(p -> id.equals(p.getAuthorId()))
                .filter(p -> !"CLOSED".equals(p.getStatus()))
                .filter(p -> direction == null || direction.equals(p.getDirection()))
                .filter(p -> status == null || status.equals(p.getStatus()))
                .filter(p -> keyword.isEmpty() || matchesKeyword(p, keyword))
                .sorted(order)
                .toList();

        int total = filtered.size();
        int from = Math.min(offset, total);
        int to = Math.min(offset + size, total);
        List<Post> page = filtered.subList(from, to);

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("items", cardMapper.toCards(page, viewerId));
        data.put("nextCursor", to < total ? String.valueOf(to) : null);
        data.put("total", total);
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