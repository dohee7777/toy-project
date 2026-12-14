package com.sujeong.market.user;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 8)
    private String studentId;

    @Column(nullable = false)
    private String passwordHash;

    @Column(nullable = false, unique = true, length = 10)
    private String nickname;

    @Column(nullable = false, length = 100)
    private String departments;

    @Column(nullable = false, length = 20)
    private String campus;

    @Column(nullable = false, length = 20)
    private String verifyStatus = "NORMAL";

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    // ---- 프로필 ----
    @Column(length = 500)
    private String profileImageUrl;

    @Column(length = 100)
    private String bio;

    @Column(nullable = false)
    private int completedCount = 0;   // 거래 완료 수

    @Column(nullable = false)
    private int cancelCount = 0;      // 약속 취소 수

    private LocalDateTime lastSeenAt; // 마지막 접속 (없으면 가입 시각으로 보여줌)

    // ---- 재인증 ----
    private LocalDateTime reverifiedAt; // 마지막으로 재인증한 시각 (없으면 한 적 없음)

    protected User() {
    }

    public User(String studentId, String passwordHash, String nickname,
                String departments, String campus) {
        this.studentId = studentId;
        this.passwordHash = passwordHash;
        this.nickname = nickname;
        this.departments = departments;
        this.campus = campus;
    }

    public Long getId() { return id; }
    public String getStudentId() { return studentId; }
    public String getPasswordHash() { return passwordHash; }
    public String getNickname() { return nickname; }
    public String getDepartments() { return departments; }
    public String getCampus() { return campus; }
    public String getVerifyStatus() { return verifyStatus; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public String getProfileImageUrl() { return profileImageUrl; }
    public String getBio() { return bio; }
    public int getCompletedCount() { return completedCount; }
    public int getCancelCount() { return cancelCount; }
    public LocalDateTime getLastSeenAt() { return lastSeenAt; }
    public LocalDateTime getReverifiedAt() { return reverifiedAt; }

    public void changePasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }

    // ---- 프로필 수정 (PATCH /users/me) ----
    public void changeNickname(String nickname) { this.nickname = nickname; }
    public void changeDepartments(String departments) { this.departments = departments; }
    public void changeCampus(String campus) { this.campus = campus; }
    public void changeProfileImageUrl(String profileImageUrl) { this.profileImageUrl = profileImageUrl; }
    public void changeBio(String bio) { this.bio = bio; }
    public void touchLastSeen() { this.lastSeenAt = LocalDateTime.now(); }

    // ---- 계정 상태 (재인증·졸업·탈퇴) ----
    public void changeVerifyStatus(String verifyStatus) { this.verifyStatus = verifyStatus; }

    // 재인증 성공: 상태를 정상으로 돌리고 재인증 시각을 기록
    public void markReverified() {
        this.verifyStatus = "NORMAL";
        this.reverifiedAt = LocalDateTime.now();
    }
}