package com.sujeong.market.chat;

import jakarta.persistence.*;
import java.time.LocalDateTime;

// 채팅 메시지. kind: TEXT / IMAGE / APPOINTMENT / EXCHANGE_PROPOSAL / SYSTEM
@Entity
@Table(name = "chat_messages",
        indexes = @Index(name = "idx_chat_messages_room", columnList = "chat_room_id"))
public class ChatMessage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "chat_room_id", nullable = false)
    private Long chatRoomId;

    private Long senderId;   // SYSTEM 메시지는 null

    @Column(nullable = false, length = 30)
    private String kind;

    @Column(columnDefinition = "TEXT")
    private String content;

    private Long appointmentId;   // 약속 카드(APPOINTMENT)일 때만

    private Long exchangeProposalId;   // 교환 제안 카드(EXCHANGE_PROPOSAL)일 때만

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    protected ChatMessage() {
    }

    public ChatMessage(Long chatRoomId, Long senderId, String kind, String content) {
        this(chatRoomId, senderId, kind, content, null);
    }

    public ChatMessage(Long chatRoomId, Long senderId, String kind, String content, Long appointmentId) {
        this.chatRoomId = chatRoomId;
        this.senderId = senderId;
        this.kind = kind;
        this.content = content;
        this.appointmentId = appointmentId;
    }

    // 교환 제안 카드. content는 제안할 때 쓴 메시지(없으면 null)
    public static ChatMessage proposalCard(Long chatRoomId, Long senderId, String content, Long proposalId) {
        ChatMessage m = new ChatMessage(chatRoomId, senderId, "EXCHANGE_PROPOSAL", content, null);
        m.exchangeProposalId = proposalId;
        return m;
    }

    public Long getId() { return id; }
    public Long getChatRoomId() { return chatRoomId; }
    public Long getSenderId() { return senderId; }
    public String getKind() { return kind; }
    public String getContent() { return content; }
    public Long getAppointmentId() { return appointmentId; }
    public Long getExchangeProposalId() { return exchangeProposalId; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}