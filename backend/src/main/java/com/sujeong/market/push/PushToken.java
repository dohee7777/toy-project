package com.sujeong.market.push;

import jakarta.persistence.*;

import java.time.LocalDateTime;

// ⭐ 푸시 토큰 (Expo). 한 사람당 기기 하나 (마지막으로 등록한 기기)
@Entity
@Table(name = "push_tokens", indexes = @Index(name = "idx_push_tokens_token", columnList = "token"))
public class PushToken {

    @Id
    private Long userId;

    @Column(nullable = false, length = 200)
    private String token;

    @Column(nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    protected PushToken() {
    }

    public PushToken(Long userId, String token) {
        this.userId = userId;
        this.token = token;
    }

    public Long getUserId() { return userId; }
    public String getToken() { return token; }

    public void change(String token) {
        this.token = token;
        this.updatedAt = LocalDateTime.now();
    }
}
