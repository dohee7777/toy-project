// 글 목록·카테고리·알림 수 목업 (EXPO_PUBLIC_USE_MOCK=true 일 때만 사용)
// 서버 명세(GET /posts 쿼리·정렬·커서)를 흉내 냄. 사진은 없음(회색 자리 표시)
// - 검색 결과 없음 확인용 검색어 예시: 없는물건
// - 글 상세(PO-01) 확인용 글: 공학용 계산기(판매·교환, 연결된 대여 글이 대여 중), 학사모 대여(무료 대여),
//   전자레인지 나눔해요(나눔), 폰트 파일(온라인), 자료구조 교재 구해요(구해요), 노트북 거치대(판매 완료)
// - 내 글(목업 계정 20250001 = 수정123): C언어 입문 교재, 빔 프로젝터 대여

import type { Campus } from "../auth";
import { ApiError } from "../client";
import type {
  BookCondition,
  Category,
  CategoryCode,
  Method,
  PostCard,
  PostDetail,
  PostQuery,
  PostsApi,
  PostStatus,
} from "../posts";

const categories: Category[] = [
  { code: "BOOK", name: "교재·도서" },
  { code: "CLOTHES", name: "과잠·의류" },
  { code: "ELECTRONICS", name: "전자기기" },
  { code: "LIVING", name: "생활·자취" },
  { code: "ONLINE", name: "온라인 상품" },
  { code: "ETC", name: "기타" },
];

type Seed = {
  title: string;
  direction?: "OFFER" | "REQUEST";
  methods: Method[];
  price: number | null;
  category: CategoryCode;
  status?: PostStatus;
  campus?: Campus;
  dept?: string;
  tags?: string[];
  rent?: [number, number];
  online?: boolean;
  book?: BookCondition[];
  mine?: boolean;
  note?: string;
  wanted?: string[];
  place?: string;
  desc?: string;
  original?: number;
  link?: number; // 연결 글의 seeds 순번 (판매 ↔ 대여)
  due?: string; // 연결 글이 대여 중일 때 반납 예정일
  needed?: string; // 구해요 필요한 날짜
};

