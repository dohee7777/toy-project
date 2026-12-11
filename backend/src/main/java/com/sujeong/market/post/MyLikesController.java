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

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

// 내가 찜한 글 목록 (MY-01). 최근에 찜한 글이 위.
@RestController
@RequestMapping("/api/users/me")
public class MyLikesController {

    private final PostLikeRepository likeRepository;
    private final PostRepository postRepository;
    private final PostCardMapper cardMapper;

    public MyLikesController(PostLikeRepository likeRepository, PostRepository postRepository,
                             PostCardMapper cardMapper) {
        this.likeRepository = likeRepository;
        this.postRepository = postRepository;
        this.cardMapper = cardMapper;
    }

    private static ApiException bad(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", message);
    }

    @GetMapping("/likes")
    @Transactional(readOnly = true)
    public ApiResponse<Map<String, Object>> likes(
            @RequestParam(required = false) String cursor,
            @RequestParam(defaultValue = "20") int size,
            HttpServletRequest request) {

        Long userId = (Long) request.getAttribute(AuthInterceptor.USER_ID);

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

        // 찜한 순서(최근 먼저)대로 글을 모음. 지워진 글은 건너뜀.
        List<PostLike> likes = likeRepository.findByUserIdOrderByCreatedAtDescIdDesc(userId);
        List<Long> postIds = likes.stream().map(PostLike::getPostId).toList();
        Map<Long, Post> postMap = new HashMap<>();
        for (Post p : postRepository.findAllById(postIds)) {
            postMap.put(p.getId(), p);
        }
        List<Post> ordered = new ArrayList<>();
        for (Long postId : postIds) {
            Post p = postMap.get(postId);
            if (p != null) ordered.add(p);
        }

        int total = ordered.size();
        int from = Math.min(offset, total);
        int to = Math.min(offset + size, total);
        List<Post> page = ordered.subList(from, to);

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("items", cardMapper.toCards(page, userId));
        data.put("nextCursor", to < total ? String.valueOf(to) : null);
        return ApiResponse.ok(data);
    }
}