// 글 목록·검색, 카테고리, 알림 수 API (노션 API 명세서 3장)
// EXPO_PUBLIC_USE_MOCK=true 이면 서버 대신 src/api/mock/posts.ts 사용

import type { Campus } from "./auth";
import { USE_MOCK } from "./auth";
import { api } from "./client";
import { mockPostsApi } from "./mock/posts";

export type Direction = "OFFER" | "REQUEST";
export type Method = "SELL" | "RENT" | "EXCHANGE" | "BUY";
export type CategoryCode = "BOOK" | "CLOTHES" | "ELECTRONICS" | "LIVING" | "ONLINE" | "ETC";
export type BookCondition = "NO_UNDERLINE" | "NO_NOTES" | "CLEAN_COVER" | "NO_NAME" | "NO_DAMAGE";
export type PostStatus =
  | "ON_SALE"
  | "AVAILABLE"
  | "OPEN"
  | "RESERVED"
  | "RENTING"
  | "SOLD"
  | "DONE"
  | "CLOSED";
export type PostSort = "latest" | "price";

export type RentPeriod = { min: number; max: number; unit: "DAY" | "HOUR" };

// 글 카드 (GET /posts 의 items)
export type PostCard = {
  id: number;
  direction: Direction;
  methods: Method[];
  title: string;
  thumbnailUrl: string | null;
  price: number | null;
  isGiveaway: boolean;
  isFreeRental: boolean;
  rentPeriod: RentPeriod | null;
  status: PostStatus;
  campus: Campus;
  isOnline: boolean;
  tags: string[];
  likeCount: number;
  chatCount: number;
  isLiked: boolean;
  author: { id: number; nickname: string; departmentBadge: string };
  bumpedAt: string | null;
  createdAt: string;
};

export type PostQuery = {
  direction?: Direction;
  methods?: Method[];
  campus?: Campus;
  categories?: CategoryCode[];
  department?: string;
  minPrice?: number;
  maxPrice?: number;
  giveawayOnly?: boolean;
  hideDone?: boolean;
  hideReserved?: boolean;
  bookCondition?: BookCondition[];
  sort?: PostSort;
  q?: string;
  cursor?: string | null;
  size?: number;
};

export type Page<T> = { items: T[]; nextCursor: string | null };

export type Category = { code: CategoryCode; name: string };

export type PostsApi = {
  getPosts(query: PostQuery): Promise<Page<PostCard>>;
  getCategories(): Promise<{ items: Category[] }>;
  getUnreadNotificationCount(): Promise<{ count: number }>;
};

// 복수 값은 쉼표로 이어 보냄 (예: methods=SELL,RENT). 서버 형식이 다르면 여기만 바꾸면 됨
function toQuery(query: PostQuery) {
  const { methods, categories, bookCondition, ...rest } = query;
  return {
    ...rest,
    methods: methods?.length ? methods.join(",") : undefined,
    categories: categories?.length ? categories.join(",") : undefined,
    bookCondition: bookCondition?.length ? bookCondition.join(",") : undefined,
    // false 는 보내지 않음 (생략 = 꺼짐)
    giveawayOnly: rest.giveawayOnly || undefined,
    hideDone: rest.hideDone || undefined,
    hideReserved: rest.hideReserved || undefined,
  };
}

const realPostsApi: PostsApi = {
  getPosts: (query) => api.get("/posts", toQuery(query)),
  getCategories: () => api.get("/meta/categories"),
  getUnreadNotificationCount: () => api.get("/notifications/unread-count"),
};

export const postsApi: PostsApi = USE_MOCK ? mockPostsApi : realPostsApi;
