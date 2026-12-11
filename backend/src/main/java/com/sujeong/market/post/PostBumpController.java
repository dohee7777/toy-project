package com.sujeong.market.post;

import com.sujeong.market.auth.AuthInterceptor;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/posts")
public class PostBumpController {

    private final PostRepository postRepository;
    private final BumpService bumpService;

    public PostBumpController(PostRepository postRepository, BumpService bumpService) {
        this.postRepository = postRepository;
        this.bumpService = bumpService;
    }

    @PostMapping("/{id}/bump")
    @Transactional
    public ApiResponse<Map<String, Object>> bump(@PathVariable Long id, HttpServletRequest request) {
        Long userId = (Long) request.getAttribute(AuthInterceptor.USER_ID);
        Post post = postRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "글을 찾을 수 없어요."));
        if (!post.getAuthorId().equals(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "내 글만 끌어올릴 수 있어요.");
        }
        if (List.of("CLOSED", "SOLD", "DONE").contains(post.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_STATE", "끌어올릴 수 없는 글이에요.");
        }

        // 글당 24시간 간격
        if (bumpService.nextAvailableAt(post) != null) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "BUMP_TOO_SOON",
                    "이 글은 끌올한 지 24시간이 지나야 다시 끌올할 수 있어요.");
        }
        // 유저당 하루 5회
        int remainingBefore = bumpService.remainingToday(userId);
        if (remainingBefore <= 0) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "BUMP_LIMIT_EXCEEDED",
                    "오늘 끌올 횟수(5회)를 모두 썼어요.");
        }

        LocalDateTime now = bumpService.now();
        post.setBumpedAt(now);
        bumpService.record(userId, post.getId(), now);

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("bumpedAt", PostCardMapper.iso(now));
        data.put("remainingToday", remainingBefore - 1);
        data.put("nextAvailableAt", PostCardMapper.iso(bumpService.intervalEnd(now)));
        return ApiResponse.ok(data);
    }
}