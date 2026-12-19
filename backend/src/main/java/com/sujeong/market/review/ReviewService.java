package com.sujeong.market.review;

import com.sujeong.market.common.ApiException;
import com.sujeong.market.notification.NotificationService;
import com.sujeong.market.post.Post;
import com.sujeong.market.post.PostCardMapper;
import com.sujeong.market.post.PostRepository;
import com.sujeong.market.trade.Transaction;
import com.sujeong.market.trade.TransactionRepository;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

// 후기 쓰기, 받은 후기 (명세 9번 ⭐)
@Service
public class ReviewService {

    private static final int MAX_COMMENT = 1000;
    private static final List<String> DONE_STATUSES = List.of("COMPLETED", "RETURNED");

    private final ReviewRepository reviewRepository;
    private final TransactionRepository txRepository;
    private final UserRepository userRepository;
    private final PostRepository postRepository;
    private final NotificationService notificationService;

    public ReviewService(ReviewRepository reviewRepository, TransactionRepository txRepository,
                         UserRepository userRepository, PostRepository postRepository,
                         NotificationService notificationService) {
        this.reviewRepository = reviewRepository;
        this.txRepository = txRepository;
        this.userRepository = userRepository;
        this.postRepository = postRepository;
        this.notificationService = notificationService;
    }

    // ================= 후기 쓰기 =================
    // 끝난 거래(COMPLETED·RETURNED)의 참여자만, 거래 하나에 한 번
    @Transactional
    public Map<String, Object> write(Long userId, Long txId, Integer rating, List<String> goodPoints, String comment) {
        Transaction tx = txRepository.findById(txId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "거래를 찾을 수 없어요."));
        if (!tx.isParticipant(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "내 거래가 아니에요.");
        }
        if (!DONE_STATUSES.contains(tx.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_STATE", "거래가 끝난 뒤에 후기를 쓸 수 있어요.");
        }
        if (rating == null || rating < 1 || rating > 5) throw bad("별점은 1~5 사이로 골라 주세요.");

        List<String> points = new ArrayList<>();
        if (goodPoints != null) {
            for (String p : goodPoints) {
                if (p == null || !ReviewPoints.LABELS.containsKey(p)) throw bad("좋았던 점 값이 올바르지 않아요.");
                if (!points.contains(p)) points.add(p);
            }
        }
        String text = comment == null || comment.isBlank() ? null : comment.trim();
        if (text != null && text.length() > MAX_COMMENT) throw bad("한마디는 1000자까지 쓸 수 있어요.");

        if (reviewRepository.existsByTransactionIdAndAuthorId(txId, userId)) {
            throw new ApiException(HttpStatus.CONFLICT, "ALREADY_EXISTS", "이미 후기를 썼어요.");
        }
        Long targetId = tx.getSellerId().equals(userId) ? tx.getPartnerId() : tx.getSellerId();
        Review r = reviewRepository.save(new Review(txId, userId, targetId, rating, points, text));

        // 받은 사람에게: "○○님이 후기를 남겼어요 / 후기 키워드" (누르면 받은 후기, targetId 없음)
        String nickname = userRepository.findById(userId).map(User::getNickname).orElse("상대");
        List<String> labels = new ArrayList<>();
        for (String p : points) labels.add(ReviewPoints.LABELS.get(p));
        notificationService.notify(targetId, "STATUS", nickname + "님이 후기를 남겼어요",
                labels.isEmpty() ? null : String.join(", ", labels), "REVIEW", null);
        return Map.of("reviewId", r.getId());
    }

