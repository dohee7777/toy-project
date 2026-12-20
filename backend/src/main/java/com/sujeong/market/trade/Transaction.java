package com.sujeong.market.trade;

import jakarta.persistence.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

// 거래. kind는 판매자(물건을 내주는 쪽) 기준: SELL / RENT / EXCHANGE / GIVE
// status: IN_PROGRESS → COMPLETED / RENTING → RETURNED, 또는 CANCELED
@Entity
@Table(name = "transactions", indexes = {
        @Index(name = "idx_transactions_room", columnList = "chat_room_id"),
        @Index(name = "idx_transactions_post", columnList = "post_id")})
public class Transaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "post_id", nullable = false)
    private Long postId;

    @Column(name = "chat_room_id")
    private Long chatRoomId;

    @Column(nullable = false)
    private Long sellerId;     // 물건을 내주는 쪽

    @Column(nullable = false)
    private Long partnerId;    // 상대

    @Column(nullable = false, length = 10)
    private String kind;

    @Column(nullable = false, length = 20)
    private String status = "IN_PROGRESS";

    @Column(nullable = false)
    private boolean sellerCompleted = false;

    @Column(nullable = false)
    private boolean partnerCompleted = false;

    private Long offeredPostId;          // 교환: 제안한 사람이 내놓은 글 (기타 물건이면 null)

    private LocalDate dueDate;           // 대여 반납 예정일
    private LocalDateTime completedAt;
    private LocalDateTime returnedAt;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    protected Transaction() {
    }

    public Transaction(Long postId, Long chatRoomId, Long sellerId, Long partnerId, String kind) {
        this.postId = postId;
        this.chatRoomId = chatRoomId;
        this.sellerId = sellerId;
        this.partnerId = partnerId;
        this.kind = kind;
    }

    public Long getId() { return id; }
    public Long getPostId() { return postId; }
    public Long getChatRoomId() { return chatRoomId; }
    public Long getSellerId() { return sellerId; }
    public Long getPartnerId() { return partnerId; }
    public String getKind() { return kind; }
    public String getStatus() { return status; }
    public boolean isSellerCompleted() { return sellerCompleted; }
    public boolean isPartnerCompleted() { return partnerCompleted; }
    public Long getOfferedPostId() { return offeredPostId; }
    public LocalDate getDueDate() { return dueDate; }
    public LocalDateTime getCompletedAt() { return completedAt; }
    public LocalDateTime getReturnedAt() { return returnedAt; }
    public LocalDateTime getCreatedAt() { return createdAt; }

    public boolean isParticipant(Long userId) {
        return sellerId.equals(userId) || partnerId.equals(userId);
    }

    public void cancel() { this.status = "CANCELED"; }

    // 교환 거래로 바꿈 (교환 제안이 수락된 방)
    public void toExchange(Long offeredPostId) {
        this.kind = "EXCHANGE";
        this.offeredPostId = offeredPostId;
    }

    // 거래 완료 버튼 (2차에서 사용)
    public void markCompletedBy(Long userId) {
        if (sellerId.equals(userId)) sellerCompleted = true;
        if (partnerId.equals(userId)) partnerCompleted = true;
    }

    public boolean bothCompleted() { return sellerCompleted && partnerCompleted; }

    public void complete() {
        this.status = "COMPLETED";
        this.completedAt = LocalDateTime.now();
    }

    public void startRenting(LocalDate dueDate) {
        this.status = "RENTING";
        this.completedAt = LocalDateTime.now();
        this.dueDate = dueDate;
    }

    public void markReturned() {
        this.status = "RETURNED";
        this.returnedAt = LocalDateTime.now();
    }
}