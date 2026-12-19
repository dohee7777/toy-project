package com.sujeong.market.ai;

import com.sujeong.market.post.StringListConverter;
import jakarta.persistence.*;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

// ai-suggest 결과 기록. 글 등록 때 checkId로 다시 씀
@Entity
@Table(name = "post_checks")
public class PostCheck {

    @Id
    @Column(length = 36)
    private String id;

    @Column(nullable = false)
    private Long userId;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(length = 20)
    private String category;

    @Convert(converter = StringListConverter.class)
    @Column(columnDefinition = "TEXT")
    private List<String> tags = new ArrayList<>();

    @Column(nullable = false)
    private boolean prohibited;

    @Column(length = 30)
    private String prohibitedType;

    @Column(length = 500)
    private String reason;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    protected PostCheck() {
    }

    public PostCheck(Long userId, String title, String description, String category, List<String> tags,
                     boolean prohibited, String prohibitedType, String reason) {
        this.id = UUID.randomUUID().toString();
        this.userId = userId;
        this.title = title;
        this.description = description;
        this.category = category;
        this.tags = new ArrayList<>(tags);
        this.prohibited = prohibited;
        this.prohibitedType = prohibitedType;
        this.reason = reason;
    }

    public String getId() { return id; }
    public Long getUserId() { return userId; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public String getCategory() { return category; }
    public List<String> getTags() { return tags; }
    public boolean isProhibited() { return prohibited; }
    public String getProhibitedType() { return prohibitedType; }
    public String getReason() { return reason; }
}