// 마이 API (노션 API 명세서 2장 MY-05·MY-07, 4장 MY-01·PF-01, 8장 알림·마이)
// 목업 스위치(src/api/mockFlags.ts)가 my 이면 서버 대신 src/api/mock/my.ts 사용
// - 전부 서버에 열림 (거래 내역·반납·탈퇴 경고 BE #39, 알림 설정 BE #41)
//   (받은 후기 수 reviewCount 는 BE 추가 예정(PR #33), 없으면 0)

import type { Campus, VerifyStatus } from "./auth";
import { isMock } from "./mockFlags";
import { api } from "./client";
import { mockMyApi } from "./mock/my";
import type { Direction, Page, PostCard, PostSort, PostStatus } from "./posts";

// GET /users/me (MY-01). departments 는 학과 code 배열(첫 번째가 학과 배지)
export type MyInfo = {
  id: number;
  studentId: string;
  profileImageUrl: string | null;
  nickname: string;
  departments: string[];
  campus: Campus;
  bio: string | null;
  completedCount: number;
  cancelCount: number;
  reviewCount?: number;
  freeTimeRegistered: boolean;
  verifyStatus: VerifyStatus;
  isReverifyPeriod: boolean;
  counts: { myPosts: number; sold: number; rentManage: number; purchases: number; likes: number };
  suspension: { reason: string | null; until: string | null } | null;
};

// PATCH /users/me. 바뀐 필드만. profileImageUrl·bio 는 "" 를 보내면 지워짐
export type UpdateMeRequest = {
  profileImageUrl?: string;
  nickname?: string;
  departments?: string[];
  campus?: Campus;
  bio?: string;
};

// GET /users/{id} (PF-01, 내 프로필 피드)
export type UserProfile = {
  id: number;
  profileImageUrl: string | null;
  nickname: string;
  departments: string[];
  campus: Campus;
  lastSeenAt: string | null;
  completedCount: number;
  cancelCount: number;
  reviewCount?: number;
  bio: string | null;
};

// 내 글 관리 카드: 글 카드 + 끌올 정보
export type MyPostCard = PostCard & { bump?: { remainingToday: number; nextAvailableAt: string | null } | null };
export type MyPostsPage = Page<MyPostCard> & { total: number; remainingBumpToday: number };

export type MyPostsQuery = {
  direction?: Direction;
  status?: PostStatus[];
  sort?: PostSort;
  q?: string;
  cursor?: string | null;
  size?: number;
};

export type UserPostsQuery = Omit<MyPostsQuery, "status"> & { status?: PostStatus };

// 거래 내역 (MY-03)
export type TransactionType = "BUY" | "SELL" | "RENT" | "EXCHANGE" | "GIVE";
export type TransactionStatus = "IN_PROGRESS" | "COMPLETED" | "RENTING" | "RETURNED" | "CANCELED";
export type TransactionFilter = "IN_PROGRESS" | "COMPLETED";

export type Transaction = {
  id: number;
  post: { id?: number; title: string; thumbnailUrl: string | null; price: number | null };
  partner: { id?: number; nickname: string } | null;
  type: TransactionType;
  status: TransactionStatus;
  // BE 추가(12/18): 카드 위 날짜, 반납 확인 버튼(빌려준 사람만) 표시용
  createdAt?: string | null;
  myRole?: "SELLER" | "BUYER";
  completedAt: string | null;
  dueDate: string | null;
  returnedAt: string | null;
  dDay: number | null;
  reviewWritten?: boolean; // 내가 후기를 썼는지 (BE #42)
};

export type TransactionsQuery = {
  type?: "BUY" | "SELL" | "RENT" | "EXCHANGE";
  status?: TransactionFilter;
  q?: string;
  cursor?: string | null;
  size?: number;
};

// 알림 설정 (MY-05). trade = 약속·반납일·처분 기한·거래 상태
export type NotificationSettings = { chat: boolean; match: boolean; keyword: boolean; trade: boolean };

// 문의하기 (MY-07)
export type InquiryType = "ACCOUNT_AUTH" | "SUSPENSION_REPORT" | "TRADE" | "APP_ERROR" | "ETC";
export type InquiryRequest = { type: InquiryType; content: string; imageUrls?: string[] };

export type MyApi = {
  getMe(): Promise<MyInfo>;
  updateMe(body: UpdateMeRequest): Promise<MyInfo>;
  getUser(id: number): Promise<UserProfile>;
  getUserPosts(id: number, query: UserPostsQuery): Promise<Page<PostCard>>;
  getMyPosts(query: MyPostsQuery): Promise<MyPostsPage>;
  getLikes(cursor?: string | null): Promise<Page<PostCard>>;
  getTransactions(query: TransactionsQuery): Promise<Page<Transaction>>;
  confirmReturn(transactionId: number): Promise<void>;
  getNotificationSettings(): Promise<NotificationSettings>;
  updateNotificationSettings(body: Partial<NotificationSettings>): Promise<NotificationSettings>;
  // 진행 중 거래가 있으면 409 HAS_ACTIVE_TRANSACTIONS. confirm=true 로 다시 보내면 탈퇴
  withdraw(confirm: boolean): Promise<void>;
  sendInquiry(body: InquiryRequest): Promise<{ inquiryId: number }>;
};

const realMyApi: MyApi = {
  getMe: () => api.get("/users/me"),
  updateMe: (body) => api.patch("/users/me", body),
  getUser: (id) => api.get(`/users/${id}`),
  getUserPosts: (id, query) => api.get(`/users/${id}/posts`, query),
  // status 는 쉼표로 여러 개 (예: status=ON_SALE,AVAILABLE)
  getMyPosts: ({ status, ...rest }) =>
    api.get("/users/me/posts", { ...rest, status: status?.length ? status.join(",") : undefined }),
  getLikes: (cursor) => api.get("/users/me/likes", { cursor }),
  // 글이 삭제되면 post 가 null 로 옴 → 빈 값으로 채움 (post.id 는 BE에 추가 요청함)
  getTransactions: (query) =>
    api.get<Page<Transaction>>("/users/me/transactions", query).then((p) => ({
      ...p,
      items: p.items.map((t) => ({ ...t, post: t.post ?? { title: "삭제된 글", thumbnailUrl: null, price: null } })),
    })),
  confirmReturn: (id) => api.post(`/transactions/${id}/return`),
  getNotificationSettings: () => api.get("/users/me/notification-settings"),
  updateNotificationSettings: (body) => api.patch("/users/me/notification-settings", body),
  withdraw: (confirm) => api.delete("/users/me", { query: { confirm } }),
  sendInquiry: (body) => api.post("/inquiries", body),
};

export const myApi: MyApi = isMock("my") ? mockMyApi : realMyApi;