    // ================= 받은 후기 =================
    @Transactional(readOnly = true)
    public Map<String, Object> received(Long targetId, String cursor, int size) {
        if (!userRepository.existsById(targetId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "사용자를 찾을 수 없어요.");
        }
        if (size < 1) size = 1;
        if (size > 50) size = 50;
        int offset = parseCursor(cursor);

        List<Review> all = reviewRepository.findByTargetIdOrderByIdDesc(targetId);

        // 평균 별점(소수 첫째 자리), 만족도 = 별점 4점 이상 비율(%), 좋았던 점별 개수
        Double avg = null;
        Integer satisfaction = null;
        Map<String, Integer> pointCounts = new LinkedHashMap<>();
        for (String code : ReviewPoints.LABELS.keySet()) pointCounts.put(code, 0);
        if (!all.isEmpty()) {
            int sum = 0, good = 0;
            for (Review r : all) {
                sum += r.getRating();
                if (r.getRating() >= 4) good++;
                for (String p : r.getGoodPoints()) pointCounts.computeIfPresent(p, (k, v) -> v + 1);
            }
            avg = Math.round(sum * 10.0 / all.size()) / 10.0;
            satisfaction = (int) Math.round(good * 100.0 / all.size());
        }
        List<Map<String, Object>> keywordCounts = new ArrayList<>();
        for (Map.Entry<String, Integer> e : pointCounts.entrySet()) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("code", e.getKey());
            m.put("label", ReviewPoints.LABELS.get(e.getKey()));
            m.put("count", e.getValue());
            keywordCounts.add(m);
        }
        keywordCounts.sort((a, b) -> Integer.compare((Integer) b.get("count"), (Integer) a.get("count")));

        int total = all.size();
        int from = Math.min(offset, total);
        int to = Math.min(offset + size, total);
        List<Review> page = all.subList(from, to);

        // 쓴 사람, 거래한 글
        Set<Long> authorIds = new HashSet<>();
        Set<Long> txIds = new HashSet<>();
        for (Review r : page) {
            authorIds.add(r.getAuthorId());
            txIds.add(r.getTransactionId());
        }
        Map<Long, User> authors = new HashMap<>();
        for (User u : userRepository.findAllById(authorIds)) authors.put(u.getId(), u);
        Map<Long, Transaction> txs = new HashMap<>();
        for (Transaction t : txRepository.findAllById(txIds)) txs.put(t.getId(), t);
        Set<Long> postIds = new HashSet<>();
        for (Transaction t : txs.values()) postIds.add(t.getPostId());
        Map<Long, Post> posts = new HashMap<>();
        for (Post p : postRepository.findAllById(postIds)) posts.put(p.getId(), p);

        List<Map<String, Object>> items = new ArrayList<>();
        for (Review r : page) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", r.getId());
            item.put("rating", r.getRating());
            List<String> labels = new ArrayList<>();
            for (String p : r.getGoodPoints()) {
                if (ReviewPoints.LABELS.containsKey(p)) labels.add(ReviewPoints.LABELS.get(p));
            }
            item.put("keywords", labels);
            item.put("comment", r.getComment());

            User a = authors.get(r.getAuthorId());
            Map<String, Object> author = null;
            if (a != null) {
                author = new LinkedHashMap<>();
                author.put("id", a.getId());
                author.put("nickname", a.getNickname());
                author.put("profileImageUrl", a.getProfileImageUrl());
            }
            item.put("author", author);
            item.put("date", PostCardMapper.iso(r.getCreatedAt()));

            Transaction t = txs.get(r.getTransactionId());
            Post p = t == null ? null : posts.get(t.getPostId());
            Map<String, Object> post = null;
            if (p != null) {
                post = new LinkedHashMap<>();
                post.put("id", p.getId());
                post.put("title", p.getTitle());
            }
            item.put("post", post);
            items.add(item);
        }

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("rating", avg);
        data.put("satisfactionRate", satisfaction);
        data.put("reviewCount", total);
        data.put("keywordCounts", keywordCounts);
        data.put("items", items);
        data.put("nextCursor", to < total ? String.valueOf(to) : null);
        return data;
    }

    // 후기 쓰기 화면용 좋았던 점 목록
    public static List<Map<String, Object>> points() {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map.Entry<String, String> e : ReviewPoints.LABELS.entrySet()) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("code", e.getKey());
            m.put("label", e.getValue());
            out.add(m);
        }
        return out;
    }

    private static int parseCursor(String cursor) {
        if (cursor == null || cursor.isBlank()) return 0;
        try {
            int offset = Integer.parseInt(cursor);
            if (offset < 0) throw bad("cursor가 올바르지 않아요.");
            return offset;
        } catch (NumberFormatException e) {
            throw bad("cursor가 올바르지 않아요.");
        }
    }

    private static ApiException bad(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", message);
    }
}
