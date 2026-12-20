package com.sujeong.market.keyword;

import com.sujeong.market.block.Block;
import com.sujeong.market.block.BlockRepository;
import com.sujeong.market.common.ApiException;
import com.sujeong.market.notification.NotificationRepository;
import com.sujeong.market.notification.NotificationService;
import com.sujeong.market.post.Post;
import com.sujeong.market.post.PostCardMapper;
import com.sujeong.market.post.PostRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

// ⭐ 키워드 알림: 등록·목록·수정·삭제, 키워드에 맞는 글, 새 글 알림
// 맞는 글 = 제목이나 태그에 키워드가 들어 있는 글 (띄어쓰기·대소문자 무시)
@Service
public class KeywordService {

    private static final int MAX_KEYWORDS = 10;
    private static final int MAX_LENGTH = 20;
    private static final int NEW_DAYS = 7;   // "새 글 수"는 최근 7일
    private static final List<String> VISIBLE = List.of("ON_SALE", "AVAILABLE", "OPEN", "RESERVED");
    private static final LocalDateTime EVER = LocalDateTime.of(2000, 1, 1, 0, 0);

    private final KeywordRepository keywordRepository;
    private final PostRepository postRepository;
    private final BlockRepository blockRepository;
    private final PostCardMapper cardMapper;
    private final NotificationService notificationService;
    private final NotificationRepository notificationRepository;

    public KeywordService(KeywordRepository keywordRepository, PostRepository postRepository,
                          BlockRepository blockRepository, PostCardMapper cardMapper,
                          NotificationService notificationService, NotificationRepository notificationRepository) {
        this.keywordRepository = keywordRepository;
        this.postRepository = postRepository;
        this.blockRepository = blockRepository;
        this.cardMapper = cardMapper;
        this.notificationService = notificationService;
        this.notificationRepository = notificationRepository;
    }

    // ================= 목록 (MY-04) =================
    // {items:[{id, keyword, enabled, newCount(최근 7일 맞는 글 수), recentPost:{id, title, thumbnailUrl}, createdAt}], total, max}
    @Transactional(readOnly = true)
    public Map<String, Object> list(Long userId) {
        List<Post> candidates = visiblePosts(userId);
        LocalDateTime since = LocalDateTime.now().minusDays(NEW_DAYS);

        List<Map<String, Object>> items = new ArrayList<>();
        for (Keyword k : keywordRepository.findByUserIdOrderByIdDesc(userId)) {
            List<Post> matched = candidates.stream().filter(p -> matches(p, k.getKeyword())).toList();
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", k.getId());
            item.put("keyword", k.getKeyword());
            item.put("enabled", k.isEnabled());
            item.put("newCount", matched.stream().filter(p -> p.getCreatedAt().isAfter(since)).count());
            Post recent = matched.isEmpty() ? null : matched.get(0);
            Map<String, Object> rp = null;
            if (recent != null) {
                rp = new LinkedHashMap<>();
                rp.put("id", recent.getId());
                rp.put("title", recent.getTitle());
                rp.put("thumbnailUrl", recent.getImageUrls().isEmpty() ? null : recent.getImageUrls().get(0));
            }
            item.put("recentPost", rp);
            item.put("createdAt", PostCardMapper.iso(k.getCreatedAt()));
            items.add(item);
        }
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("items", items);
        data.put("total", items.size());
        data.put("max", MAX_KEYWORDS);
        return data;
    }

