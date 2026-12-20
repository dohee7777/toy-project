// 후기·신고·차단·키워드·책 검색 목업 (EXPO_PUBLIC_USE_MOCK=true 또는 EXPO_PUBLIC_MOCK=extras)
// - 받은 후기: 어느 사용자든 아래 예시 후기 (내 후기는 쓰면 쌓임은 아님, 화면 확인용)
// - 신고: 보내면 "접수" 상태로 내 신고 목록에 쌓임. 예시 2건(운영팀 확인 / 조치 완료)
// - 키워드: "전공책", "공학용 계산기" 등록되어 있음. 같은 키워드 409, 10개 넘으면 409
// - 책 검색: ISBN 9788966262281 또는 제목에 "자료구조"·"C언어" → 결과, 그 밖은 없음(404)

import { ApiError } from "../client";
import type { Book, BlockedUser, CodeLabel, ExtrasApi, Keyword, MyReport, Review } from "../extras";
import { mockAllPosts } from "./posts";

const wait = (ms = 350) => new Promise((r) => setTimeout(r, ms));
const DAY = 24 * 60 * 60 * 1000;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();

const REVIEW_POINTS: CodeLabel[] = [
  { code: "ON_TIME", label: "시간 약속을 잘 지켜요" },
  { code: "AS_DESCRIBED", label: "설명과 물건이 같아요" },
  { code: "KIND", label: "친절해요" },
  { code: "FAST_REPLY", label: "답장이 빨라요" },
  { code: "GOOD_PRICE", label: "가격이 합리적이에요" },
];

const REPORT_REASONS: CodeLabel[] = [
  { code: "SCAM", label: "사기가 의심돼요" },
  { code: "NO_SHOW", label: "약속을 지키지 않았어요" },
  { code: "PROHIBITED", label: "금지 품목을 팔아요" },
  { code: "ACCOUNT_TRADE", label: "계정을 넘겨받은 것 같아요" },
  { code: "ETC", label: "기타" },
];
const reasonLabel = (code: string) => REPORT_REASONS.find((r) => r.code === code)?.label ?? code;

const reviews: Review[] = [
  {
    id: 1,
    rating: 5,
    keywords: ["시간 약속을 잘 지켜요", "설명과 물건이 같아요"],
    comment: "약속 시간보다 10분 먼저 와 계셨어요\n계산기도 설명대로 깨끗해서 잘 쓰고 있어요",
    author: { id: 21, nickname: "수정이B", profileImageUrl: null },
    date: ago(3),
    post: { id: 100, title: "공학용 계산기" },
  },
  {
    id: 2,
    rating: 5,
    keywords: ["친절해요"],
    comment: null,
    author: { id: 22, nickname: "수정이C", profileImageUrl: null },
    date: ago(40),
    post: { id: 103, title: "전공 교재 세트" },
  },
  {
    id: 3,
    rating: 4,
    keywords: ["시간 약속을 잘 지켜요", "답장이 빨라요", "친절해요"],
    comment: "답장이 빨라서 금방 거래했어요",
    author: null,
    date: ago(60),
    post: { id: 106, title: "공학용 계산기 (fx-570)" },
  },
];

let reportSeq = 3;
const reports: MyReport[] = [
  {
    id: 2,
    status: "REVIEWING",
    reasons: ["NO_SHOW"],
    reasonLabels: [reasonLabel("NO_SHOW")],
    target: { type: "USER", id: 31, userId: 31, nickname: "수정이X", postTitle: null },
    reportedAt: ago(1),
    resolvedAt: null,
  },
  {
    id: 1,
    status: "RESOLVED",
    reasons: ["PROHIBITED"],
    reasonLabels: [reasonLabel("PROHIBITED")],
    target: { type: "POST", id: 140, userId: 32, nickname: "수정이Y", postTitle: "콘택트렌즈 팔아요" },
    reportedAt: ago(9),
    resolvedAt: ago(7),
  },
];

const blocks: BlockedUser[] = [
  { userId: 31, nickname: "수정이X", profileImageUrl: null, departmentBadge: "경영학과", blockedAt: ago(2) },
];

let keywordSeq = 3;
const keywords: { id: number; keyword: string; enabled: boolean; createdAt: string }[] = [
  { id: 1, keyword: "전공책", enabled: true, createdAt: ago(5) },
  { id: 2, keyword: "공학용 계산기", enabled: true, createdAt: ago(3) },
];

const norm = (s: string) => s.toLowerCase().replace(/\s/g, "");
const matchesOf = (keyword: string) =>
  mockAllPosts().filter((p) => norm([p.title, ...p.tags].join(" ")).includes(norm(keyword)));

const BOOKS: Book[] = [
  {
    isbn: "9788966262281",
    title: "자료구조와 알고리즘",
    authors: ["홍길동"],
    publisher: "수정출판",
    price: 32000,
    thumbnailUrl: null,
    publishedDate: "2023-03-02",
  },
  {
    isbn: "9791162243077",
    title: "C언어 입문",
    authors: ["김수정", "이성신"],
    publisher: "성신북스",
    price: 28000,
    thumbnailUrl: null,
    publishedDate: "2022-08-15",
  },
];

