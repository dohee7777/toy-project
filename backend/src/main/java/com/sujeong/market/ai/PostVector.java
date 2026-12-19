package com.sujeong.market.ai;

import jakarta.persistence.*;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

// 글 벡터 (유사 글 매칭용). 숫자 배열을 쉼표로 이어서 저장
@Entity
@Table(name = "post_vectors")
public class PostVector {

    @Id
    private Long postId;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String vector;

    @Column(nullable = false)
    private int dims;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    protected PostVector() {
    }

    public PostVector(Long postId, List<Double> values) {
        this.postId = postId;
        this.vector = values.stream().map(String::valueOf).collect(Collectors.joining(","));
        this.dims = values.size();
    }

    public Long getPostId() { return postId; }

    public List<Double> toList() {
        List<Double> out = new ArrayList<>();
        for (String s : vector.split(",")) out.add(Double.parseDouble(s));
        return out;
    }
}