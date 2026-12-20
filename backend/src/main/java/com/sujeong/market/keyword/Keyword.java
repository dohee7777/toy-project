package com.sujeong.market.keyword;

import jakarta.persistence.*;

import java.time.LocalDateTime;

// ⭐ 키워드 알림 (명세 9번, MY-04). 한 사람당 최대 10개
@Entity
@Table(name = "keywords", indexes = @Index(name = "idx_keywords_user", columnList = "user_id"))
public class Keyword {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false, length = 20)
    private String keyword;

    @Column(nullable = false)
    private boolean enabled = true;   // 알림 켜기·끄기 (종 버튼)

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    protected Keyword() {
    }

    public Keyword(Long userId, String keyword, boolean enabled) {
        this.userId = userId;
        this.keyword = keyword;
        this.enabled = enabled;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public String getKeyword() { return keyword; }
    public boolean isEnabled() { return enabled; }
    public LocalDateTime getCreatedAt() { return createdAt; }

    public void setKeyword(String keyword) { this.keyword = keyword; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }
}
