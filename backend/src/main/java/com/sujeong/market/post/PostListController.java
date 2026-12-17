package com.sujeong.market.post;

import com.sujeong.market.auth.AuthInterceptor;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import com.sujeong.market.meta.MetaController;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/posts")
public class PostListController {

    private final PostRepository postRepository;
    private final UserRepository userRepository;
    private final PostCardMapper cardMapper;

    public PostListController(PostRepository postRepository, UserRepository userRepository,
                              PostCardMapper cardMapper) {
        this.postRepository = postRepository;
        this.userRepository = userRepository;
        this.cardMapper = cardMapper;
    }

    private static ApiException bad(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", message);
    }

    @GetMapping
    @Transactional(readOnly = true)
    public ApiResponse<Map<String, Object>> list(
            @RequestParam(required = false) String direction,
            @RequestParam(required = false) List<String> methods,
            @RequestParam(required = false) String campus,
            @RequestParam(required = false) List<String> categories,
            @RequestParam(required = false) String department,
            @RequestParam(required = false) Integer minPrice,
            @RequestParam(required = false) Integer maxPrice,
            @RequestParam(defaultValue = "false") boolean giveawayOnly,
            @RequestParam(defaultValue = "false") boolean hideDone,
            @RequestParam(defaultValue = "false") boolean hideReserved,
            @RequestParam(required = false) List<String> bookCondition,
            @RequestParam(defaultValue = "latest") String sort,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String cursor,
            @RequestParam(defaultValue = "20") int size,
            HttpServletRequest request) {

        Long userId = (Long) request.getAttribute(AuthInterceptor.USER_ID);

        if (direction != null && !"OFFER".equals(direction) && !"REQUEST".equals(direction)) {
            throw bad("direction이 올바르지 않아요.");
        }
        if (campus != null && !"SUJEONG".equals(campus) && !"UNJEONG".equals(campus)) {
            throw bad("campus가 올바르지 않아요.");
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

        List<Post> all = postRepository.findAll();

        // 학과 필터를 쓸 때만 작성자 정보를 미리 가져옴
        Map<Long, User> authors = new HashMap<>();
        boolean useDept = department != null && !department.isBlank();
        if (useDept) {
            List<Long> ids = all.stream().map(Post::getAuthorId).distinct().toList();
            for (User u : userRepository.findAllById(ids)) {
                authors.put(u.getId(), u);
            }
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

        List<Post> filtered = all.stream()
                .filter(p -> !"CLOSED".equals(p.getStatus()))
                .filter(p -> direction == null || direction.equals(p.getDirection()))
                .filter(p -> methods == null || methods.isEmpty()
                        || p.getMethods().stream().anyMatch(methods::contains))
                .filter(p -> campus == null || campus.equals(p.getCampus()))
                .filter(p -> categories == null || categories.isEmpty() || categories.contains(p.getCategory()))
                .filter(p -> !useDept || departmentMatches(authors.get(p.getAuthorId()), department))
                .filter(p -> minPrice == null || (p.getPrice() != null && p.getPrice() >= minPrice))
                .filter(p -> maxPrice == null || (p.getPrice() != null && p.getPrice() <= maxPrice))
                .filter(p -> !giveawayOnly || ("OFFER".equals(p.getDirection())
                        && p.getMethods().contains("SELL")
                        && p.getPrice() != null && p.getPrice() == 0))
                .filter(p -> !hideDone || !("SOLD".equals(p.getStatus()) || "DONE".equals(p.getStatus())))
                .filter(p -> !hideReserved || !"RESERVED".equals(p.getStatus()))
                .filter(p -> bookCondition == null || bookCondition.isEmpty()
                        || p.getConditionBook().containsAll(bookCondition))
                .filter(p -> keyword.isEmpty() || matchesKeyword(p, keyword))
                .sorted(order)
                .toList();

        int total = filtered.size();
        int from = Math.min(offset, total);
        int to = Math.min(offset + size, total);
        List<Post> page = filtered.subList(from, to);

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("items", cardMapper.toCards(page, userId));
        data.put("nextCursor", to < total ? String.valueOf(to) : null);
        return ApiResponse.ok(data);
    }

    private static boolean departmentMatches(User author, String department) {
        if (author == null) return false;
        for (String code : author.getDepartments().split(",")) {
            if (code.equals(department) || department.equals(MetaController.departmentName(code))) {
                return true;
            }
        }
        return false;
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