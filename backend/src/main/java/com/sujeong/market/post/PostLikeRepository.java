package com.sujeong.market.post;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface PostLikeRepository extends JpaRepository<PostLike, Long> {

    boolean existsByUserIdAndPostId(Long userId, Long postId);

    Optional<PostLike> findByUserIdAndPostId(Long userId, Long postId);

    // 목록에서 "내가 찜한 글인지" 한 번에 확인할 때
    List<PostLike> findByUserIdAndPostIdIn(Long userId, Collection<Long> postIds);

    // 내 찜 목록 (최근에 찜한 순)
    List<PostLike> findByUserIdOrderByCreatedAtDescIdDesc(Long userId);

    // 글을 지울 때 그 글의 찜 기록도 같이 지우기
    void deleteByPostId(Long postId);

    // 탈퇴할 때 내 찜 기록 지우기
    void deleteByUserId(Long userId);
}