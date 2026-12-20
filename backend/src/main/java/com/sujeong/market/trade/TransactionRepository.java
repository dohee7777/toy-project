package com.sujeong.market.trade;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TransactionRepository extends JpaRepository<Transaction, Long> {

    List<Transaction> findByChatRoomIdOrderByIdDesc(Long chatRoomId);

    boolean existsByPostIdAndStatus(Long postId, String status);

    List<Transaction> findByPostIdAndStatus(Long postId, String status);

    boolean existsByOfferedPostIdAndStatus(Long offeredPostId, String status);

    List<Transaction> findByOfferedPostIdAndStatus(Long offeredPostId, String status);

    List<Transaction> findBySellerIdOrPartnerIdOrderByIdDesc(Long sellerId, Long partnerId);

    List<Transaction> findByStatus(String status);
}