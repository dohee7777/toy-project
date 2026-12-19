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
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

// 명세 4번: AI 추천·금지 품목(ai-suggest), 등록 후 매칭 목록(matches)
@RestController
@RequestMapping("/api/posts")
public class AiController {

    private static final List<String> TRADABLE = List.of("ON_SALE", "AVAILABLE", "OPEN");
    private static final int MAX_MATCHES = 20;

    private final AiService aiService;
    private final PostRepository postRepository;
    private final UserRepository userRepository;
    private final PostCardMapper cardMapper;
    private final double threshold;

    public AiController(AiService aiService, PostRepository postRepository, UserRepository userRepository,
                        PostCardMapper cardMapper,
                        @Value("${matching.threshold:0.90}") double threshold) {
        this.aiService = aiService;
        this.postRepository = postRepository;
        this.userRepository = userRepository;
        this.cardMapper = cardMapper;
        this.threshold = threshold;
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
    @GetMapping("/{id}/matches")
    @Transactional
    public ApiResponse<Map<String, Object>> matches(@PathVariable Long id, HttpServletRequest request) {
        Long viewerId = (Long) request.getAttribute(AuthInterceptor.USER_ID);
        Post post = postRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "글을 찾을 수 없어요."));
        boolean offer = "OFFER".equals(post.getDirection());

        List<Map<String, Object>> items = new ArrayList<>();
        List<Double> base = "CLOSED".equals(post.getStatus()) ? null : aiService.vectorOf(post);

        if (base != null) {
            // 1) 거래 조건으로 먼저 거름
            List<Post> candidates = postRepository.findAll().stream()
                    .filter(c -> !c.getId().equals(post.getId()))
                    .filter(c -> !c.getAuthorId().equals(post.getAuthorId()))
                    .filter(c -> !c.getDirection().equals(post.getDirection()))
                    .filter(c -> TRADABLE.contains(c.getStatus()))
                    .filter(c -> methodsMatch(post, c))
                    .filter(c -> campusMatch(post, c))
                    .toList();

            // 2) 유사도 계산 → 기준 점수 이상만
            Map<Long, Double> scores = new HashMap<>();
            List<Post> matched = new ArrayList<>();
            for (Post c : candidates) {
                List<Double> v = aiService.vectorOf(c);
                if (v == null || v.size() != base.size()) continue;
                double score = cosine(base, v);
                if (score >= threshold) {
                    scores.put(c.getId(), score);
                    matched.add(c);
                }
            }

            // 3) 유사도 높은 순
            matched.sort((a, b) -> Double.compare(scores.get(b.getId()), scores.get(a.getId())));
            if (matched.size() > MAX_MATCHES) matched = matched.subList(0, MAX_MATCHES);

            List<Map<String, Object>> cards = cardMapper.toCards(matched, viewerId);
            for (int i = 0; i < matched.size(); i++) {
                Map<String, Object> card = new LinkedHashMap<>(cards.get(i));
                card.put("score", Math.round(scores.get(matched.get(i).getId()) * 1000) / 1000.0);
                items.add(card);
            }
        }

        Map<String, Object> data = new LinkedHashMap<>();
        if (offer) data.put("notifiedCount", items.size());   // TODO: 알림 기능 만들 때 실제 알림 보낸 수
        data.put("items", items);
        return ApiResponse.ok(data);
    }

    // ================= 도우미 =================
    // 내놓아요 판매 ↔ 구해요 구매, 대여 ↔ 대여
    private static boolean methodsMatch(Post a, Post b) {
        Post offer = "OFFER".equals(a.getDirection()) ? a : b;
        Post req = offer == a ? b : a;
        boolean sellBuy = offer.getMethods().contains("SELL") && req.getMethods().contains("BUY");
        boolean rentRent = offer.getMethods().contains("RENT") && req.getMethods().contains("RENT");
        return sellBuy || rentRent;
    }

    // 둘 다 직거래면 같은 캠퍼스만. 한쪽이라도 온라인이면 캠퍼스 상관없음
    private static boolean campusMatch(Post a, Post b) {
        if (a.isOnline() || b.isOnline()) return true;
        return Objects.equals(a.getCampus(), b.getCampus());
    }

    private static double cosine(List<Double> a, List<Double> b) {
        double dot = 0, na = 0, nb = 0;
        for (int i = 0; i < a.size(); i++) {
            dot += a.get(i) * b.get(i);
            na += a.get(i) * a.get(i);
            nb += b.get(i) * b.get(i);
        }
        if (na == 0 || nb == 0) return 0;
        return dot / (Math.sqrt(na) * Math.sqrt(nb));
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