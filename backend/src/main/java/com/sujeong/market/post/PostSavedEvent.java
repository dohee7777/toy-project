package com.sujeong.market.post;

import java.util.List;

// 글이 등록·수정됐을 때 보내는 신호. 저장이 끝난 뒤 매칭 알림을 따로 계산함 (ai.MatchService)
public record PostSavedEvent(List<Long> postIds) {}
