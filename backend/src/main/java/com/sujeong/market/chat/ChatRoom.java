package com.sujeong.market.chat;

import jakarta.persistence.*;
import java.time.LocalDateTime;

// 채팅방: 글 하나 + 글쓴이(owner) + 채팅을 건 사람(partner). 같은 글·같은 상대면 방은 하나
@Entity
@Table(name = "chat_rooms",
        uniqueConstraints = @UniqueConstraint(columnNames = {"post_id", "partner_id"}))
public class ChatRoom {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "post_id", nullable = false)
    private Long postId;

    @Column(nullable = false)
    private Long ownerId;      // 글쓴이

    @Column(name = "partner_id", nullable = false)
    private Long partnerId;    // 채팅을 건 사람

    @Column(nullable = false)
    private boolean ownerLeft = false;      // 글쓴이가 나갔는지

    @Column(nullable = false)
    private boolean partnerLeft = false;    // 상대가 나갔는지

    @Column(nullable = false)
    private long ownerLastReadId = 0;       // 글쓴이가 마지막으로 읽은 메시지 id

    @Column(nullable = false)
    private long partnerLastReadId = 0;     // 상대가 마지막으로 읽은 메시지 id

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    private LocalDateTime lastMessageAt;    // 마지막 메시지 시각 (없으면 null)

    protected ChatRoom() {
    }

    public ChatRoom(Long postId, Long ownerId, Long partnerId) {
        this.postId = postId;
        this.ownerId = ownerId;
        this.partnerId = partnerId;
    }

    public Long getId() { return id; }
    public Long getPostId() { return postId; }
    public Long getOwnerId() { return ownerId; }
    public Long getPartnerId() { return partnerId; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getLastMessageAt() { return lastMessageAt; }

    public boolean isParticipant(Long userId) {
        return ownerId.equals(userId) || partnerId.equals(userId);
    }

    public boolean isOwner(Long userId) {
        return ownerId.equals(userId);
    }

    // 나를 기준으로 상대 id
    public Long partnerOf(Long userId) {
        return isOwner(userId) ? partnerId : ownerId;
    }

    public boolean hasLeft(Long userId) {
        return isOwner(userId) ? ownerLeft : partnerLeft;
    }

    public void leave(Long userId) {
        if (isOwner(userId)) ownerLeft = true; else partnerLeft = true;
    }

    public void rejoin(Long userId) {
        if (isOwner(userId)) ownerLeft = false; else partnerLeft = false;
    }

    public long lastReadIdOf(Long userId) {
        return isOwner(userId) ? ownerLastReadId : partnerLastReadId;
    }

    // 읽음 위치는 앞으로만 감 (뒤로 돌아가지 않음)
    public void markRead(Long userId, long messageId) {
        if (isOwner(userId)) {
            ownerLastReadId = Math.max(ownerLastReadId, messageId);
        } else {
            partnerLastReadId = Math.max(partnerLastReadId, messageId);
        }
    }

    public void touchLastMessage(LocalDateTime at) {
        this.lastMessageAt = at;
    }

    // 목록 정렬용: 마지막 메시지 시각, 없으면 방 만든 시각
    public LocalDateTime sortTime() {
        return lastMessageAt != null ? lastMessageAt : createdAt;
    }
}