// 위에서부터 최신 글
const seeds: Seed[] = [
  { title: "공학용 계산기", methods: ["SELL", "EXCHANGE"], price: 15000, original: 30000, category: "ELECTRONICS", tags: ["컴퓨터공학과", "공학수학"], note: "사용감 적음 · 기능 이상 없음", wanted: ["자료구조", "C언어 교재"], place: "도서관 앞", link: 2 },
  { title: "캘리그라피 펜 세트", methods: ["SELL"], price: 0, category: "LIVING" },
  { title: "공학용 계산기 빌려드려요", methods: ["RENT"], price: 1000, category: "ELECTRONICS", rent: [1, 7], status: "RENTING", tags: ["공학용계산기"], link: 0, due: "2026-12-10" },
  { title: "자료구조 교재 (OOO 교수님 수업)", methods: ["SELL", "EXCHANGE"], price: 12000, category: "BOOK", status: "RESERVED", campus: "UNJEONG", tags: ["자료구조", "전공책"], book: ["NO_NAME", "NO_DAMAGE"], wanted: ["C언어"] },
  { title: "전자레인지 나눔해요", methods: ["SELL"], price: 0, category: "LIVING", note: "작동 잘 됨 · 겉면 긁힘 조금", place: "기숙사 1동 앞" },
  { title: "학사모 대여", methods: ["RENT"], price: 0, category: "CLOTHES", rent: [1, 7], tags: ["졸업"], note: "세탁 후 보관 · 얼룩 없음", place: "학생회관 1층" },
  { title: "공학용 계산기 (fx-570)", methods: ["SELL"], price: 10000, category: "ELECTRONICS", campus: "UNJEONG", tags: ["공학용계산기"] },
  { title: "자료구조 교재 구해요", direction: "REQUEST", methods: ["BUY", "RENT"], price: 10000, category: "BOOK", status: "OPEN", tags: ["자료구조"], desc: "시험 기간에만 쓰면 돼서 대여도 괜찮아요", needed: "2026-12-10" },
  { title: "과잠 M 사이즈", methods: ["SELL", "EXCHANGE"], price: 30000, category: "CLOTHES", dept: "경영학과" },
  { title: "미술 도구 세트", methods: ["SELL"], price: 0, category: "ETC", campus: "UNJEONG" },
  { title: "노트북 거치대", methods: ["SELL"], price: 8000, original: 20000, category: "ELECTRONICS", status: "SOLD", note: "사용감 적음 · 기능 이상 없음" },
  { title: "C언어 입문 교재", methods: ["SELL"], price: 8000, category: "BOOK", tags: ["C언어", "전공책"], book: ["NO_UNDERLINE", "NO_NOTES"], mine: true },
  { title: "보조배터리 빌려요", direction: "REQUEST", methods: ["RENT"], price: 500, category: "ELECTRONICS", status: "OPEN", rent: [1, 2] },
  { title: "기숙사 전기포트", methods: ["SELL"], price: 5000, category: "LIVING", dept: "경영학과" },
  { title: "어도비 정품 공유 계정 아님, 폰트 파일", methods: ["SELL"], price: 3000, category: "ONLINE", online: true, desc: "구매 후 파일로 보내드려요" },
  { title: "빔 프로젝터 대여", methods: ["RENT"], price: 3000, category: "ELECTRONICS", rent: [1, 3], status: "RENTING", mine: true },
  { title: "경영학원론 교재", methods: ["SELL"], price: 9000, category: "BOOK", dept: "경영학과", book: ["CLEAN_COVER"] },
  { title: "원룸 행거", methods: ["SELL"], price: 0, category: "LIVING", campus: "UNJEONG" },
  { title: "통계학 교재 구해요", direction: "REQUEST", methods: ["BUY", "RENT"], price: null, category: "BOOK", status: "OPEN", rent: [7, 30] },
  { title: "미니 냉장고", methods: ["SELL"], price: 40000, category: "LIVING" },
  { title: "보드게임 대여", methods: ["RENT"], price: 2000, category: "ETC", rent: [1, 2] },
  { title: "자료구조 필기 노트", methods: ["SELL"], price: 2000, category: "BOOK", tags: ["자료구조"] },
  { title: "아이패드 펜슬 1세대", methods: ["SELL", "EXCHANGE"], price: 50000, category: "ELECTRONICS" },
  { title: "책상 스탠드", methods: ["SELL"], price: 7000, category: "LIVING", status: "RESERVED" },
  { title: "실험복 빌려요", direction: "REQUEST", methods: ["RENT"], price: 0, category: "CLOTHES", status: "RESERVED", rent: [1, 1] },
];

const HOUR = 60 * 60 * 1000;
const now = Date.now();

// 목업 가입 계정 20250001 (mock/auth.ts) 의 id·닉네임
const MY_ID = 1;
const MY_AUTHOR = { id: MY_ID, nickname: "수정123", departmentBadge: "컴퓨터공학과" };

const posts: PostCard[] = seeds.map((s, i) => {
  const direction = s.direction ?? "OFFER";
  const isRent = s.methods.includes("RENT") && direction === "OFFER";
  const status: PostStatus = s.status ?? (direction === "REQUEST" ? "OPEN" : isRent ? "AVAILABLE" : "ON_SALE");
  // 서로 연결된 판매·대여 글은 작성자가 같음
  const a = s.link != null ? Math.min(i, s.link) : i;
  const created = new Date(now - (i * 7 + 1) * HOUR * (i < 3 ? 0.1 : 1)).toISOString();
  return {
    id: 100 + i,
    direction,
    methods: s.methods,
    title: s.title,
    thumbnailUrl: null,
    price: s.price,
    isGiveaway: s.price === 0 && s.methods.includes("SELL"),
    isFreeRental: s.price === 0 && s.methods.includes("RENT"),
    rentPeriod: s.rent ? { min: s.rent[0], max: s.rent[1], unit: "DAY" } : null,
    status,
    campus: s.campus ?? "SUJEONG",
    isOnline: !!s.online,
    tags: s.tags ?? [],
    likeCount: (i * 3) % 7,
    chatCount: (i * 2) % 5,
    isLiked: false,
    author: s.mine
      ? MY_AUTHOR
      : { id: 7 + (a % 4), nickname: `수정${120 + (a % 4)}`, departmentBadge: s.dept ?? "컴퓨터공학과" },
    bumpedAt: i === 3 ? new Date(now - 20 * 60 * 1000).toISOString() : null,
    createdAt: created,
  };
});

