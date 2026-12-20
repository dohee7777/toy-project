package com.sujeong.market.block;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface BlockRepository extends JpaRepository<Block, Long> {

    List<Block> findByBlockerIdOrderByIdDesc(Long blockerId);

    Optional<Block> findByBlockerIdAndBlockedId(Long blockerId, Long blockedId);

    boolean existsByBlockerIdAndBlockedId(Long blockerId, Long blockedId);

    void deleteByBlockerId(Long blockerId);

    // 둘 중 한 명이라도 상대를 차단했는지 (채팅 막을 때)
    default boolean eitherBlocked(Long a, Long b) {
        return existsByBlockerIdAndBlockedId(a, b) || existsByBlockerIdAndBlockedId(b, a);
    }
}
