package com.sujeong.market.ai;

import com.sujeong.market.notification.NotificationRepository;
import com.sujeong.market.notification.NotificationService;
import com.sujeong.market.post.Post;
import com.sujeong.market.post.PostRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.text.NumberFormat;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;

// 매칭 알림 보내기 (문구는 개발 전달 문서 '알림 목록' 기준). 같은 알림은 다시 보내지 않음
// 각 호출은 따로 커밋(REQUIRES_NEW)해서, 동시에 두 번 계산돼도 중복 확인이 정확함
@Component
public class MatchNotifier {

    private static final LocalDateTime EVER = LocalDateTime.of(2000, 1, 1, 0, 0);

    private final PostRepository postRepository;
    private final NotificationService notificationService;
    private final NotificationRepository notificationRepository;

    public MatchNotifier(PostRepository postRepository, NotificationService notificationService,
                         NotificationRepository notificationRepository) {
        this.postRepository = postRepository;
        this.notificationService = notificationService;
        this.notificationRepository = notificationRepository;
    }

    // 구해요 매칭: 새 내놓아요 글 → 맞는 구해요 글 작성자에게 "구해요 글과 맞는 물건이 올라왔어요 / {글 제목} · {가격}"
    // 내놓아요 매칭: 새 구해요 글 → 맞는 내놓아요 글 작성자에게 "내 "{물건}"을 찾는 사람이 있어요 / {구해요 글 제목}"
    // 누르면 새 글(POST). 반환: 알림을 받은 사람 수 (새로 보냈거나 전에 보낸 것 포함)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public int sendMatches(Long postId, List<Long> matchedIds) {
        Post post = postRepository.findById(postId).orElse(null);
        if (post == null) return 0;
        boolean offer = "OFFER".equals(post.getDirection());

        Set<Long> notified = new HashSet<>();
        for (Post m : postRepository.findAllById(matchedIds)) {
            Long receiver = m.getAuthorId();
            String title = offer ? "구해요 글과 맞는 물건이 올라왔어요"
                    : "내 " + NotificationService.quote(m.getTitle()) + "을 찾는 사람이 있어요";
            String content = offer ? post.getTitle() + priceText(post) : post.getTitle();
            if (!sent(receiver, title, post.getId())) {
                notificationService.notify(receiver, "MATCH", title, content, "POST", post.getId());
            }
            if (sent(receiver, title, post.getId())) notified.add(receiver);
        }
        return notified.size();
    }

    // 교환 매칭: 새 내놓아요 글의 태그가 교환 글의 원하는 물건 태그와 겹치면
    // 교환 글 작성자에게 "교환하고 싶은 "{태그}" 물건이 올라왔어요 / {글 제목}"
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void sendExchangeMatches(Long postId) {
        Post post = postRepository.findById(postId).orElse(null);
        if (post == null || !"OFFER".equals(post.getDirection()) || post.getTags().isEmpty()) return;
        if (!List.of("ON_SALE", "AVAILABLE").contains(post.getStatus())) return;

        for (Post e : postRepository.findAll()) {
            if (e.getId().equals(post.getId()) || e.getAuthorId().equals(post.getAuthorId())) continue;
            if (!"OFFER".equals(e.getDirection()) || !e.getMethods().contains("EXCHANGE")) continue;
            if (!"ON_SALE".equals(e.getStatus())) continue;
            if (!post.isOnline() && !e.isOnline() && !Objects.equals(post.getCampus(), e.getCampus())) continue;

            String tag = null;
            for (String w : e.getWantedTags()) {
                for (String t : post.getTags()) {
                    if (norm(w).equals(norm(t))) { tag = w; break; }
                }
                if (tag != null) break;
            }
            if (tag == null) continue;

            String title = "교환하고 싶은 " + NotificationService.quote(tag) + " 물건이 올라왔어요";
            if (sent(e.getAuthorId(), title, post.getId())) continue;
            notificationService.notify(e.getAuthorId(), "MATCH", title, post.getTitle(), "POST", post.getId());
        }
    }

    private boolean sent(Long userId, String title, Long postId) {
        return notificationRepository.existsByUserIdAndTitleAndTargetIdAndCreatedAtAfter(userId, title, postId, EVER);
    }

    // " · 15,000원" / " · 나눔" / " · 하루 1,000원" / " · 무료 대여". 가격이 없으면 빈 글자
    private static String priceText(Post p) {
        Integer price = p.getPrice();
        if (price == null) return "";
        boolean rentOnly = p.getMethods().size() == 1 && p.getMethods().contains("RENT");
        String won = NumberFormat.getNumberInstance(Locale.KOREA).format(price) + "원";
        if (rentOnly) return " · " + (price == 0 ? "무료 대여" : "하루 " + won);
        return " · " + (price == 0 ? "나눔" : won);
    }

    private static String norm(String tag) {
        return tag == null ? "" : tag.replaceAll("\\s+", "").toLowerCase();
    }
}
