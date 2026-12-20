package com.sujeong.market.review;

import com.sujeong.market.post.StringListConverter;
import jakarta.persistence.*;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

// 거래 후기. 거래 하나에 한 사람당 하나 (명세 9번 ⭐ 후기)
@Entity
@Table(name = "reviews",
        uniqueConstraints = @UniqueConstraint(columnNames = {"transaction_id", "author_id"}),
        indexes = @Index(name = "idx_reviews_target", columnList = "target_id"))
public class Review {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "transaction_id", nullable = false)
    private Long transactionId;

    @Column(name = "author_id", nullable = false)
    private Long authorId;     // 쓴 사람

    @Column(name = "target_id", nullable = false)
    private Long targetId;     // 받은 사람 (거래 상대)

    @Column(nullable = false)
    private int rating;        // 1~5

    @Convert(converter = StringListConverter.class)
    @Column(columnDefinition = "TEXT")
    private List<String> goodPoints = new ArrayList<>();   // 좋았던 점 코드 (ReviewPoints)

    @Column(length = 1000)
    private String comment;   // 한마디 (선택, 1000자)

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    protected Review() {
    }

    public Review(Long transactionId, Long authorId, Long targetId, int rating, List<String> goodPoints,
                  String comment) {
        this.transactionId = transactionId;
        this.authorId = authorId;
        this.targetId = targetId;
        this.rating = rating;
        this.goodPoints = goodPoints;
        this.comment = comment;
    }

    public Long getId() { return id; }
    public Long getTransactionId() { return transactionId; }
    public Long getAuthorId() { return authorId; }
    public Long getTargetId() { return targetId; }
    public int getRating() { return rating; }
    public List<String> getGoodPoints() { return goodPoints; }
    public String getComment() { return comment; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
