// 교환 제안 목업. 후보 글은 mock/posts.ts, 제안 카드는 mock/chat.ts 의 채팅방에 추가

import type { ExchangeApi } from "../exchange";
import { mockSendExchangeProposal } from "./chat";
import { mockExchangeCandidates } from "./posts";

const wait = (ms = 400) => new Promise((r) => setTimeout(r, ms));

export const mockExchangeApi: ExchangeApi = {
  async getCandidates(postId) {
    await wait();
    return { items: mockExchangeCandidates(postId) };
  },

  async propose(postId, body) {
    await wait();
    if ("offeredPostId" in body) {
      const post = mockExchangeCandidates(postId).find((p) => p.id === body.offeredPostId);
      const offeredPost = post ? { id: post.id, title: post.title, thumbnailUrl: post.thumbnailUrl } : null;
      return mockSendExchangeProposal(postId, { offeredPost, otherItem: null });
    }
    return mockSendExchangeProposal(postId, { offeredPost: null, otherItem: body.otherItem });
  },
};
