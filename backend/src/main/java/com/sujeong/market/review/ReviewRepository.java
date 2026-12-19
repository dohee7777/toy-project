package com.sujeong.market.review;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface ReviewRepository extends JpaRepository<Review, Long> {

    boolean existsByTransactionIdAndAuthorId(Long transactionId, Long authorId);

    long countByTargetId(Long targetId);

    List<Review> findByTargetIdOrderByIdDesc(Long targetId);

    List<Review> findByAuthorIdAndTransactionIdIn(Long authorId, Collection<Long> transactionIds);
}
