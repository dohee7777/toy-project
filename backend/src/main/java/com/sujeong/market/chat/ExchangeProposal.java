package com.sujeong.market.chat;

import jakarta.persistence.*;

import java.time.LocalDateTime;

// 교환 제안. status: PENDING(대기) → ACCEPTED(수락) / REJECTED(거절)
// 제안한 사람이 내 글(offeredPostId) 또는 기타 물건(otherItem) 중 하나를 내놓음
@Entity
@Table(name = "exchange_proposals",
        indexes = @Index(name = "idx_exchange_proposals_room", columnList = "chat_room_id"))
public class ExchangeProposal {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "chat_room_id", nullable = false)
    private Long chatRoomId;

    @Column(nullable = false)
    private Long postId;          // 제안받은 글 (교환 글)

    @Column(nullable = false)
    private Long proposerId;      // 제안한 사람

    private Long offeredPostId;   // 제안한 사람이 내놓은 글

    @Column(length = 100)
    private String otherItem;     // 기타(직접 입력)

    @Column(nullable = false, length = 20)
    private String status = "PENDING";

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    protected ExchangeProposal() {
    }

    public ExchangeProposal(Long chatRoomId, Long postId, Long proposerId, Long offeredPostId, String otherItem) {
        this.chatRoomId = chatRoomId;
        this.postId = postId;
        this.proposerId = proposerId;
        this.offeredPostId = offeredPostId;
        this.otherItem = otherItem;
    }

    public Long getId() { return id; }
    public Long getChatRoomId() { return chatRoomId; }
    public Long getPostId() { return postId; }
    public Long getProposerId() { return proposerId; }
    public Long getOfferedPostId() { return offeredPostId; }
    public String getOtherItem() { return otherItem; }
    public String getStatus() { return status; }
    public LocalDateTime getCreatedAt() { return createdAt; }

    public void accept() { this.status = "ACCEPTED"; }

    public void reject() { this.status = "REJECTED"; }
}
