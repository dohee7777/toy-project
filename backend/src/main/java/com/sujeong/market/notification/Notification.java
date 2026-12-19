package com.sujeong.market.notification;

import jakarta.persistence.*;

import java.time.LocalDateTime;

// 알림 (명세 8번 NT-01). type은 명세 1번 "알림 type", targetType은 "알림 targetType"
@Entity
@Table(name = "notifications",
        indexes = @Index(name = "idx_notifications_user", columnList = "user_id"))
public class Notification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;          // 받는 사람

    @Column(nullable = false, length = 30)
    private String type;

    @Column(nullable = false)
    private String title;         // 완성된 문장

    @Column(length = 500)
    private String content;       // 보조 설명 (없으면 null)

    @Column(length = 20)
    private String targetType;    // POST / CHAT_ROOM / TRANSACTION / TIMETABLE / REVERIFY

    private Long targetId;        // 누르면 이동할 곳의 id (TIMETABLE·REVERIFY는 null)

    @Column(name = "is_read", nullable = false)
    private boolean read = false;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    protected Notification() {
    }

    public Notification(Long userId, String type, String title, String content, String targetType, Long targetId) {
        this.userId = userId;
        this.type = type;
        this.title = title;
        this.content = content;
        this.targetType = targetType;
        this.targetId = targetId;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public String getType() { return type; }
    public String getTitle() { return title; }
    public String getContent() { return content; }
    public String getTargetType() { return targetType; }
    public Long getTargetId() { return targetId; }
    public boolean isRead() { return read; }
    public LocalDateTime getCreatedAt() { return createdAt; }

    public void markRead() { this.read = true; }
}
