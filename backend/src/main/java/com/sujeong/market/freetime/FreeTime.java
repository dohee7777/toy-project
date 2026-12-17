package com.sujeong.market.freetime;

import jakarta.persistence.*;

// 공강 시간표 한 줄. kind가 CLASS면 수업(이름 있음), SLOT이면 공강.
@Entity
@Table(name = "free_times", indexes = @Index(columnList = "userId"))
public class FreeTime {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long userId;

    @Column(nullable = false, length = 10)
    private String kind;

    @Column(length = 100)
    private String name;

    @Column(nullable = false, length = 3)
    private String dayOfWeek;   // MON ~ SAT

    @Column(nullable = false, length = 5)
    private String startTime;   // HH:mm

    @Column(nullable = false, length = 5)
    private String endTime;     // HH:mm

    protected FreeTime() {
    }

    public FreeTime(Long userId, String kind, String name,
                    String dayOfWeek, String startTime, String endTime) {
        this.userId = userId;
        this.kind = kind;
        this.name = name;
        this.dayOfWeek = dayOfWeek;
        this.startTime = startTime;
        this.endTime = endTime;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public String getKind() { return kind; }
    public String getName() { return name; }
    public String getDayOfWeek() { return dayOfWeek; }
    public String getStartTime() { return startTime; }
    public String getEndTime() { return endTime; }
}