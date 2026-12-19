package com.sujeong.market.trade;

import com.sujeong.market.post.Post;
import com.sujeong.market.post.PostRepository;
import org.springframework.stereotype.Component;

// 거래가 취소됐을 때 글 상태를 되돌리는 도구 (약속 취소, 다른 방 거래 완료 때 같이 씀)
@Component
public class TradePosts {

    private final PostRepository postRepository;
    private final TransactionRepository txRepository;

    public TradePosts(PostRepository postRepository, TransactionRepository txRepository) {
        this.postRepository = postRepository;
        this.txRepository = txRepository;
    }

    // 취소된 거래의 글을 원래 상태로. 교환이면 제안한 사람이 내놓은 글도 같이
    public void release(Transaction tx) {
        postRepository.findById(tx.getPostId()).ifPresent(this::restoreIfFree);
        if (tx.getOfferedPostId() != null) {
            postRepository.findById(tx.getOfferedPostId()).ifPresent(this::restoreIfFree);
        }
    }

    // 예약 중인 글을 원래 상태로 (그 글로 진행 중인 다른 거래가 없을 때만)
    public void restoreIfFree(Post p) {
        if (!"RESERVED".equals(p.getStatus())) return;
        if (txRepository.existsByPostIdAndStatus(p.getId(), "IN_PROGRESS")) return;
        if (txRepository.existsByOfferedPostIdAndStatus(p.getId(), "IN_PROGRESS")) return;
        if ("REQUEST".equals(p.getDirection())) {
            p.setStatus("OPEN");
        } else if (p.getMethods().size() == 1 && p.getMethods().contains("RENT")) {
            p.setStatus("AVAILABLE");
        } else {
            p.setStatus("ON_SALE");
        }
    }
}