    // ================= 등록 =================
    @Transactional
    public Map<String, Object> create(Long userId, String keyword, Boolean enabled) {
        String k = clean(keyword);
        List<Keyword> mine = keywordRepository.findByUserIdOrderByIdDesc(userId);
        if (mine.stream().anyMatch(x -> norm(x.getKeyword()).equals(norm(k)))) {
            throw new ApiException(HttpStatus.CONFLICT, "ALREADY_EXISTS", "이미 등록한 키워드예요.");
        }
        if (mine.size() >= MAX_KEYWORDS) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_STATE", "키워드는 10개까지 등록할 수 있어요.");
        }
        Keyword saved = keywordRepository.save(new Keyword(userId, k, enabled == null || enabled));
        return Map.of("id", saved.getId());
    }

    // ================= 수정 (키워드 글자, 알림 켜고 끄기) =================
    @Transactional
    public Map<String, Object> update(Long userId, Long id, String keyword, Boolean enabled) {
        Keyword k = mine(userId, id);
        if (keyword != null) {
            String c = clean(keyword);
            boolean dup = keywordRepository.findByUserIdOrderByIdDesc(userId).stream()
                    .anyMatch(x -> !x.getId().equals(id) && norm(x.getKeyword()).equals(norm(c)));
            if (dup) throw new ApiException(HttpStatus.CONFLICT, "ALREADY_EXISTS", "이미 등록한 키워드예요.");
            k.setKeyword(c);
        }
        if (enabled != null) k.setEnabled(enabled);
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("id", k.getId());
        data.put("keyword", k.getKeyword());
        data.put("enabled", k.isEnabled());
        return data;
    }

    @Transactional
    public void delete(Long userId, Long id) {
        keywordRepository.delete(mine(userId, id));
    }

    // ================= 키워드에 맞는 최근 글 (홈 "키워드 알림 글") =================
    @Transactional(readOnly = true)
    public Map<String, Object> matches(Long userId, int size) {
        if (size < 1) size = 1;
        if (size > 50) size = 50;
        List<String> words = keywordRepository.findByUserIdOrderByIdDesc(userId).stream()
                .map(Keyword::getKeyword).toList();
        List<Post> matched = visiblePosts(userId).stream()
                .filter(p -> words.stream().anyMatch(w -> matches(p, w)))
                .limit(size).toList();

        List<Map<String, Object>> cards = cardMapper.toCards(matched, userId);
        List<Map<String, Object>> items = new ArrayList<>();
        for (int i = 0; i < matched.size(); i++) {
            Map<String, Object> card = new LinkedHashMap<>(cards.get(i));
            Post p = matched.get(i);
            card.put("matchedKeyword", words.stream().filter(w -> matches(p, w)).findFirst().orElse(null));
            items.add(card);
        }
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("items", items);
        return data;
    }

    // ================= 새 글 알림 (글 등록·수정 직후, ai.MatchService에서 부름) =================
    // 알림을 켠 키워드와 맞으면 "찾던 "{키워드}" 글이 올라왔어요 / {글 제목}". 누르면 그 글. 같은 글로는 한 번만
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void notifyNewPost(Long postId) {
        Post post = postRepository.findById(postId).orElse(null);
        if (post == null || !VISIBLE.contains(post.getStatus())) return;

        Set<Long> done = new HashSet<>();
        for (Keyword k : keywordRepository.findByEnabledTrue()) {
            Long userId = k.getUserId();
            if (userId.equals(post.getAuthorId()) || done.contains(userId)) continue;
            if (!matches(post, k.getKeyword())) continue;
            if (blockRepository.existsByBlockerIdAndBlockedId(userId, post.getAuthorId())) continue;
            done.add(userId);
            String title = "찾던 " + NotificationService.quote(k.getKeyword()) + " 글이 올라왔어요";
            if (notificationRepository.existsByUserIdAndTitleAndTargetIdAndCreatedAtAfter(userId, title, postId, EVER)) continue;
            notificationService.notify(userId, "KEYWORD", title, post.getTitle(), "POST", postId);
        }
    }

    // ================= 도우미 =================
    // 남의 글 중 아직 거래 가능한 글, 최신순. 내가 차단한 사람 글 제외
    private List<Post> visiblePosts(Long userId) {
        Set<Long> blocked = new HashSet<>();
        for (Block b : blockRepository.findByBlockerIdOrderByIdDesc(userId)) blocked.add(b.getBlockedId());
        return postRepository.findAll().stream()
                .filter(p -> !p.getAuthorId().equals(userId))
                .filter(p -> !blocked.contains(p.getAuthorId()))
                .filter(p -> VISIBLE.contains(p.getStatus()))
                .sorted(Comparator.comparing(Post::getCreatedAt).reversed())
                .toList();
    }

    static boolean matches(Post p, String keyword) {
        String k = norm(keyword);
        if (k.isEmpty()) return false;
        if (norm(p.getTitle()).contains(k)) return true;
        for (String t : p.getTags()) {
            if (norm(t).contains(k)) return true;
        }
        return false;
    }

    private Keyword mine(Long userId, Long id) {
        Keyword k = keywordRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "키워드를 찾을 수 없어요."));
        if (!k.getUserId().equals(userId)) throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "내 키워드가 아니에요.");
        return k;
    }

    private static String clean(String keyword) {
        String k = keyword == null ? "" : keyword.trim();
        if (k.isEmpty()) throw bad("키워드를 입력해 주세요.");
        if (k.length() > MAX_LENGTH) throw bad("키워드는 20자까지 쓸 수 있어요.");
        return k;
    }

    private static String norm(String s) {
        return s == null ? "" : s.replaceAll("\\s+", "").toLowerCase();
    }

    private static ApiException bad(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", message);
    }
}
