// 교환 제안 API (노션 API 명세서 5장). 받은 제안 수락·거절은 chat.ts 의 respondExchange
// 목업 스위치(src/api/mockFlags.ts)가 exchange 이면 서버 대신 src/api/mock/exchange.ts 사용

import { isMock } from "./mockFlags";
import { api } from "./client";
import { mockExchangeApi } from "./mock/exchange";
import type { PostCard } from "./posts";

// 내 내놓아요 글 (ON_SALE만, 예약 중 제외). recommended: 상대 글의 원하는 물건 태그와 내 글 태그가 겹침
// matchedTags: 겹친 태그 (안 겹치면 빈 배열)
export type ExchangeCandidate = PostCard & { recommended: boolean; matchedTags?: string[] };

// 내 글을 고르거나(offeredPostId) 기타 직접 입력(otherItem) 중 하나
// message 는 선택값이고 EX-01 화면에 입력칸이 없어 보내지 않음
export type ExchangeProposalRequest =
  | { offeredPostId: number; message?: string }
  | { otherItem: string; message?: string };

export type ExchangeApi = {
  getCandidates(postId: number): Promise<{ items: ExchangeCandidate[] }>;
  propose(postId: number, body: ExchangeProposalRequest): Promise<{ proposalId: number; chatRoomId: number }>;
};

const realExchangeApi: ExchangeApi = {
  getCandidates: (postId) => api.get(`/posts/${postId}/exchange-candidates`),
  propose: (postId, body) => api.post(`/posts/${postId}/exchange-proposals`, body),
};

export const exchangeApi: ExchangeApi = isMock("exchange") ? mockExchangeApi : realExchangeApi;
