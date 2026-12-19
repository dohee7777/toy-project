package com.sujeong.market.review;

import com.sujeong.market.auth.AuthInterceptor;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

// 명세 9번 ⭐ 후기
@RestController
public class ReviewController {

    private final ReviewService reviewService;

    public ReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    public record WriteRequest(Integer rating, List<String> goodPoints, String comment) {}

    @PostMapping("/api/transactions/{id}/reviews")
    public ApiResponse<Map<String, Object>> write(@PathVariable Long id, @RequestBody WriteRequest req,
                                                  HttpServletRequest request) {
        if (req == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", "요청 형식이 올바르지 않아요.");
        }
        return ApiResponse.ok(reviewService.write(userId(request), id, req.rating(), req.goodPoints(), req.comment()));
    }

    @GetMapping("/api/users/me/reviews")
    public ApiResponse<Map<String, Object>> mine(@RequestParam(required = false) String cursor,
                                                 @RequestParam(defaultValue = "20") int size,
                                                 HttpServletRequest request) {
        return ApiResponse.ok(reviewService.received(userId(request), cursor, size));
    }

    @GetMapping("/api/users/{id}/reviews")
    public ApiResponse<Map<String, Object>> received(@PathVariable Long id,
                                                     @RequestParam(required = false) String cursor,
                                                     @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(reviewService.received(id, cursor, size));
    }

    // 후기 쓰기 화면의 "좋았던 점" 선택지
    @GetMapping("/api/meta/review-points")
    public ApiResponse<List<Map<String, Object>>> points() {
        return ApiResponse.ok(ReviewService.points());
    }

    private static Long userId(HttpServletRequest request) {
        return (Long) request.getAttribute(AuthInterceptor.USER_ID);
    }
}
