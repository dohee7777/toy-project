package com.sujeong.market.post;

import com.sujeong.market.auth.AuthInterceptor;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/posts")
public class PostStatusController {

    private static final List<String> ALL_STATUSES =
            List.of("ON_SALE", "AVAILABLE", "OPEN", "RESERVED", "SOLD", "DONE", "RENTING", "CLOSED");

    private final PostRepository postRepository;

    public PostStatusController(PostRepository postRepository) {
        this.postRepository = postRepository;
    }

    public record StatusRequest(String status) {}

    @PatchMapping("/{id}/status")
    @Transactional
    public ApiResponse<Map<String, Object>> changeStatus(@PathVariable Long id,
                                                         @RequestBody StatusRequest req,
                                                         HttpServletRequest request) {
        if (req.status() == null || !ALL_STATUSES.contains(req.status())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", "status가 올바르지 않아요.");
        }

        Long userId = (Long) request.getAttribute(AuthInterceptor.USER_ID);
        Post post = postRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "글을 찾을 수 없어요."));
        if (!post.getAuthorId().equals(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "내 글만 상태를 바꿀 수 있어요.");
        }

        String current = post.getStatus();
        String next = req.status();
        String base = baseStatus(post);   // 이 글의 기본 상태 (ON_SALE / AVAILABLE / OPEN)

        if (!isAllowed(current, next, base)) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_STATE", "바꿀 수 없는 상태예요.");
        }
        post.setStatus(next);

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("status", post.getStatus());
        return ApiResponse.ok(data);
    }

    private static String baseStatus(Post post) {
        if ("REQUEST".equals(post.getDirection())) return "OPEN";
        if (post.getMethods().contains("RENT")) return "AVAILABLE";
        return "ON_SALE";
    }

    // 작성자가 직접 바꿀 수 있는 전이만 허용
    private static boolean isAllowed(String current, String next, String base) {
        // 기본 상태 또는 예약 중일 때만 작성자가 바꿀 수 있음
        if (!current.equals(base) && !"RESERVED".equals(current)) return false;
        if (current.equals(next)) return false;

        if ("RESERVED".equals(next)) return current.equals(base);        // 기본 → 예약 중
        if (next.equals(base)) return "RESERVED".equals(current);         // 예약 중 → 기본 복귀
        if ("SOLD".equals(next)) return "ON_SALE".equals(base);           // 판매·교환 글만 판매 완료
        if ("DONE".equals(next)) return "OPEN".equals(base);              // 구해요 글만 완료
        return false;   // RENTING, CLOSED 등은 작성자가 직접 못 바꿈
    }
}