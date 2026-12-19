package com.sujeong.market.ai;

import com.sujeong.market.auth.AuthInterceptor;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.common.ApiResponse;
import com.sujeong.market.post.Post;
import com.sujeong.market.post.PostCardMapper;
import com.sujeong.market.post.PostRepository;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

// 명세 4번: AI 추천·금지 품목(ai-suggest), 등록 후 매칭 목록(matches)
@RestController
@RequestMapping("/api/posts")
public class AiController {

    private final AiService aiService;
    private final PostRepository postRepository;
    private final UserRepository userRepository;
    private final PostCardMapper cardMapper;
    private final MatchService matchService;

    public AiController(AiService aiService, PostRepository postRepository, UserRepository userRepository,
                        PostCardMapper cardMapper, MatchService matchService) {
        this.aiService = aiService;
        this.postRepository = postRepository;
        this.userRepository = userRepository;
        this.cardMapper = cardMapper;
        this.matchService = matchService;
    }

    public record SuggestRequest(String title, String description) {}

    // ================= 추천 카테고리·태그 + 금지 품목 검사 =================
    @PostMapping("/ai-suggest")
    @Transactional
    public ApiResponse<Map<String, Object>> suggest(@RequestBody SuggestRequest req, HttpServletRequest request) {
        User user = currentUser(request);
        checkCanWrite(user);

        String title = (req == null || req.title() == null) ? "" : req.title().trim();
        if (title.isEmpty() || title.length() > 255) throw bad("제목은 1~255자로 입력해 주세요.");
        String description = (req.description() == null) ? "" : req.description();
        if (description.length() > 5000) throw bad("설명은 5000자까지 가능해요.");

        return ApiResponse.ok(aiService.suggest(user.getId(), title, description));
    }

    // ================= 등록 후 매칭 목록 =================
    // 매칭된 글 작성자에게 알림도 보냄 (이미 보낸 알림은 다시 안 보냄). 글 등록 직후에도 서버가 따로 보냄
    @GetMapping("/{id}/matches")
    @Transactional
    public ApiResponse<Map<String, Object>> matches(@PathVariable Long id, HttpServletRequest request) {
        Long viewerId = (Long) request.getAttribute(AuthInterceptor.USER_ID);
        Post post = postRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "글을 찾을 수 없어요."));
        boolean offer = "OFFER".equals(post.getDirection());

        MatchService.Result r = matchService.find(post);
        List<Post> matched = r.posts();
        int notified = matched.isEmpty() ? 0 : matchService.notifyMatches(post.getId(), matched);

        List<Map<String, Object>> items = new ArrayList<>();
        List<Map<String, Object>> cards = cardMapper.toCards(matched, viewerId);
        for (int i = 0; i < matched.size(); i++) {
            Map<String, Object> card = new LinkedHashMap<>(cards.get(i));
            card.put("score", Math.round(r.scores().get(matched.get(i).getId()) * 1000) / 1000.0);
            items.add(card);
        }

        Map<String, Object> data = new LinkedHashMap<>();
        if (offer) data.put("notifiedCount", notified);   // 매칭 알림을 받은 구해요 작성자 수
        data.put("items", items);
        return ApiResponse.ok(data);
    }

    // 글쓰기 제한 계정 (글 등록과 같은 코드)
    private static void checkCanWrite(User user) {
        switch (user.getVerifyStatus()) {
            case "SUSPENDED" -> throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_SUSPENDED", "이용이 정지된 계정이에요.");
            case "GRADUATED" -> throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_GRADUATED", "졸업한 계정은 글을 쓸 수 없어요.");
            case "UNVERIFIED" -> throw new ApiException(HttpStatus.FORBIDDEN, "REVERIFY_REQUIRED", "재인증 후 글을 쓸 수 있어요.");
            default -> { }
        }
    }

    private User currentUser(HttpServletRequest request) {
        Long userId = (Long) request.getAttribute(AuthInterceptor.USER_ID);
        return userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "다시 로그인해 주세요."));
    }

    private static ApiException bad(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", message);
    }
}