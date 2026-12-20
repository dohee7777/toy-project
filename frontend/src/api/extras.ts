// 후순위(⭐) 기능 API: 후기·신고·차단·키워드 알림·책 정보 검색 (노션 API 명세서 9장, BE #42·#44·#48·#49)
// 목업 스위치(src/api/mockFlags.ts)가 extras 이면 서버 대신 src/api/mock/extras.ts 사용

import { isMock } from "./mockFlags";
import { api } from "./client";
import { mockExtrasApi } from "./mock/extras";
import type { Page, PostCard } from "./posts";

// ---------- 후기 ----------
export type CodeLabel = { code: string; label: string };

export type Review = {
  id: number;
  rating: number;
  keywords: string[]; // 좋았던 점 문구
  comment: string | null;
  author: { id: number; nickname: string; profileImageUrl: string | null } | null;
  date: string;
  post: { id: number; title: string } | null;
};

// GET /users/{id}/reviews. 후기가 없으면 rating·satisfactionRate 는 null
export type ReviewPage = Page<Review> & {
  rating: number | null;
  satisfactionRate: number | null;
  reviewCount: number;
  keywordCounts: (CodeLabel & { count: number })[];
};

export type ReviewRequest = { rating: number; goodPoints: string[]; comment?: string };

// ---------- 신고 ----------
export type ReportTargetType = "POST" | "USER";
export type ReportStatus = "RECEIVED" | "REVIEWING" | "RESOLVED" | "NO_VIOLATION";
export type ReportRequest = {
  targetType: ReportTargetType;
  targetId: number;
  reasons: string[];
  description?: string;
  screenshotUrls?: string[];
};
export type MyReport = {
  id: number;
  status: ReportStatus;
  reasons: string[];
  reasonLabels: string[];
  target: { type: ReportTargetType; id: number; userId: number | null; nickname: string | null; postTitle: string | null };
  reportedAt: string;
  resolvedAt: string | null;
};

// ---------- 차단 ----------
export type BlockedUser = {
  userId: number;
  nickname: string;
  profileImageUrl: string | null;
  departmentBadge: string | null;
  blockedAt: string;
};

// ---------- 키워드 ----------
export type Keyword = {
  id: number;
  keyword: string;
  enabled: boolean;
  newCount: number; // 최근 7일 맞는 글 수
  recentPost: { id: number; title: string; thumbnailUrl: string | null } | null;
  createdAt: string;
};
export type KeywordList = { items: Keyword[]; total: number; max: number };
export type KeywordMatch = PostCard & { matchedKeyword: string };

// ---------- 책 ----------
export type Book = {
  isbn: string | null;
  title: string;
  authors: string[];
  publisher: string | null;
  price: number | null; // 정가, 모르면 null
  thumbnailUrl: string | null;
  publishedDate: string | null;
};

export type ExtrasApi = {
  // 후기
  getReviewPoints(): Promise<CodeLabel[]>;
  writeReview(transactionId: number, body: ReviewRequest): Promise<{ reviewId: number }>;
  getUserReviews(userId: number | "me", cursor?: string | null): Promise<ReviewPage>;
  // 신고
  getReportReasons(): Promise<CodeLabel[]>;
  report(body: ReportRequest): Promise<{ reportId: number }>;
  getMyReports(cursor?: string | null): Promise<Page<MyReport>>;
  // 차단
  block(userId: number): Promise<unknown>;
  unblock(userId: number): Promise<unknown>;
  getBlocks(): Promise<{ items: BlockedUser[]; total: number }>;
  // 키워드
  getKeywords(): Promise<KeywordList>;
  addKeyword(keyword: string): Promise<{ id: number }>;
  updateKeyword(id: number, body: { keyword?: string; enabled?: boolean }): Promise<unknown>;
  deleteKeyword(id: number): Promise<unknown>;
  getKeywordMatches(size?: number): Promise<{ items: KeywordMatch[] }>;
  // 책 (ISBN 형식 오류 400, 없는 책 404, 외부 검색 실패 502 BOOK_SEARCH_FAILED)
  findBookByIsbn(isbn: string): Promise<Book>;
  searchBooks(q: string): Promise<{ items: Book[] }>;
};

const realExtrasApi: ExtrasApi = {
  getReviewPoints: () => api.get("/meta/review-points"),
  writeReview: (id, body) => api.post(`/transactions/${id}/reviews`, body),
  getUserReviews: (userId, cursor) => api.get(`/users/${userId}/reviews`, { cursor: cursor ?? undefined, size: 20 }),
  getReportReasons: () => api.get("/meta/report-reasons"),
  report: (body) => api.post("/reports", body),
  getMyReports: (cursor) => api.get("/reports/me", { cursor: cursor ?? undefined, size: 20 }),
  block: (userId) => api.post("/blocks", { userId }),
  unblock: (userId) => api.delete(`/blocks/${userId}`),
  getBlocks: () => api.get("/blocks"),
  getKeywords: () => api.get("/keywords"),
  addKeyword: (keyword) => api.post("/keywords", { keyword }),
  updateKeyword: (id, body) => api.patch(`/keywords/${id}`, body),
  deleteKeyword: (id) => api.delete(`/keywords/${id}`),
  getKeywordMatches: (size = 10) => api.get("/keywords/matches", { size }),
  findBookByIsbn: (isbn) => api.get(`/books/isbn/${encodeURIComponent(isbn)}`),
  searchBooks: (q) => api.get("/books/search", { q, size: 10 }),
};

export const extrasApi: ExtrasApi = isMock("extras") ? mockExtrasApi : realExtrasApi;

// ISBN 처럼 보이면 ISBN 조회, 아니면 제목 검색
export function looksLikeIsbn(text: string) {
  const digits = text.replace(/[-\s]/g, "");
  return /^(\d{9}[\dXx]|\d{13})$/.test(digits);
}
