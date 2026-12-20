package com.sujeong.market.notification;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface NotificationRepository extends JpaRepository<Notification, Long> {

    List<Notification> findByUserIdOrderByIdDesc(Long userId);

    List<Notification> findByUserIdAndReadFalse(Long userId);

    long countByUserIdAndReadFalse(Long userId);

    // 탈퇴할 때 내 알림 지우기
    void deleteByUserId(Long userId);

    // 같은 알림을 두 번 보내지 않으려고 확인
    boolean existsByUserIdAndTypeAndTargetIdAndCreatedAtAfter(Long userId, String type, Long targetId,
                                                               LocalDateTime after);

    boolean existsByUserIdAndTypeAndCreatedAtAfter(Long userId, String type, LocalDateTime after);

    boolean existsByUserIdAndTitleAndCreatedAtAfter(Long userId, String title, LocalDateTime after);

    boolean existsByUserIdAndTitleAndTargetIdAndCreatedAtAfter(Long userId, String title, Long targetId,
                                                                LocalDateTime after);
}
