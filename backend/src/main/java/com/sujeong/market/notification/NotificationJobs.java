package com.sujeong.market.notification;

import com.sujeong.market.auth.ReverifyPolicy;
import com.sujeong.market.freetime.FreeTime;
import com.sujeong.market.freetime.FreeTimeRepository;
import com.sujeong.market.post.Post;
import com.sujeong.market.post.PostRepository;
import com.sujeong.market.trade.Transaction;
import com.sujeong.market.trade.TransactionRepository;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

// 날짜에 맞춰 보내는 알림: 반납일(RETURN_DUE), 새 학기 시간표(SEMESTER_TIMETABLE), 재인증(REVERIFY)
// 매일 오전 9시 + 서버 켤 때 한 번. 같은 날·같은 달에 같은 알림은 다시 보내지 않음
// (알림 저장은 NotificationService.notify가 각각 트랜잭션으로 처리)
@Configuration
@EnableScheduling
public class NotificationJobs {

    private static final Logger log = LoggerFactory.getLogger(NotificationJobs.class);
    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    private final NotificationService notificationService;
    private final NotificationRepository notificationRepository;
    private final TransactionRepository txRepository;
    private final PostRepository postRepository;
    private final UserRepository userRepository;
    private final FreeTimeRepository freeTimeRepository;
    private final ReverifyPolicy reverifyPolicy;
    private final List<LocalDate> semesterStarts;

    public NotificationJobs(NotificationService notificationService, NotificationRepository notificationRepository,
                            TransactionRepository txRepository, PostRepository postRepository,
                            UserRepository userRepository, FreeTimeRepository freeTimeRepository,
                            ReverifyPolicy reverifyPolicy,
                            @Value("${notification.semester-starts:2027-03-02,2027-09-01}") String semesterStarts) {
        this.notificationService = notificationService;
        this.notificationRepository = notificationRepository;
        this.txRepository = txRepository;
        this.postRepository = postRepository;
        this.userRepository = userRepository;
        this.freeTimeRepository = freeTimeRepository;
        this.reverifyPolicy = reverifyPolicy;
        List<LocalDate> starts = new ArrayList<>();
        for (String s : semesterStarts.split(",")) {
            if (!s.isBlank()) starts.add(LocalDate.parse(s.trim()));
        }
        this.semesterStarts = starts;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void onStart() {
        runDaily();
    }

    @Scheduled(cron = "0 0 9 * * *", zone = "Asia/Seoul")
    public void runDaily() {
        LocalDate today = LocalDate.now(SEOUL);
        try {
            returnDue(today);
            semesterTimetable(today);
            reverify(today);
        } catch (Exception e) {
            log.warn("날짜 알림 보내기 실패: {}", e.getMessage());
        }
    }

    // 빌린 사람에게: 반납일 하루 전, 반납일 당일
    public void returnDue(LocalDate today) {
        for (Transaction tx : txRepository.findByStatus("RENTING")) {
            if (tx.getDueDate() == null) continue;
            long days = ChronoUnit.DAYS.between(today, tx.getDueDate());
            if (days != 0 && days != 1) continue;
            if (notificationRepository.existsByUserIdAndTypeAndTargetIdAndCreatedAtAfter(
                    tx.getPartnerId(), "RETURN_DUE", tx.getId(), today.atStartOfDay())) continue;

            Post post = postRepository.findById(tx.getPostId()).orElse(null);
            String name = NotificationService.quote(post == null ? "대여" : post.getTitle());
            String title = days == 1 ? name + " 반납일이 내일이에요" : name + " 오늘 반납해야 해요";
            notificationService.notify(tx.getPartnerId(), "RETURN_DUE", title,
                    "반납 예정일 " + tx.getDueDate(), "TRANSACTION", tx.getId());
        }
    }

    // 개강 7일 전, 공강을 등록한 사람에게 (설정에서 끌 수 없음)
    public void semesterTimetable(LocalDate today) {
        if (semesterStarts.stream().noneMatch(start -> start.minusDays(7).equals(today))) return;
        Set<Long> userIds = new LinkedHashSet<>();
        for (FreeTime f : freeTimeRepository.findAll()) userIds.add(f.getUserId());
        for (Long userId : userIds) {
            if (notificationRepository.existsByUserIdAndTypeAndCreatedAtAfter(
                    userId, "SEMESTER_TIMETABLE", today.atStartOfDay())) continue;
            notificationService.notify(userId, "SEMESTER_TIMETABLE", "새 학기 시간표를 등록해 주세요",
                    "공강을 새로 맞춰 두면 약속 잡기가 편해요", "TIMETABLE", null);
        }
    }

    // 재인증 기간인 사람에게 그 달에 한 번 (설정에서 끌 수 없음)
    public void reverify(LocalDate today) {
        LocalDate monthStart = today.withDayOfMonth(1);
        for (User u : userRepository.findAll()) {
            String s = u.getVerifyStatus();
            if (!"NORMAL".equals(s) && !"REVERIFY_REQUIRED".equals(s)) continue;
            if (!reverifyPolicy.isPeriod(u, today)) continue;
            if (u.getReverifiedAt() != null && !u.getReverifiedAt().toLocalDate().isBefore(monthStart)) continue;
            if (notificationRepository.existsByUserIdAndTypeAndCreatedAtAfter(
                    u.getId(), "REVERIFY", monthStart.atStartOfDay())) continue;

            LocalDate due = reverifyPolicy.dueDate(u, today);
            notificationService.notify(u.getId(), "REVERIFY", "재학생 재인증 기간이에요",
                    due.getMonthValue() + "월 " + due.getDayOfMonth() + "일까지 학교 메일로 재인증해 주세요",
                    "REVERIFY", null);
        }
    }
}
