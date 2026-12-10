package com.sujeong.market.post;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

// 끌올 기록 (하루 5회 제한을 세기 위해 저장)
@Entity
@Table(name = "post_bumps")
public class PostBump {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long userId;

    @Column(nullable = false)
    private Long postId;

    @Column(nullable = false)
    private LocalDateTime bumpedAt;

    protected PostBump() {
    }

    public PostBump(Long userId, Long postId, LocalDateTime bumpedAt) {
        this.userId = userId;
        this.postId = postId;
        this.bumpedAt = bumpedAt;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public Long getPostId() { return postId; }
    public LocalDateTime getBumpedAt() { return bumpedAt; }
}