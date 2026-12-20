package com.sujeong.market.report;

import com.sujeong.market.post.StringListConverter;
import jakarta.persistence.*;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

// 신고 (명세 9번 ⭐). status: RECEIVED(접수) → REVIEWING(운영팀 확인) → RESOLVED(조치 완료) / NO_VIOLATION(위반 없음)
// 처리 상태는 운영자가 DB에서 바꿈
@Entity
@Table(name = "reports", indexes = {
        @Index(name = "idx_reports_reporter", columnList = "reporter_id"),
        @Index(name = "idx_reports_target_user", columnList = "target_user_id")})
public class Report {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "reporter_id", nullable = false)
    private Long reporterId;

    @Column(nullable = false, length = 10)
    private String targetType;     // POST / USER

    @Column(nullable = false)
    private Long targetId;

    @Column(name = "target_user_id", nullable = false)
    private Long targetUserId;     // 신고당한 사람 (글 신고면 글 작성자)

    @Convert(converter = StringListConverter.class)
    @Column(columnDefinition = "TEXT")
    private List<String> reasons = new ArrayList<>();

    @Column(length = 1000)
    private String description;

    @Convert(converter = StringListConverter.class)
    @Column(columnDefinition = "TEXT")
    private List<String> screenshotUrls = new ArrayList<>();

    @Column(nullable = false, length = 20)
    private String status = "RECEIVED";

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    private LocalDateTime resolvedAt;

    private Boolean resultNotified;   // ⭐ 신고 결과 알림(REPORT_RESULT)을 보냈는지 (null = 아직)

    protected Report() {
    }

    public Report(Long reporterId, String targetType, Long targetId, Long targetUserId, List<String> reasons,
                  String description, List<String> screenshotUrls) {
        this.reporterId = reporterId;
        this.targetType = targetType;
        this.targetId = targetId;
        this.targetUserId = targetUserId;
        this.reasons = reasons;
        this.description = description;
        this.screenshotUrls = screenshotUrls;
    }

    public Long getId() { return id; }
    public Long getReporterId() { return reporterId; }
    public String getTargetType() { return targetType; }
    public Long getTargetId() { return targetId; }
    public Long getTargetUserId() { return targetUserId; }
    public List<String> getReasons() { return reasons; }
    public String getDescription() { return description; }
    public List<String> getScreenshotUrls() { return screenshotUrls; }
    public String getStatus() { return status; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getResolvedAt() { return resolvedAt; }

    // 결과 알림을 보냈다고 표시. 운영자가 resolvedAt을 안 넣었으면 지금 시각으로 채움
    public void markResultNotified() {
        this.resultNotified = Boolean.TRUE;
        if (this.resolvedAt == null) this.resolvedAt = LocalDateTime.now();
    }
}