// 책 상태는 글 카드에 없어서 목업 안에서만 따로 들고 있음
const bookConditions = new Map(seeds.map((s, i) => [100 + i, s.book ?? []]));
const categoryOf = new Map(seeds.map((s, i) => [100 + i, s.category]));
const deptCode: Record<string, string> = { 컴퓨터공학과: "CSE", 경영학과: "BIZ" };

const sortTime = (p: PostCard) => Date.parse(p.bumpedAt ?? p.createdAt);
const DONE: PostStatus[] = ["SOLD", "DONE"];

function wait(ms = 500) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function filter(q: PostQuery) {
  const keyword = q.q?.trim().toLowerCase();
  return posts.filter((p) => {
    if (p.status === "CLOSED") return false;
    if (q.direction && p.direction !== q.direction) return false;
    if (q.methods?.length && !p.methods.some((m) => q.methods!.includes(m))) return false;
    if (q.campus && p.campus !== q.campus) return false;
    if (q.categories?.length && !q.categories.includes(categoryOf.get(p.id)!)) return false;
    if (q.department && deptCode[p.author.departmentBadge] !== q.department) return false;
    if (q.minPrice != null && (p.price ?? 0) < q.minPrice) return false;
    if (q.maxPrice != null && (p.price ?? 0) > q.maxPrice) return false;
    if (q.giveawayOnly && !p.isGiveaway) return false;
    if (q.hideDone && DONE.includes(p.status)) return false;
    if (q.hideReserved && p.status === "RESERVED") return false;
    if (q.bookCondition?.length) {
      const has = bookConditions.get(p.id) ?? [];
      if (!q.bookCondition.every((c) => has.includes(c))) return false;
    }
    if (keyword) {
      const text = [p.title, ...p.tags].join(" ").toLowerCase().replace(/\s/g, "");
      if (!text.includes(keyword.replace(/\s/g, ""))) return false;
    }
    return true;
  });
}

export const mockPostsApi: PostsApi = {
  async getPosts(query) {
    await wait();
    const list = filter(query).sort((a, b) =>
      query.sort === "price" ? (a.price ?? 0) - (b.price ?? 0) : sortTime(b) - sortTime(a),
    );
    const start = Number(query.cursor ?? 0);
    const size = query.size ?? 20;
    const items = list.slice(start, start + size);
    const next = start + size < list.length ? String(start + size) : null;
    return { items, nextCursor: next };
  },

  async getCategories() {
    await wait(150);
    return { items: categories };
  },

  async getUnreadNotificationCount() {
    await wait(150);
    return { count: 2 };
  },

  async getPost(id) {
    await wait(400);
    return toDetail(find(id));
  },

  async like(id) {
    await wait(150);
    const p = find(id);
    if (!p.isLiked) {
      p.isLiked = true;
      p.likeCount += 1;
    }
    return { isLiked: true, likeCount: p.likeCount };
  },

  async unlike(id) {
    await wait(150);
    const p = find(id);
    if (p.isLiked) {
      p.isLiked = false;
      p.likeCount -= 1;
    }
    return { isLiked: false, likeCount: p.likeCount };
  },

  async changeStatus(id, status) {
    await wait(300);
    const p = find(id, true);
    if (!canChange(p.status, status)) throw new ApiError("INVALID_STATE", "지금은 이 상태로 바꿀 수 없어요.", 400);
    p.status = status;
  },

  async bump(id) {
    await wait(300);
    const p = find(id, true);
    if (bumpsLeft <= 0) throw new ApiError("BUMP_LIMIT_EXCEEDED", "오늘 끌올을 모두 썼어요.", 400);
    const next = nextBumpAt(p);
    if (next) throw new ApiError("BUMP_TOO_SOON", "같은 글은 24시간마다 끌올할 수 있어요.", 400);
    bumpsLeft -= 1;
    p.bumpedAt = new Date().toISOString();
    return { bumpedAt: p.bumpedAt, remainingToday: bumpsLeft, nextAvailableAt: nextBumpAt(p) };
  },

  async deletePost(id) {
    await wait(300);
    const p = find(id, true);
    posts.splice(posts.indexOf(p), 1);
  },
};

