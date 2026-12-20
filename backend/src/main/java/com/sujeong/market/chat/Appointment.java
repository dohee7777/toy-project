package com.sujeong.market.chat;

import jakarta.persistence.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

// 약속. status: PROPOSED → ACCEPTED / CHANGE_REQUESTED / CANCELED
// ⭐ 합의 취소: 확정(ACCEPTED)된 약속에 한쪽이 취소 요청(cancelRequestedBy) → 상대가 수락하면 취소 횟수 없이 CANCELED
@Entity
@Table(name = "appointments",
        indexes = @Index(name = "idx_appointments_room", columnList = "chat_room_id"))
public class Appointment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "chat_room_id", nullable = false)
    private Long chatRoomId;

    @Column(nullable = false)
    private Long proposedBy;

    @Column(name = "appointment_date", nullable = false)
    private LocalDate date;

    @Column(name = "appointment_time", nullable = false, length = 5)
    private String time;   // HH:mm

    private Integer placeId;

    @Column(nullable = false, length = 20)
    private String status = "PROPOSED";

    private Long canceledBy;

    private Long cancelRequestedBy;   // ⭐ 합의 취소를 요청한 사람 (요청 없으면 null)

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    protected Appointment() {
    }

    public Appointment(Long chatRoomId, Long proposedBy, LocalDate date, String time, Integer placeId) {
        this.chatRoomId = chatRoomId;
        this.proposedBy = proposedBy;
        this.date = date;
        this.time = time;
        this.placeId = placeId;
    }

    public Long getId() { return id; }
    public Long getChatRoomId() { return chatRoomId; }
    public Long getProposedBy() { return proposedBy; }
    public LocalDate getDate() { return date; }
    public String getTime() { return time; }
    public Integer getPlaceId() { return placeId; }
    public String getStatus() { return status; }
    public Long getCanceledBy() { return canceledBy; }
    public Long getCancelRequestedBy() { return cancelRequestedBy; }

    public void requestCancel(Long userId) { this.cancelRequestedBy = userId; }
    public void clearCancelRequest() { this.cancelRequestedBy = null; }

    // 진행 중인 약속 (제안됨 또는 확정)
    public boolean isActive() {
        return "PROPOSED".equals(status) || "ACCEPTED".equals(status);
    }

    public void accept() { this.status = "ACCEPTED"; }
    public void markChangeRequested() { this.status = "CHANGE_REQUESTED"; }

    public void cancel(Long userId) {
        this.status = "CANCELED";
        this.canceledBy = userId;
    }
}