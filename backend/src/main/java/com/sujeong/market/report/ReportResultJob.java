package com.sujeong.market.report;

import com.sujeong.market.notification.NotificationService;
import com.sujeong.market.post.Post;
import com.sujeong.market.post.PostRepository;
import com.sujeong.market.user.User;
import com.sujeong.market.user.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

// ⭐ 신고 결과 알림 (알림 type REPORT_RESULT)
// 운영자가 DB에서 신고 status를 RESOLVED(조치 완료)나 NO_VIOLATION(위반 없음)으로 바꾸면
// 1분 안에 신고한 사람에게 알림을 보냄. 누르면 신고 결과 화면(RP-02): targetType REPORT, targetId 신고 id
// 계정 알림이라 알림 설정으로 끌 수 없음. 같은 신고는 한 번만 보냄
@Component
public class ReportResultJob {

    private static final Logger log = LoggerFactory.getLogger(ReportResultJob.class);

    private final ReportRepository reportRepository;
    private final NotificationService notificationService;
    private final UserRepository userRepository;
    private final PostRepository postRepository;

    public ReportResultJob(ReportRepository reportRepository, NotificationService notificationService,
                           UserRepository userRepository, PostRepository postRepository) {
        this.reportRepository = reportRepository;
        this.notificationService = notificationService;
        this.userRepository = userRepository;
        this.postRepository = postRepository;
    }

    @Scheduled(fixedDelay = 60_000, initialDelay = 10_000)
    @Transactional
    public void run() {
        try {
            for (Report r : reportRepository.findResultNotNotified()) {
                String title = "RESOLVED".equals(r.getStatus())
                        ? "신고하신 내용을 확인하고 조치했어요"
                        : "신고하신 내용을 확인했지만 위반 사항은 없었어요";
                notificationService.notify(r.getReporterId(), "REPORT_RESULT", title, targetText(r),
                        "REPORT", r.getId());
                r.markResultNotified();
            }
        } catch (Exception e) {
            log.warn("신고 결과 알림 보내기 실패: {}", e.getMessage());
        }
    }

    // 보조 설명: 글 신고면 "{글 제목}" 글 신고, 사용자 신고면 {닉네임}님 신고
    private String targetText(Report r) {
        if ("POST".equals(r.getTargetType())) {
            Post p = postRepository.findById(r.getTargetId()).orElse(null);
            return p == null ? "글 신고" : NotificationService.quote(p.getTitle()) + " 글 신고";
        }
        User u = userRepository.findById(r.getTargetUserId()).orElse(null);
        return u == null ? "사용자 신고" : u.getNickname() + "님 신고";
    }
}
