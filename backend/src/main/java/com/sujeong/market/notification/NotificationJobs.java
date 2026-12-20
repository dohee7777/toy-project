package com.sujeong.market.notification;

import com.sujeong.market.auth.ReverifyPolicy;
import com.sujeong.market.chat.Appointment;
import com.sujeong.market.chat.AppointmentRepository;
import com.sujeong.market.chat.ChatRoom;
import com.sujeong.market.chat.ChatRoomRepository;
import com.sujeong.market.freetime.FreeTime;
import com.sujeong.market.freetime.FreeTimeRepository;
import com.sujeong.market.meta.MetaController;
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
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

// 시간에 맞춰 보내는 알림 (문구는 개발 전달 문서 '알림 목록' 기준)
// - 약속 1시간 전: 5분마다 확인
// - 반납일 하루 전·반납일 지남, 처분 기한 3일 전, 새 학기 시간표, 재인증(시작·마감 7일 전·전날·이용 제한): 매일 오전 9시 + 서버 켤 때
// 같은 알림은 다시 보내지 않음. 알림 저장은 NotificationService.notify가 각각 트랜잭션으로 처리
@Configuration
@EnableScheduling
public class NotificationJobs {

    private static final Logger log = LoggerFactory.getLogger(NotificationJobs.class);
    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    private final NotificationService notificationService;
    private final NotificationRepository notificationRepository;
    private final TransactionRepository txRepository;
    private final AppointmentRepository appointmentRepository;
    private final ChatRoomRepository roomRepository;
    private final PostRepository postRepository;
    private final UserRepository userRepository;
    private final FreeTimeRepository freeTimeRepository;
    private final ReverifyPolicy reverifyPolicy;
    private final List<LocalDate> semesterStarts;

    public NotificationJobs(NotificationService notificationService, NotificationRepository notificationRepository,
                            TransactionRepository txRepository, AppointmentRepository appointmentRepository,
                            ChatRoomRepository roomRepository, PostRepository postRepository,
                            UserRepository userRepository, FreeTimeRepository freeTimeRepository,
                            ReverifyPolicy reverifyPolicy,
                            @Value("${notification.semester-starts:2027-03-02,2027-09-01}") String semesterStarts) {
        this.notificationService = notificationService;
        this.notificationRepository = notificationRepository;
        this.txRepository = txRepository;
        this.appointmentRepository = appointmentRepository;
        this.roomRepository = roomRepository;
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
        runEveryFiveMinutes();
    }

    @Scheduled(cron = "0 0 9 * * *", zone = "Asia/Seoul")
    public void runDaily() {
        LocalDate today = LocalDate.now(SEOUL);
        try {
            returnDue(today);
            deadlineSoon(today);
            semesterTimetable(today);
            reverify(today);
        } catch (Exception e) {
            log.warn("날짜 알림 보내기 실패: {}", e.getMessage());
        }
    }

    @Scheduled(cron = "0 */5 * * * *", zone = "Asia/Seoul")
    public void runEveryFiveMinutes() {
        try {
            appointmentSoon(LocalDateTime.now(SEOUL));
        } catch (Exception e) {
            log.warn("약속 알림 보내기 실패: {}", e.getMessage());
        }
    }

    // ================= 약속 1시간 전 (양쪽) =================
    // "1시간 뒤 {상대 닉네임}님과 약속이 있어요 / {장소}"
    public void appointmentSoon(LocalDateTime now) {
        for (Appointment a : appointmentRepository.findByStatusAndDate("ACCEPTED", now.toLocalDate())) {
            LocalDateTime at = a.getDate().atTime(LocalTime.parse(a.getTime()));
            if (!at.isAfter(now) || at.isAfter(now.plusHours(1))) continue;
            ChatRoom room = roomRepository.findById(a.getChatRoomId()).orElse(null);
            if (room == null) continue;
            String place = MetaController.placeName(a.getPlaceId());
            for (Long userId : List.of(room.getOwnerId(), room.getPartnerId())) {
                String other = userRepository.findById(room.partnerOf(userId)).map(User::getNickname).orElse("상대");
                String title = "1시간 뒤 " + other + "님과 약속이 있어요";
                if (notificationRepository.existsByUserIdAndTitleAndTargetIdAndCreatedAtAfter(
                        userId, title, room.getId(), now.minusHours(2))) continue;
                notificationService.notify(userId, "APPOINTMENT", title, place, "CHAT_ROOM", room.getId());
            }
        }
    }

    // ================= 반납일 =================
    // 하루 전: 빌린 사람에게 "빌린 "{물건}" 반납일이 내일이에요 / {반납일} · {장소}"
    // 다음 날까지 반납 확인 없음: 양쪽에게 ""{물건}" 반납일이 지났어요 / 반납 후 [반납 확인]을 눌러 주세요"
    public void returnDue(LocalDate today) {
        for (Transaction tx : txRepository.findByStatus("RENTING")) {
            if (tx.getDueDate() == null) continue;
            long days = ChronoUnit.DAYS.between(today, tx.getDueDate());
            if (days != 1 && days != -1) continue;

            Post post = postRepository.findById(tx.getPostId()).orElse(null);
            String name = NotificationService.quote(post == null ? "대여" : post.getTitle());
            String targetType = tx.getChatRoomId() != null ? "CHAT_ROOM" : "TRANSACTION";
            Long targetId = tx.getChatRoomId() != null ? tx.getChatRoomId() : tx.getId();

            if (days == 1) {
                String place = placeOf(tx, post);
                String content = NotificationService.day(tx.getDueDate()) + (place == null ? "" : " · " + place);
                send(tx.getPartnerId(), "RETURN_DUE", "빌린 " + name + " 반납일이 내일이에요", content,
                        targetType, targetId, today);
            } else {
                for (Long userId : List.of(tx.getSellerId(), tx.getPartnerId())) {
                    send(userId, "RETURN_DUE", name + " 반납일이 지났어요", "반납 후 [반납 확인]을 눌러 주세요",
                            targetType, targetId, today);
                }
            }
        }
    }