export const mockExtrasApi: ExtrasApi = {
  async getReviewPoints() {
    await wait(150);
    return REVIEW_POINTS;
  },
  async writeReview(_id, body) {
    await wait();
    if (body.rating < 1 || body.rating > 5) throw new ApiError("INVALID_INPUT", "별점을 골라 주세요.", 400);
    return { reviewId: Date.now() };
  },
  async getUserReviews() {
    await wait();
    const counts = new Map<string, number>();
    reviews.forEach((r) => r.keywords.forEach((k) => counts.set(k, (counts.get(k) ?? 0) + 1)));
    const avg = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
    return {
      rating: Math.round(avg * 10) / 10,
      satisfactionRate: Math.round((reviews.filter((r) => r.rating >= 4).length / reviews.length) * 100),
      reviewCount: reviews.length,
      keywordCounts: REVIEW_POINTS.map((p) => ({ ...p, count: counts.get(p.label) ?? 0 }))
        .filter((k) => k.count > 0)
        .sort((a, b) => b.count - a.count),
      items: reviews,
      nextCursor: null,
    };
  },

  async getReportReasons() {
    await wait(150);
    return REPORT_REASONS;
  },
  async report(body) {
    await wait();
    if (!body.reasons.length) throw new ApiError("INVALID_INPUT", "신고 사유를 골라 주세요.", 400);
    const id = reportSeq++;
    reports.unshift({
      id,
      status: "RECEIVED",
      reasons: body.reasons,
      reasonLabels: body.reasons.map(reasonLabel),
      target: {
        type: body.targetType,
        id: body.targetId,
        userId: body.targetType === "USER" ? body.targetId : null,
        nickname: body.targetType === "USER" ? "상대" : null,
        postTitle: body.targetType === "POST" ? "신고한 글" : null,
      },
      reportedAt: new Date().toISOString(),
      resolvedAt: null,
    });
    return { reportId: id };
  },
  async getMyReports() {
    await wait();
    return { items: [...reports], nextCursor: null };
  },

  async block(userId) {
    await wait();
    if (blocks.some((b) => b.userId === userId)) throw new ApiError("ALREADY_EXISTS", "이미 차단한 사용자예요.", 409);
    blocks.unshift({ userId, nickname: `사용자 ${userId}`, profileImageUrl: null, departmentBadge: null, blockedAt: new Date().toISOString() });
    return { blocked: true };
  },
  async unblock(userId) {
    await wait();
    const i = blocks.findIndex((b) => b.userId === userId);
    if (i >= 0) blocks.splice(i, 1);
    return { blocked: false };
  },
  async getBlocks() {
    await wait();
    return { items: [...blocks], total: blocks.length };
  },

  async getKeywords() {
    await wait();
    const items: Keyword[] = keywords.map((k) => {
      const m = matchesOf(k.keyword);
      return {
        ...k,
        newCount: Math.min(m.length, 2),
        recentPost: m[0] ? { id: m[0].id, title: m[0].title, thumbnailUrl: m[0].thumbnailUrl } : null,
      };
    });
    return { items, total: items.length, max: 10 };
  },
  async addKeyword(keyword) {
    await wait();
    const k = keyword.trim();
    if (!k) throw new ApiError("INVALID_INPUT", "키워드를 입력해 주세요.", 400);
    if (keywords.some((x) => norm(x.keyword) === norm(k))) throw new ApiError("ALREADY_EXISTS", "이미 등록한 키워드예요.", 409);
    if (keywords.length >= 10) throw new ApiError("INVALID_STATE", "키워드는 10개까지 등록할 수 있어요.", 409);
    const id = keywordSeq++;
    keywords.unshift({ id, keyword: k, enabled: true, createdAt: new Date().toISOString() });
    return { id };
  },
  async updateKeyword(id, body) {
    await wait(200);
    const k = keywords.find((x) => x.id === id);
    if (!k) throw new ApiError("NOT_FOUND", "키워드를 찾을 수 없어요.", 404);
    if (body.keyword !== undefined) {
      if (keywords.some((x) => x.id !== id && norm(x.keyword) === norm(body.keyword!)))
        throw new ApiError("ALREADY_EXISTS", "이미 등록한 키워드예요.", 409);
      k.keyword = body.keyword.trim();
    }
    if (body.enabled !== undefined) k.enabled = body.enabled;
    return { id };
  },
  async deleteKeyword(id) {
    await wait(200);
    const i = keywords.findIndex((x) => x.id === id);
    if (i >= 0) keywords.splice(i, 1);
    return { deleted: true };
  },
  async getKeywordMatches(size = 10) {
    await wait();
    const seen = new Set<number>();
    const items = keywords
      .filter((k) => k.enabled)
      .flatMap((k) => matchesOf(k.keyword).map((p) => ({ ...p, matchedKeyword: k.keyword })))
      .filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)))
      .slice(0, size);
    return { items };
  },

  async findBookByIsbn(isbn) {
    await wait(600);
    const digits = isbn.replace(/[-\s]/g, "");
    if (!/^(\d{9}[\dXx]|\d{13})$/.test(digits)) throw new ApiError("INVALID_INPUT", "ISBN 형식이 올바르지 않아요.", 400);
    const b = BOOKS.find((x) => x.isbn === digits);
    if (!b) throw new ApiError("NOT_FOUND", "책 정보를 찾지 못했어요.", 404);
    return b;
  },
  async searchBooks(q) {
    await wait(600);
    return { items: BOOKS.filter((b) => norm(b.title).includes(norm(q))) };
  },
};