// ---- 글 상세 (PO-01) ----

const PLACE_IDS: Record<string, number> = {};
let bumpsLeft = 5; // 유저당 하루 5회 (목업은 앱을 다시 켜면 초기화)

function find(id: number, mineOnly = false) {
  const p = posts.find((x) => x.id === id);
  if (!p) throw new ApiError("NOT_FOUND", "글을 찾을 수 없어요.", 404);
  if (mineOnly && p.author.id !== MY_ID) throw new ApiError("FORBIDDEN", "내 글만 바꿀 수 있어요.", 403);
  return p;
}

function nextBumpAt(p: PostCard) {
  const last = Date.parse(p.bumpedAt ?? p.createdAt);
  const next = last + 24 * HOUR;
  return next > Date.now() ? new Date(next).toISOString() : null;
}

// 명세 「상태 변경 규칙」: ON_SALE·AVAILABLE·OPEN ↔ RESERVED, → SOLD, → DONE
function canChange(from: PostStatus, to: PostStatus) {
  if (from === to) return false;
  const open: PostStatus[] = ["ON_SALE", "AVAILABLE", "OPEN"];
  if (to === "RESERVED") return open.includes(from);
  if (open.includes(to)) return from === "RESERVED";
  if (to === "SOLD" || to === "DONE") return open.includes(from) || from === "RESERVED";
  return false;
}

function toDetail(p: PostCard): PostDetail {
  const i = p.id - 100;
  const s = seeds[i];
  const isRent = p.methods.includes("RENT") && p.direction === "OFFER";
  const placeName = s.place ?? "도서관 앞";
  PLACE_IDS[placeName] ??= Object.keys(PLACE_IDS).length + 1;
  const linkedCard = s.link != null ? posts.find((x) => x.id === 100 + s.link!) : undefined;
  const linkedSeed = s.link != null ? seeds[s.link] : undefined;
  const isMine = p.author.id === MY_ID;
  return {
    id: p.id,
    direction: p.direction,
    methods: p.methods,
    title: p.title,
    description: s.desc ?? "설명이 들어가는 자리예요\n물건 상태, 사용 기간, 구매 시기 등을 적어요",
    imageUrls: [],
    category: s.category,
    tags: p.tags,
    campus: p.campus,
    isOnline: p.isOnline,
    place: p.isOnline ? null : { id: PLACE_IDS[placeName], name: placeName },
    condition: p.direction === "REQUEST" ? null : { note: s.note ?? "사용감 적음 · 기능 이상 없음", book: s.book ?? [] },
    price: p.price,
    originalPrice: s.original ?? null,
    isGiveaway: p.isGiveaway,
    wantedTags: s.wanted ?? [],
    rent:
      isRent && p.rentPeriod
        ? { price: p.price ?? 0, minDuration: p.rentPeriod.min, maxDuration: p.rentPeriod.max, durationUnit: p.rentPeriod.unit }
        : null,
    rentCount: isRent || linkedCard?.methods.includes("RENT") ? 3 : 0,
    neededDate: s.needed ?? null,
    status: p.status,
    createdAt: p.createdAt,
    bumpedAt: p.bumpedAt,
    likeCount: p.likeCount,
    chatCount: p.chatCount,
    viewCount: 37,
    isLiked: p.isLiked,
    linkedPost: linkedCard
      ? {
          id: linkedCard.id,
          methods: linkedCard.methods,
          title: linkedCard.title,
          price: linkedCard.price,
          status: linkedCard.status,
          dueDate: linkedCard.status === "RENTING" ? (linkedSeed?.due ?? null) : null,
        }
      : null,
    author: { ...p.author, completedCount: 12 },
    isMine,
    bump: isMine ? { remainingToday: bumpsLeft, nextAvailableAt: nextBumpAt(p) } : null,
  };
}
