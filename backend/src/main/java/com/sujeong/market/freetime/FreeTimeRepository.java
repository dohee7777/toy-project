package com.sujeong.market.freetime;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FreeTimeRepository extends JpaRepository<FreeTime, Long> {
    List<FreeTime> findByUserIdOrderByIdAsc(Long userId);
    boolean existsByUserId(Long userId);
    void deleteByUserId(Long userId);
}