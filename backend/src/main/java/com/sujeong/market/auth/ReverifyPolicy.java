package com.sujeong.market.auth;

import com.sujeong.market.user.User;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;

// 재인증 기간·마감일 계산 (명세 2번 "재인증 규칙")
@Component
public class ReverifyPolicy {

    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    public boolean isPeriod(User user) {
        return isPeriod(user, LocalDate.now(SEOUL));
    }

    // 오늘이 이 사용자의 재인증 대상 기간인지
    // 팀 결정(3번안): 졸업학번 이상(학번상 4학년 이상)만 매년 4월·10월 두 번. 나머지는 정기 재인증 없음
    public boolean isPeriod(User user, LocalDate today) {
        int month = today.getMonthValue();
        if (month == 4 || month == 10) {
            return isSenior(user, today);
        }
        return false;
    }

    public LocalDate dueDate(User user) {
        return dueDate(user, LocalDate.now(SEOUL));
    }

    // 기간이면 그 달의 말일, 아니면 null
    public LocalDate dueDate(User user, LocalDate today) {
        if (!isPeriod(user, today)) return null;
        return YearMonth.from(today).atEndOfMonth();
    }

    // 학번상 4학년 이상: 현재 연도 - 입학 연도 >= 3 (입학 연도는 학번 앞 4자리)
    private boolean isSenior(User user, LocalDate today) {
        try {
            int admissionYear = Integer.parseInt(user.getStudentId().substring(0, 4));
            return today.getYear() - admissionYear >= 3;
        } catch (NumberFormatException | IndexOutOfBoundsException e) {
            return false;
        }
    }
}