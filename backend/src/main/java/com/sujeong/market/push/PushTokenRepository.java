package com.sujeong.market.push;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

public interface PushTokenRepository extends JpaRepository<PushToken, Long> {

    List<PushToken> findByToken(String token);

    @Transactional
    void deleteByToken(String token);
}
