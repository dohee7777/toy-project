package com.sujeong.market.chat;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ExchangeProposalRepository extends JpaRepository<ExchangeProposal, Long> {

    List<ExchangeProposal> findByChatRoomIdOrderByIdDesc(Long chatRoomId);

    boolean existsByChatRoomIdAndStatus(Long chatRoomId, String status);
}
