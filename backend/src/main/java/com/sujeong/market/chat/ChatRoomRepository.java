package com.sujeong.market.chat;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ChatRoomRepository extends JpaRepository<ChatRoom, Long> {

    Optional<ChatRoom> findByPostIdAndPartnerId(Long postId, Long partnerId);

    List<ChatRoom> findByOwnerIdOrPartnerId(Long ownerId, Long partnerId);

    long countByPostId(Long postId);
}