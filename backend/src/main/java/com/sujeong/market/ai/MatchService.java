package com.sujeong.market.ai;

import com.sujeong.market.keyword.KeywordService;
import com.sujeong.market.post.Post;
import com.sujeong.market.post.PostRepository;
import com.sujeong.market.post.PostSavedEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;

// 유사 글 매칭 (명세 4번). 매칭 목록 API와 글 등록·수정 직후 매칭 알림에서 같이 씀
@Service
public class MatchService {

    private static final Logger log = LoggerFactory.getLogger(MatchService.class);
    private static final List<String> TRADABLE = List.of("ON_SALE", "AVAILABLE", "OPEN");
    private static final int MAX_MATCHES = 20;

    private final AiService aiService;
    private final AiClient aiClient;
    private final PostRepository postRepository;
    private final MatchNotifier notifier;
    private final KeywordService keywordService;
    private final double threshold;

    // 같은 글의 알림 계산이 동시에 두 번 돌지 않게 (글 id별 잠금)
    private final Map<Long, Object> locks = new ConcurrentHashMap<>();

    public MatchService(AiService aiService, AiClient aiClient, PostRepository postRepository, MatchNotifier notifier,
                        KeywordService keywordService,
                        @Value("${matching.threshold:0.90}") double threshold) {
        this.keywordService = keywordService;
        this.aiService = aiService;
        this.aiClient = aiClient;
        this.postRepository = postRepository;
        this.notifier = notifier;
        this.threshold = threshold;
    }

    public record Result(List<Post> posts, Map<Long, Double> scores) {}

    // ================= 매칭 찾기 =================
    // 거래 조건(반대 방향·방식·캠퍼스·거래 가능 상태)으로 먼저 거르고, 유사도 기준 점수 이상만 높은 순으로
    public Result find(Post post) {
        List<Post> matched = new ArrayList<>();
        Map<Long, Double> scores = new HashMap<>();
        List<Double> base = "CLOSED".equals(post.getStatus()) ? null : aiService.vectorOf(post);
        if (base == null) return new Result(matched, scores);

        List<Post> candidates = postRepository.findAll().stream()
                .filter(c -> !c.getId().equals(post.getId()))
                .filter(c -> !c.getAuthorId().equals(post.getAuthorId()))
                .filter(c -> !c.getDirection().equals(post.getDirection()))
                .filter(c -> TRADABLE.contains(c.getStatus()))
                .filter(c -> methodsMatch(post, c))
                .filter(c -> campusMatch(post, c))
                .toList();

        for (Post c : candidates) {
            List<Double> v = aiService.vectorOf(c);
            if (v == null || v.size() != base.size()) continue;
            double score = cosine(base, v);
            if (score >= threshold) {
                scores.put(c.getId(), score);
                matched.add(c);
            }
        }
        matched.sort((a, b) -> Double.compare(scores.get(b.getId()), scores.get(a.getId())));
        if (matched.size() > MAX_MATCHES) matched = new ArrayList<>(matched.subList(0, MAX_MATCHES));
        return new Result(matched, scores);
    }

    // 매칭된 글 작성자에게 알림. 반환: 알림 받은 사람 수
    public int notifyMatches(Long postId, List<Post> matched) {
        List<Long> ids = matched.stream().map(Post::getId).toList();
        synchronized (locks.computeIfAbsent(postId, k -> new Object())) {
            return notifier.sendMatches(postId, ids);
        }
    }

    // ================= 글 등록·수정 직후 (응답과 따로): 매칭·교환·키워드 알림 =================
    @Async
    @TransactionalEventListener(fallbackExecution = true)
    public void onPostSaved(PostSavedEvent event) {
        for (Long id : event.postIds()) {
            try {
                Post post = postRepository.findById(id).orElse(null);
                if (post == null || !TRADABLE.contains(post.getStatus())) continue;
                notifyMatches(id, find(post).posts());
                notifier.sendExchangeMatches(id);
                keywordService.notifyNewPost(id);   // ⭐ 키워드 알림 (AI 없이 글자로)
            } catch (Exception e) {
                log.warn("매칭 알림 실패: postId={} {}", id, e.getMessage());
            }
        }
    }

    // ================= 서버 켤 때 임베딩 미리 한 번 =================
    // AI 서버의 첫 임베딩은 모델 로딩 때문에 약 12초 걸림 → 사용자 요청 전에 미리 불러 둠. 실패해도 무시
    @Async
    @EventListener(ApplicationReadyEvent.class)
    public void warmUp() {
        try {
            aiClient.embed(0L, "준비", "", List.of());
            log.info("AI 임베딩 준비 완료");
        } catch (Exception e) {
            log.info("AI 임베딩 미리 부르기 실패 (AI 서버가 꺼져 있으면 정상): {}", e.getMessage());
        }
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
}
