package com.sujeong.market.post;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;

public interface PostBumpRepository extends JpaRepository<PostBump, Long> {

    long countByUserIdAndBumpedAtGreaterThanEqual(Long userId, LocalDateTime since);
}