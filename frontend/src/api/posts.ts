// 글 목록·검색, 카테고리, 알림 수, 글 상세·찜·상태 변경·끌올·삭제, 글 등록·수정 API (노션 API 명세서 3·4장)
// 목업 스위치(src/api/mockFlags.ts)가 posts 이면 서버 대신 src/api/mock/posts.ts 사용

import type { Campus } from "./auth";
import { isMock } from "./mockFlags";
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
// deadline: 처분 기한 가까운 순 (⭐, 기한 없거나 지난 글은 뒤)
export type PostSort = "latest" | "price" | "deadline";

export type DurationUnit = "DAY" | "HOUR";
export type RentPeriod = { min: number; max: number; unit: DurationUnit };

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
  deadline?: string | null; // ⭐ 처분 기한 "2026-12-24"
  aiWarningIgnored?: boolean; // ⭐ AI 금지 품목 경고를 무시하고 올린 글 (BE #51)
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
  // ⭐ 오늘~n일 안 처분 기한 글만 (거래 끝난 글 제외). 홈 Top 5: sort=deadline&deadlineWithin=10&size=5
  deadlineWithin?: number;
  q?: string;
  cursor?: string | null;
  size?: number;
};

export type Page<T> = { items: T[]; nextCursor: string | null };

export type Category = { code: CategoryCode; name: string };

// 글 상세 (GET /posts/{id}, 노션 API 명세서 4장)
export type PostDetail = {
  id: number;
  direction: Direction;
  methods: Method[];
  title: string;
  description: string;
  imageUrls: string[];
  category: CategoryCode;
  tags: string[];
  campus: Campus;
  isOnline: boolean;
  place: { id: number; name: string } | null;
  condition: { note: string | null; book: BookCondition[] } | null;
  price: number | null;
  originalPrice: number | null;
  isGiveaway: boolean;
  wantedTags: string[];
  // 대여가 있는 글만. 내놓아요는 price, 구해요는 desiredPrice(희망 대여료)
  // 구해요 글에서 기간을 안 적으면 minDuration·maxDuration·durationUnit 이 null
  rent: {
    price?: number | null;
    desiredPrice?: number | null;
    minDuration: number | null;
    maxDuration: number | null;
    durationUnit: DurationUnit | null;
  } | null;
  rentCount: number;
  neededDate?: string | null;
  deadline?: string | null; // ⭐ 처분 기한
  aiWarningIgnored?: boolean; // ⭐ AI 경고 무시 (BE #51)
  status: PostStatus;
  createdAt: string;
  bumpedAt: string | null;
  likeCount: number;
  chatCount: number;
  viewCount: number;
  isLiked: boolean;
  linkedPost: {
    id: number;
    methods: Method[];
    title: string;
    price: number | null;
    status: PostStatus;
    dueDate?: string | null;
  } | null;
  // 작성자 계정을 찾지 못하면 null (탈퇴 등)
  author: { id: number; nickname: string; departmentBadge: string; completedCount: number } | null;
  isMine: boolean;
  // 내 글일 때만 옴
  bump?: { remainingToday: number; nextAvailableAt: string | null } | null;
};

// ---- 글 등록·수정 (POST /posts, PATCH /posts/{id}) ----

export type PostCondition = { note?: string | null; book: BookCondition[] };
export type RentInput = {
  price?: number;
  desiredPrice?: number | null;
  minDuration?: number | null;
  maxDuration?: number | null;
  durationUnit?: DurationUnit | null;
};

export type CreatePostRequest = {
  direction: Direction;
  methods: Method[];
  title: string;
  description: string;
  category: CategoryCode;
  tags: string[];
  imageUrls: string[];
  campus: Campus;
  isOnline: boolean;
  placeId?: number | null;
  condition?: PostCondition;
  checkId?: string | null;
  sell?: { price: number; originalPrice?: number | null };
  exchange?: { wantedTags: string[] };
  buy?: { desiredPrice?: number | null };
  rent?: RentInput;
  neededDate?: string | null;
  deadline?: string | null; // ⭐ 처분 기한 (내놓아요만, 오늘~1년)
  ignoreProhibited?: boolean; // ⭐ 금지 품목 경고를 무시하고 등록 (BE #51)
};

// 바뀐 필드만 보냄. direction·methods 는 수정 불가. removeDeadline=true 면 처분 기한 지움
export type UpdatePostRequest = Partial<Omit<CreatePostRequest, "direction" | "methods" | "checkId" | "ignoreProhibited">> & {
  removeDeadline?: boolean;
};

export type CreatePostResult = { postId: number; linkedPostId: number | null };

export type Place = { id: number; campus: Campus; name: string; description: string };

// 🤖 추천 카테고리·태그 + 금지 품목 검사 (POST /posts/ai-suggest)
export type AiSuggestion = {
  checkId: string | null;
  category: CategoryCode | null;
  tags: string[];
  prohibited: { isProhibited: boolean; item: string | null; type: string | null; reason: string | null } | null;
};

// 🤖 등록 후 매칭 (GET /posts/{id}/matches). 내놓아요 글은 notifiedCount 도 옴
export type MatchResult = { notifiedCount?: number; items: PostCard[] };

export type LikeResult = { isLiked: boolean; likeCount: number };
export type BumpResult = { bumpedAt: string; remainingToday: number; nextAvailableAt: string | null };

export type PostsApi = {
  getPosts(query: PostQuery): Promise<Page<PostCard>>;
  getCategories(): Promise<{ items: Category[] }>;
  getUnreadNotificationCount(): Promise<{ count: number }>;
  getPost(id: number): Promise<PostDetail>;
  like(id: number): Promise<LikeResult>;
  unlike(id: number): Promise<LikeResult>;
  changeStatus(id: number, status: PostStatus): Promise<void>;
  bump(id: number): Promise<BumpResult>;
  deletePost(id: number): Promise<void>;
  createPost(body: CreatePostRequest): Promise<CreatePostResult>;
  updatePost(id: number, body: UpdatePostRequest): Promise<{ postId: number }>;
  getPlaces(campus?: Campus): Promise<{ items: Place[] }>;
  aiSuggest(body: { title: string; description: string }): Promise<AiSuggestion>;
  getMatches(id: number): Promise<MatchResult>;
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
  getPost: (id) => api.get(`/posts/${id}`),
  like: (id) => api.post(`/posts/${id}/likes`),
  unlike: (id) => api.delete(`/posts/${id}/likes`),
  changeStatus: (id, status) => api.patch(`/posts/${id}/status`, { status }),
  bump: (id) => api.post(`/posts/${id}/bump`),
  deletePost: (id) => api.delete(`/posts/${id}`),
  createPost: (body) => api.post("/posts", body),
  updatePost: (id, body) => api.patch(`/posts/${id}`, body),
  getPlaces: (campus) => api.get("/meta/places", { campus }),
  aiSuggest: (body) => api.post("/posts/ai-suggest", body),
  getMatches: (id) => api.get(`/posts/${id}/matches`),
};

export const postsApi: PostsApi = isMock("posts") ? mockPostsApi : realPostsApi;
