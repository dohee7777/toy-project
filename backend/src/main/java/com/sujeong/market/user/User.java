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
    public void changePasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }
}