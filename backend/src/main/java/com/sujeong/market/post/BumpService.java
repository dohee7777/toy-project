package com.sujeong.market.post;

import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;

// 끌올 규칙 계산 (유저당 하루 5회, 글당 24시간 간격). 글 상세·내 글 관리에서도 같이 씀.
@Service
public class BumpService {

    public static final int DAILY_LIMIT = 5;
    private static final Duration POST_INTERVAL = Duration.ofHours(24);
    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    private final PostBumpRepository bumpRepository;

    public BumpService(PostBumpRepository bumpRepository) {
        this.bumpRepository = bumpRepository;
    }

    public LocalDateTime now() {
        return LocalDateTime.now(SEOUL);
    }

    // 오늘(한국 시간 0시부터) 남은 끌올 횟수
    public int remainingToday(Long userId) {
        LocalDateTime startOfToday = LocalDate.now(SEOUL).atStartOfDay();
        long used = bumpRepository.countByUserIdAndBumpedAtGreaterThanEqual(userId, startOfToday);
        return (int) Math.max(0, DAILY_LIMIT - used);
    }

    // 이 글을 다음에 끌올할 수 있는 시각. 지금 바로 가능하면 null
    public LocalDateTime nextAvailableAt(Post post) {
        if (post.getBumpedAt() == null) return null;
        LocalDateTime next = post.getBumpedAt().plus(POST_INTERVAL);
        return next.isAfter(now()) ? next : null;
    }

    public LocalDateTime intervalEnd(LocalDateTime bumpedAt) {
        return bumpedAt.plus(POST_INTERVAL);
    }

    public void record(Long userId, Long postId, LocalDateTime at) {
        bumpRepository.save(new PostBump(userId, postId, at));
    }
}