    // ================= ⭐ 처분 기한 3일 전 (글 작성자) =================
    // ""{물건}" 처분 기한이 3일 남았어요 / 끌올하거나 가격을 조정해 보세요". 누르면 그 글
    public void deadlineSoon(LocalDate today) {
        for (Post p : postRepository.findAll()) {
            if (p.getDeadline() == null || !today.plusDays(3).equals(p.getDeadline())) continue;
            if (!List.of("ON_SALE", "AVAILABLE", "RESERVED").contains(p.getStatus())) continue;
            send(p.getAuthorId(), "DEADLINE", NotificationService.quote(p.getTitle()) + " 처분 기한이 3일 남았어요",
                    "끌올하거나 가격을 조정해 보세요", "POST", p.getId(), today);
        }
    }

    // ================= 새 학기 시간표 (개강 7일 전, 공강 등록한 사람, 끌 수 없음) =================
    public void semesterTimetable(LocalDate today) {
        if (semesterStarts.stream().noneMatch(start -> start.minusDays(7).equals(today))) return;
        Set<Long> userIds = new LinkedHashSet<>();
        for (FreeTime f : freeTimeRepository.findAll()) userIds.add(f.getUserId());
        for (Long userId : userIds) {
            send(userId, "SEMESTER_TIMETABLE", "새 학기 시간표로 공강 시간을 바꿔 주세요",
                    "바뀐 시간표를 올리면 다시 읽어 드려요", "TIMETABLE", null, today);
        }
    }

    // ================= 재인증 (끌 수 없음) =================
    // 기간 시작(그 달에 한 번) / 마감 7일 전·전날 / 기간이 지나 이용 제한(다음 날)
    // 상태도 같이 바꿈: 기간 중 안 한 사람 NORMAL → REVERIFY_REQUIRED, 기간이 끝나도 안 했으면 → UNVERIFIED
    // (재인증하면 ReverifyController가 NORMAL로 되돌림)
    public void reverify(LocalDate today) {
        LocalDate yesterday = today.minusDays(1);
        for (User u : userRepository.findAll()) {
            String s = u.getVerifyStatus();
            if (!"NORMAL".equals(s) && !"REVERIFY_REQUIRED".equals(s) && !"UNVERIFIED".equals(s)) continue;

            if (reverifyPolicy.isPeriod(u, today)) {
                if (reverifiedSince(u, today.withDayOfMonth(1))) continue;
                if ("NORMAL".equals(s)) {
                    u.changeVerifyStatus("REVERIFY_REQUIRED");
                    userRepository.save(u);
                }
                LocalDate due = reverifyPolicy.dueDate(u, today);
                String startTitle = "재인증 기간이 시작됐어요";
                if (!notificationRepository.existsByUserIdAndTitleAndCreatedAtAfter(
                        u.getId(), startTitle, today.withDayOfMonth(1).atStartOfDay())) {
                    notificationService.notify(u.getId(), "REVERIFY", startTitle,
                            NotificationService.day(due) + "까지 학교 메일을 다시 인증해 주세요", "REVERIFY", null);
                }
                long left = ChronoUnit.DAYS.between(today, due);
                if (left == 7 || left == 1) {
                    send(u.getId(), "REVERIFY", "재인증 마감이 " + left + "일 남았어요",
                            "기간이 지나면 글쓰기·채팅·거래가 제한돼요", "REVERIFY", null, today);
                }
            } else if (reverifyPolicy.isPeriod(u, yesterday) && !reverifiedSince(u, yesterday.withDayOfMonth(1))) {
                if (!"UNVERIFIED".equals(s)) {
                    u.changeVerifyStatus("UNVERIFIED");
                    userRepository.save(u);
                }
                send(u.getId(), "REVERIFY", "재인증 기간이 지나 이용이 제한됐어요",
                        "재인증하면 바로 다시 쓸 수 있어요", "REVERIFY", null, today);
            }
        }
    }

    // ================= 도우미 =================
    // 오늘 같은 제목의 알림을 안 보냈을 때만 보냄
    private void send(Long userId, String type, String title, String content, String targetType, Long targetId,
                      LocalDate today) {
        if (notificationRepository.existsByUserIdAndTitleAndCreatedAtAfter(userId, title, today.atStartOfDay())) return;
        notificationService.notify(userId, type, title, content, targetType, targetId);
    }

    // 그 날짜 이후에 학교 메일 인증을 했는지 (가입할 때 한 인증도 포함)
    private static boolean reverifiedSince(User u, LocalDate from) {
        boolean reverified = u.getReverifiedAt() != null && !u.getReverifiedAt().toLocalDate().isBefore(from);
        boolean joined = u.getCreatedAt() != null && !u.getCreatedAt().toLocalDate().isBefore(from);
        return reverified || joined;
    }

    // 반납 장소: 그 방의 확정된 약속 장소, 없으면 글의 거래 장소
    private String placeOf(Transaction tx, Post post) {
        if (tx.getChatRoomId() != null) {
            for (Appointment a : appointmentRepository.findByChatRoomIdOrderByIdDesc(tx.getChatRoomId())) {
                if ("ACCEPTED".equals(a.getStatus()) && a.getPlaceId() != null) {
                    return MetaController.placeName(a.getPlaceId());
                }
            }
        }
        return post == null || post.getPlaceId() == null ? null : MetaController.placeName(post.getPlaceId());
    }
}
