package com.sujeong.market.inquiry;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "inquiries")
public class Inquiry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long userId;

    @Column(nullable = false, length = 30)
    private String type;

    @Column(nullable = false, length = 1000)
    private String content;

    // 사진 주소 여러 개를 "|"로 이어서 저장 (주소에 "|"가 없도록 검사함)
    @Column(length = 3000)
    private String imageUrls;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    protected Inquiry() {
    }

    public Inquiry(Long userId, String type, String content, String imageUrls) {
        this.userId = userId;
        this.type = type;
        this.content = content;
        this.imageUrls = imageUrls;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public String getType() { return type; }
    public String getContent() { return content; }
    public String getImageUrls() { return imageUrls; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}