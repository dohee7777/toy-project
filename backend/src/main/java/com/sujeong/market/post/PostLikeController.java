package com.sujeong.market.post;

import com.sujeong.market.auth.AuthInterceptor;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.PersistenceContext;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/posts")
public class PostLikeController {

    @PersistenceContext
    private EntityManager em;

    private final PostLikeRepository likeRepository;

    public PostLikeController(PostLikeRepository likeRepository) {
        this.likeRepository = likeRepository;
    }

    // 찜 켜기. 이미 찜한 글이면 그대로 (에러 없이 같은 결과)
    @PostMapping("/{id}/likes")
    @Transactional
    public ApiResponse<Map<String, Object>> like(@PathVariable Long id, HttpServletRequest request) {
        Long userId = (Long) request.getAttribute(AuthInterceptor.USER_ID);
        Post post = findPostLocked(id);   // 글 행을 잠가서 동시에 눌러도 한 줄로 처리

        if (!likeRepository.existsByUserIdAndPostId(userId, id)) {
            likeRepository.save(new PostLike(userId, id));
            post.setLikeCount(post.getLikeCount() + 1);
        }
        return ApiResponse.ok(result(true, post.getLikeCount()));
    }

    // 찜 끄기. 찜한 적 없어도 에러 없이 같은 결과
    @DeleteMapping("/{id}/likes")
    @Transactional
    public ApiResponse<Map<String, Object>> unlike(@PathVariable Long id, HttpServletRequest request) {
        Long userId = (Long) request.getAttribute(AuthInterceptor.USER_ID);
        Post post = findPostLocked(id);

        likeRepository.findByUserIdAndPostId(userId, id).ifPresent(like -> {
            likeRepository.delete(like);
            post.setLikeCount(Math.max(0, post.getLikeCount() - 1));
        });
        return ApiResponse.ok(result(false, post.getLikeCount()));
    }

    private Post findPostLocked(Long id) {
        Post post = em.find(Post.class, id, LockModeType.PESSIMISTIC_WRITE);
        if (post == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "글을 찾을 수 없어요.");
        }
        return post;
    }

    private static Map<String, Object> result(boolean isLiked, int likeCount) {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("isLiked", isLiked);
        data.put("likeCount", likeCount);
        return data;
    }
}