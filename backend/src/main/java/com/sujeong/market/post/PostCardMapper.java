package com.sujeong.market.post;

import com.sujeong.market.meta.MetaController;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

// 글 카드(목록에 나오는 글 모양)를 만드는 도구. 목록·내 글·찜 목록 등에서 같이 씀.
@Component
public class PostCardMapper {

    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    private final UserRepository userRepository;
    private final PostLikeRepository likeRepository;

    public PostCardMapper(UserRepository userRepository, PostLikeRepository likeRepository) {
        this.userRepository = userRepository;
        this.likeRepository = likeRepository;
    }

    // 명세 형식: 2026-12-02T10:00:00+09:00 (초 단위까지)
    public static String iso(LocalDateTime time) {
        if (time == null) return null;
        return time.atZone(SEOUL).truncatedTo(ChronoUnit.SECONDS)
                .format(DateTimeFormatter.ISO_OFFSET_DATE_TIME);
    }

    // 로그인한 사람을 모르는 경우(isLiked는 항상 false)
    public List<Map<String, Object>> toCards(List<Post> posts) {
        return toCards(posts, null);
    }

    // userId가 있으면 그 사람이 찜한 글에 isLiked: true
    public List<Map<String, Object>> toCards(List<Post> posts, Long userId) {
        Set<Long> authorIds = posts.stream().map(Post::getAuthorId).collect(Collectors.toSet());
        Map<Long, User> users = new HashMap<>();
        for (User u : userRepository.findAllById(authorIds)) {
            users.put(u.getId(), u);
        }

        Set<Long> likedIds = new HashSet<>();
        if (userId != null && !posts.isEmpty()) {
            List<Long> postIds = posts.stream().map(Post::getId).toList();
            for (PostLike like : likeRepository.findByUserIdAndPostIdIn(userId, postIds)) {
                likedIds.add(like.getPostId());
            }
        }

        List<Map<String, Object>> cards = new ArrayList<>();
        for (Post p : posts) {
            cards.add(toCard(p, users, likedIds.contains(p.getId())));
        }
        return cards;
    }

    private Map<String, Object> toCard(Post p, Map<Long, User> users, boolean liked) {
        boolean offer = "OFFER".equals(p.getDirection());
        boolean hasSell = p.getMethods().contains("SELL");
        boolean hasRent = p.getMethods().contains("RENT");
        boolean zeroPrice = p.getPrice() != null && p.getPrice() == 0;

        Map<String, Object> card = new LinkedHashMap<>();
        card.put("id", p.getId());
        card.put("direction", p.getDirection());
        card.put("methods", p.getMethods());
        card.put("title", p.getTitle());
        card.put("thumbnailUrl", p.getImageUrls().isEmpty() ? null : p.getImageUrls().get(0));
        card.put("price", p.getPrice());
        card.put("isGiveaway", offer && hasSell && zeroPrice);
        card.put("isFreeRental", hasRent && zeroPrice);

        // 대여 기간이 없으면(구해요에서 안 적은 경우) rentPeriod는 null
        boolean hasPeriod = p.getRentMinDuration() != null || p.getRentMaxDuration() != null
                || p.getRentDurationUnit() != null;
        Map<String, Object> rentPeriod = null;
        if (hasRent && hasPeriod) {
            rentPeriod = new LinkedHashMap<>();
            rentPeriod.put("min", p.getRentMinDuration());
            rentPeriod.put("max", p.getRentMaxDuration());
            rentPeriod.put("unit", p.getRentDurationUnit());
        }
        card.put("rentPeriod", rentPeriod);

        card.put("status", p.getStatus());
        card.put("deadline", p.getDeadline() == null ? null : p.getDeadline().toString());   // ⭐ 처분 기한
        card.put("aiWarningIgnored", p.isAiWarningIgnored());   // ⭐ "AI 경고 무시" 표시
        card.put("campus", p.getCampus());
        card.put("isOnline", p.isOnline());
        card.put("tags", p.getTags());
        card.put("likeCount", p.getLikeCount());
        card.put("chatCount", p.getChatCount());
        card.put("isLiked", liked);

        Map<String, Object> author = null;
        User u = users.get(p.getAuthorId());
        if (u != null) {
            String firstDept = u.getDepartments().split(",")[0];
            String badge = MetaController.departmentName(firstDept);
            author = new LinkedHashMap<>();
            author.put("id", u.getId());
            author.put("nickname", u.getNickname());
            author.put("departmentBadge", badge != null ? badge : firstDept);
        }
        card.put("author", author);

        card.put("bumpedAt", iso(p.getBumpedAt()));
        card.put("createdAt", iso(p.getCreatedAt()));
        return card;
    }
}