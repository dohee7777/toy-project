// 글 목록·카테고리·알림 수 목업 (EXPO_PUBLIC_USE_MOCK=true 일 때만 사용)
// 서버 명세(GET /posts 쿼리·정렬·커서)를 흉내 냄. 사진은 없음(회색 자리 표시)
// - 검색 결과 없음 확인용 검색어 예시: 없는물건
// - 글 상세(PO-01) 확인용 글: 공학용 계산기(판매·교환, 연결된 대여 글이 대여 중), 학사모 대여(무료 대여),
//   전자레인지 나눔해요(나눔), 폰트 파일(온라인), 자료구조 교재 구해요(구해요), 노트북 거치대(판매 완료)
// - 내 글(목업 계정 20250001 = 수정123): C언어 입문 교재, 빔 프로젝터 대여, 캘리그라피 펜 세트(나눔)
// - 글쓰기(WR-01): 등록·수정한 글은 앱이 켜져 있는 동안 목록·상세에 보임
//   AI 추천 확인용: 제목에 "렌즈"·"의약품"이 들어가면 금지 품목, "계산기"·"교재" 등은 카테고리·태그 추천
//   등록 완료 매칭 확인용: 제목에 "계산기"가 들어가면 매칭 글이 보임

import type { Campus } from "../auth";
import { ApiError } from "../client";
import type {
  AiSuggestion,
  BookCondition,
  Category,
  CategoryCode,
  CreatePostRequest,
  Method,
  Place,
  PostCard,
  PostDetail,
  PostQuery,
  PostsApi,
  PostStatus,
  UpdatePostRequest,
} from "../posts";

import { mockUnreadNotificationCount } from "./notifications";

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
  dl?: number; // ⭐ 처분 기한 (오늘부터 n일 뒤)
};

// 위에서부터 최신 글
const seeds: Seed[] = [
  { title: "공학용 계산기", dl: 1, methods: ["SELL", "EXCHANGE"], price: 15000, original: 30000, category: "ELECTRONICS", tags: ["컴퓨터공학과", "공학수학"], note: "사용감 적음 · 기능 이상 없음", wanted: ["자료구조", "C언어"], place: "도서관 앞", link: 2 },
  { title: "캘리그라피 펜 세트", dl: 3, methods: ["SELL"], price: 0, category: "LIVING", mine: true },
  { title: "공학용 계산기 빌려드려요", methods: ["RENT"], price: 1000, category: "ELECTRONICS", rent: [1, 7], status: "RENTING", tags: ["공학용계산기"], link: 0, due: "2026-12-10" },
  { title: "자료구조 교재 (OOO 교수님 수업)", methods: ["SELL", "EXCHANGE"], price: 12000, category: "BOOK", status: "RESERVED", campus: "UNJEONG", tags: ["자료구조", "전공책"], book: ["NO_NAME", "NO_DAMAGE"], wanted: ["C언어"] },
  { title: "전자레인지 나눔해요", methods: ["SELL"], price: 0, category: "LIVING", note: "작동 잘 됨 · 겉면 긁힘 조금", place: "기숙사 1동 앞" },
  { title: "학사모 대여", methods: ["RENT"], price: 0, category: "CLOTHES", rent: [1, 7], tags: ["졸업"], note: "세탁 후 보관 · 얼룩 없음", place: "학생회관 1층" },
  { title: "공학용 계산기 (fx-570)", dl: 6, methods: ["SELL"], price: 10000, category: "ELECTRONICS", campus: "UNJEONG", tags: ["공학용계산기"] },
  { title: "자료구조 교재 구해요", direction: "REQUEST", methods: ["BUY", "RENT"], price: 10000, category: "BOOK", status: "OPEN", tags: ["자료구조"], desc: "시험 기간에만 쓰면 돼서 대여도 괜찮아요", needed: "2026-12-10" },
  { title: "과잠 M 사이즈", methods: ["SELL", "EXCHANGE"], price: 30000, category: "CLOTHES", dept: "경영학과" },
  { title: "미술 도구 세트", dl: 8, methods: ["SELL"], price: 0, category: "ETC", campus: "UNJEONG" },
  { title: "노트북 거치대", methods: ["SELL"], price: 8000, original: 20000, category: "ELECTRONICS", status: "SOLD", note: "사용감 적음 · 기능 이상 없음" },
  { title: "C언어 입문 교재", methods: ["SELL"], price: 8000, category: "BOOK", tags: ["C언어", "전공책"], book: ["NO_UNDERLINE", "NO_NOTES"], mine: true },
  { title: "보조배터리 빌려요", direction: "REQUEST", methods: ["RENT"], price: 500, category: "ELECTRONICS", status: "OPEN", rent: [1, 2] },
  { title: "기숙사 전기포트", dl: 9, methods: ["SELL"], price: 5000, category: "LIVING", dept: "경영학과" },
  { title: "어도비 정품 공유 계정 아님, 폰트 파일", methods: ["SELL"], price: 3000, category: "ONLINE", online: true, desc: "구매 후 파일로 보내드려요" },
  { title: "빔 프로젝터 대여", methods: ["RENT"], price: 3000, category: "ELECTRONICS", rent: [1, 3], status: "RENTING", mine: true },
  { title: "경영학원론 교재", methods: ["SELL"], price: 9000, category: "BOOK", dept: "경영학과", book: ["CLEAN_COVER"] },
  { title: "원룸 행거", methods: ["SELL"], price: 0, category: "LIVING", campus: "UNJEONG" },
  { title: "통계학 교재 구해요", direction: "REQUEST", methods: ["BUY", "RENT"], price: null, category: "BOOK", status: "OPEN", rent: [7, 30] },
  { title: "미니 냉장고", dl: 4, methods: ["SELL"], price: 40000, category: "LIVING" },
  { title: "보드게임 대여", methods: ["RENT"], price: 2000, category: "ETC", rent: [1, 2] },
  { title: "자료구조 필기 노트", methods: ["SELL"], price: 2000, category: "BOOK", tags: ["자료구조"] },
  { title: "아이패드 펜슬 1세대", methods: ["SELL", "EXCHANGE"], price: 50000, category: "ELECTRONICS" },
  { title: "책상 스탠드", methods: ["SELL"], price: 7000, category: "LIVING", status: "RESERVED" },
  { title: "실험복 빌려요", direction: "REQUEST", methods: ["RENT"], price: 0, category: "CLOTHES", status: "RESERVED", rent: [1, 1] },
  // 교환 제안(EX-01) 후보용 내 글 (뒤에 붙여서 위 글들의 id는 그대로)
  { title: "자료구조 교재 (OOO 교수님)", methods: ["SELL"], price: 10000, category: "BOOK", tags: ["자료구조", "전공책"], book: ["NO_NOTES"], mine: true },
  { title: "자취 의자", methods: ["SELL", "EXCHANGE"], price: 5000, category: "LIVING", tags: ["의자"], mine: true },
];

const HOUR = 60 * 60 * 1000;
const now = Date.now();
const pad2 = (n: number) => String(n).padStart(2, "0");
function dayFromNow(n: number) {
  const d = new Date(now + n * 24 * HOUR);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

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
    deadline: s.dl != null ? dayFromNow(s.dl) : null,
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
    const today = dayFromNow(0);
    const until = query.deadlineWithin != null ? dayFromNow(query.deadlineWithin) : null;
    const live = (p: PostCard) => (p.deadline && p.deadline >= today ? p.deadline : null);
    const list = filter(query)
      .filter((p) => !until || (live(p) && p.deadline! <= until && !DONE.includes(p.status) && p.status !== "RESERVED"))
      .sort((a, b) => {
        if (query.sort === "price") return (a.price ?? 0) - (b.price ?? 0);
        if (query.sort === "deadline") {
          const da = live(a) ?? "9999";
          const db = live(b) ?? "9999";
          if (da !== db) return da < db ? -1 : 1;
        }
        return sortTime(b) - sortTime(a);
      });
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
    return { count: mockUnreadNotificationCount() };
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

  async createPost(body) {
    await wait(700);
    const ignored = !!body.ignoreProhibited && !!findProhibited(`${body.title} ${body.description}`);
    if (!body.ignoreProhibited) checkProhibited(body.title, body.description);
    const offer = body.direction === "OFFER";
    const hasRent = body.methods.includes("RENT");
    const main = offer ? body.methods.filter((m) => m !== "RENT") : body.methods;
    // 내놓아요에서 판매·교환과 대여를 같이 고르면 대여 글이 따로 생기고 서로 연결됨
    const first = addPost(body, main.length > 0 ? main : ["RENT"]);
    if (ignored) first.aiWarningIgnored = true;
    let linked: PostCard | null = null;
    if (offer && hasRent && main.length > 0) {
      linked = addPost(body, ["RENT"]);
      link(first, linked);
    }
    return { postId: first.id, linkedPostId: linked?.id ?? null };
  },

  async updatePost(id, body) {
    await wait(600);
    if (body.title !== undefined || body.description !== undefined) {
      const d = toDetail(find(id, true));
      checkProhibited(body.title ?? d.title, body.description ?? d.description);
    }
    const card = find(id, true);
    if (card.status === "CLOSED") throw new ApiError("INVALID_STATE", "마감된 글은 수정할 수 없어요.", 409);
    applyUpdate(card, body, true);
    const linkedId = toDetail(card).linkedPost?.id;
    const linked = linkedId != null ? posts.find((x) => x.id === linkedId) : undefined;
    // 제목·설명·사진·장소 같은 공통 필드는 연결된 글에도 같이 (가격·대여 기간은 이 글만)
    if (linked) applyUpdate(linked, body, false);
    return { postId: id };
  },

  async getPlaces(campus) {
    await wait(150);
    return { items: campus ? places.filter((p) => p.campus === campus) : places };
  },

  async aiSuggest({ title, description }) {
    await wait(700);
    return suggest(title, description);
  },

  async getMatches(id) {
    await wait(400);
    const p = find(id);
    if (!p.title.includes("계산기")) return { notifiedCount: 0, items: [] };
    const items = posts.filter((x) => x.direction !== p.direction && x.title.includes("계산기")).slice(0, 2);
    return { notifiedCount: p.direction === "OFFER" ? items.length : undefined, items };
  },
};

// ---- 글쓰기 (WR-01·WR-03) ----

// 거래 장소 (BE 목록과 같은 값. 서버 목록이 바뀌면 같이 고칠 것)
const places: Place[] = [
  { id: 6, campus: "SUJEONG", name: "성신관 앞", description: "성신관 입구" },
  { id: 7, campus: "SUJEONG", name: "수정관 앞", description: "수정관 입구" },
  { id: 2, campus: "SUJEONG", name: "중앙도서관 앞", description: "중앙도서관 입구" },
  { id: 3, campus: "SUJEONG", name: "학생회관 앞", description: "학생회관 입구" },
  { id: 1, campus: "SUJEONG", name: "정문 앞", description: "수정캠퍼스 정문" },
  { id: 8, campus: "UNJEONG", name: "A동", description: "운정그린캠퍼스 A동" },
  { id: 9, campus: "UNJEONG", name: "B동", description: "운정그린캠퍼스 B동" },
  { id: 10, campus: "UNJEONG", name: "C동", description: "운정그린캠퍼스 C동" },
  { id: 4, campus: "UNJEONG", name: "정문 앞", description: "운정그린캠퍼스 정문" },
];

// 등록·수정한 글의 상세 값 (예시 글은 seeds 에서 만들고, 새 글은 여기에 그대로 저장)
const customDetails = new Map<number, PostDetail>();
let nextId = 1000;

function addPost(body: CreatePostRequest, methods: Method[]): PostCard {
  const id = nextId++;
  const offer = body.direction === "OFFER";
  const isRentPost = methods.includes("RENT");
  const sellPrice = methods.includes("SELL") ? (body.sell?.price ?? null) : null;
  const rentPrice = offer ? (body.rent?.price ?? null) : (body.rent?.desiredPrice ?? null);
  const price = offer
    ? isRentPost
      ? rentPrice
      : sellPrice
    : (body.buy?.desiredPrice ?? (methods.includes("RENT") ? rentPrice : null));
  const period =
    isRentPost && body.rent?.minDuration && body.rent.maxDuration && body.rent.durationUnit
      ? { min: body.rent.minDuration, max: body.rent.maxDuration, unit: body.rent.durationUnit }
      : null;
  const now = new Date().toISOString();
  const card: PostCard = {
    id,
    direction: body.direction,
    methods,
    title: body.title.trim(),
    thumbnailUrl: body.imageUrls[0] ?? null,
    price,
    isGiveaway: offer && methods.includes("SELL") && price === 0,
    isFreeRental: offer && isRentPost && price === 0,
    rentPeriod: period,
    status: !offer ? "OPEN" : isRentPost ? "AVAILABLE" : "ON_SALE",
    campus: body.campus,
    isOnline: body.isOnline,
    tags: body.tags,
    likeCount: 0,
    chatCount: 0,
    isLiked: false,
    author: MY_AUTHOR,
    bumpedAt: null,
    createdAt: now,
    deadline: offer ? (body.deadline ?? null) : null,
  };
  posts.unshift(card);
  bookConditions.set(id, body.condition?.book ?? []);
  categoryOf.set(id, body.category);
  const place = body.placeId != null ? places.find((x) => x.id === body.placeId) : undefined;
  customDetails.set(id, {
    id,
    direction: body.direction,
    methods,
    title: card.title,
    description: body.description,
    imageUrls: body.imageUrls,
    category: body.category,
    tags: body.tags,
    campus: body.campus,
    isOnline: body.isOnline,
    place: !body.isOnline && place ? { id: place.id, name: place.name } : null,
    condition: { note: body.condition?.note ?? null, book: body.condition?.book ?? [] },
    price,
    originalPrice: methods.includes("SELL") ? (body.sell?.originalPrice ?? null) : null,
    isGiveaway: card.isGiveaway,
    wantedTags: methods.includes("EXCHANGE") ? (body.exchange?.wantedTags ?? []) : [],
    rent: isRentPost
      ? {
          ...(offer ? { price: rentPrice ?? 0 } : { desiredPrice: rentPrice }),
          minDuration: period?.min ?? null,
          maxDuration: period?.max ?? null,
          durationUnit: period?.unit ?? null,
        }
      : null,
    rentCount: 0,
    neededDate: offer ? null : (body.neededDate ?? null),
    status: card.status,
    createdAt: now,
    bumpedAt: null,
    likeCount: 0,
    chatCount: 0,
    viewCount: 0,
    isLiked: false,
    linkedPost: null,
    author: { ...MY_AUTHOR, completedCount: 12 },
    isMine: true,
    bump: null,
  });
  return card;
}

function link(a: PostCard, b: PostCard) {
  const da = customDetails.get(a.id)!;
  const db = customDetails.get(b.id)!;
  da.linkedPost = { id: b.id, methods: b.methods, title: b.title, price: b.price, status: b.status, dueDate: null };
  db.linkedPost = { id: a.id, methods: a.methods, title: a.title, price: a.price, status: a.status, dueDate: null };
}

function applyUpdate(card: PostCard, body: UpdatePostRequest, own: boolean) {
  const d = toDetail(card);
  const next: PostDetail = { ...d };
  if (body.title !== undefined) next.title = card.title = body.title.trim();
  if (body.description !== undefined) next.description = body.description;
  if (body.category !== undefined) {
    next.category = body.category;
    categoryOf.set(card.id, body.category);
  }
  if (body.tags !== undefined) next.tags = card.tags = body.tags;
  if (body.imageUrls !== undefined) {
    next.imageUrls = body.imageUrls;
    card.thumbnailUrl = body.imageUrls[0] ?? null;
  }
  if (body.campus !== undefined) next.campus = card.campus = body.campus;
  if (body.isOnline !== undefined) next.isOnline = card.isOnline = body.isOnline;
  if (next.isOnline) next.place = null;
  else if (body.placeId != null) {
    const place = places.find((x) => x.id === body.placeId);
    next.place = place ? { id: place.id, name: place.name } : null;
  }
  if (body.condition?.book) {
    next.condition = { note: next.condition?.note ?? "", book: body.condition.book };
    bookConditions.set(card.id, body.condition.book);
  }
  if (body.neededDate !== undefined) next.neededDate = body.neededDate;
  if (body.removeDeadline) card.deadline = null;
  else if (body.deadline !== undefined && card.direction === "OFFER") card.deadline = body.deadline;
  if (own) {
    if (body.sell && card.methods.includes("SELL")) {
      next.price = card.price = body.sell.price;
      next.originalPrice = body.sell.originalPrice ?? null;
      next.isGiveaway = card.isGiveaway = card.direction === "OFFER" && body.sell.price === 0;
    }
    if (body.exchange && card.methods.includes("EXCHANGE")) next.wantedTags = body.exchange.wantedTags;
    if (body.buy && card.methods.includes("BUY")) next.price = card.price = body.buy.desiredPrice ?? null;
    if (body.rent && card.methods.includes("RENT") && next.rent) {
      const r = body.rent;
      const rentPrice = card.direction === "OFFER" ? r.price : r.desiredPrice;
      next.rent = {
        ...next.rent,
        ...(card.direction === "OFFER" ? { price: rentPrice ?? 0 } : { desiredPrice: rentPrice ?? null }),
        minDuration: r.minDuration ?? null,
        maxDuration: r.maxDuration ?? null,
        durationUnit: r.durationUnit ?? null,
      };
      if (card.direction === "OFFER" || !card.methods.includes("BUY")) next.price = card.price = rentPrice ?? null;
      card.isFreeRental = card.direction === "OFFER" && rentPrice === 0;
      card.rentPeriod =
        r.minDuration && r.maxDuration && r.durationUnit ? { min: r.minDuration, max: r.maxDuration, unit: r.durationUnit } : null;
    }
  }
  if (next.linkedPost) next.linkedPost = { ...next.linkedPost };
  customDetails.set(card.id, next);
}

const PROHIBITED_WORDS: { word: string; type: string; item: string }[] = [
  { word: "렌즈", type: "CONTACT_LENS", item: "콘택트렌즈" },
  { word: "의약품", type: "MEDICINE_MEDICAL", item: "의약품" },
];

function findProhibited(text: string) {
  return PROHIBITED_WORDS.find((w) => text.includes(w.word)) ?? null;
}

function checkProhibited(title: string, description: string) {
  const hit = findProhibited(`${title} ${description}`);
  if (hit) throw new ApiError("PROHIBITED_ITEM", `${hit.item}은 교내 거래 금지 품목이에요.`, 400);
}

const CATEGORY_WORDS: [CategoryCode, string[]][] = [
  ["BOOK", ["교재", "책", "도서", "전공"]],
  ["CLOTHES", ["과잠", "옷", "후드", "학사모"]],
  ["ELECTRONICS", ["계산기", "노트북", "배터리", "충전기", "아이패드", "모니터"]],
  ["LIVING", ["전자레인지", "선풍기", "자취", "의자"]],
  ["ONLINE", ["기프티콘", "쿠폰", "파일"]],
];

function suggest(title: string, description: string): AiSuggestion {
  const text = `${title} ${description}`;
  const hit = findProhibited(text);
  const category = CATEGORY_WORDS.find(([, words]) => words.some((w) => text.includes(w)))?.[0] ?? "ETC";
  const words = title
    .split(/[\s,·()]+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && w.length <= 20);
  const extra: Record<CategoryCode, string[]> = {
    BOOK: ["전공책", "교재"],
    CLOTHES: ["과잠"],
    ELECTRONICS: ["공학수학", "계산기"],
    LIVING: ["자취템"],
    ONLINE: ["기프티콘"],
    ETC: [],
  };
  const tags = [...words, ...extra[category]].filter((t, i, a) => a.indexOf(t) === i).slice(0, 5);
  return {
    checkId: `mock-${Date.now()}`,
    category,
    tags,
    prohibited: hit
      ? { isProhibited: true, item: hit.item, type: hit.type, reason: `${hit.item}은 교내 거래 금지 품목이에요` }
      : { isProhibited: false, item: null, type: null, reason: null },
  };
}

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
  const custom = customDetails.get(p.id);
  if (custom) {
    const linkedCard = custom.linkedPost ? posts.find((x) => x.id === custom.linkedPost!.id) : undefined;
    return {
      ...custom,
      deadline: p.deadline ?? null,
      aiWarningIgnored: p.aiWarningIgnored ?? false,
      status: p.status,
      bumpedAt: p.bumpedAt,
      likeCount: p.likeCount,
      isLiked: p.isLiked,
      linkedPost: custom.linkedPost && linkedCard ? { ...custom.linkedPost, status: linkedCard.status } : null,
      bump: { remainingToday: bumpsLeft, nextAvailableAt: nextBumpAt(p) },
    };
  }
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
    rent: isRent
      ? {
          price: p.price ?? 0,
          minDuration: p.rentPeriod?.min ?? null,
          maxDuration: p.rentPeriod?.max ?? null,
          durationUnit: p.rentPeriod?.unit ?? null,
        }
      : p.methods.includes("RENT")
        ? {
            desiredPrice: p.methods.includes("BUY") ? null : p.price,
            minDuration: p.rentPeriod?.min ?? null,
            maxDuration: p.rentPeriod?.max ?? null,
            durationUnit: p.rentPeriod?.unit ?? null,
          }
        : null,
    rentCount: isRent || linkedCard?.methods.includes("RENT") ? 3 : 0,
    neededDate: s.needed ?? null,
    deadline: p.deadline ?? null,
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

// 교환 제안 후보 (GET /posts/{id}/exchange-candidates 목업, mock/exchange.ts 에서 사용)
// 내 내놓아요 글 중 판매 중(ON_SALE)인 글만. 상대 글의 원하는 물건 태그와 겹치면 recommended
export function mockExchangeCandidates(postId: number) {
  const target = posts.find((p) => p.id === postId);
  if (!target) throw new ApiError("NOT_FOUND", "글을 찾을 수 없어요.", 404);
  const wanted = new Set(target.direction === "OFFER" ? (seeds[postId - 100]?.wanted ?? customDetails.get(postId)?.wantedTags ?? []) : []);
  return posts
    .filter((p) => p.author.id === MY_ID && p.direction === "OFFER" && p.status === "ON_SALE" && p.id !== postId)
    .sort((a, b) => sortTime(b) - sortTime(a))
    .map((p) => {
      const matchedTags = p.tags.filter((t) => wanted.has(t));
      return { ...p, recommended: matchedTags.length > 0, matchedTags };
    });
}

// ---- 마이 (mock/my.ts 에서 사용) ----

export const MOCK_MY_ID = MY_ID;

// 작성자 글 (최신순). 마감 글 포함
export function mockPostsOf(authorId: number) {
  return posts.filter((p) => p.author.id === authorId).sort((a, b) => sortTime(b) - sortTime(a));
}

// 키워드 알림 글 등 (mock/extras.ts 에서 사용). 마감·삭제 글 제외, 최신순
export function mockAllPosts() {
  return posts.filter((p) => p.status !== "CLOSED").sort((a, b) => sortTime(b) - sortTime(a));
}

// 찜한 글 (목업은 찜한 순서를 따로 기억하지 않아서 최신 글 순)
export function mockLikedPosts() {
  return posts.filter((p) => p.isLiked).sort((a, b) => sortTime(b) - sortTime(a));
}

export function mockBumpInfo(p: PostCard) {
  return { remainingToday: bumpsLeft, nextAvailableAt: nextBumpAt(p) };
}

export const mockBumpsLeft = () => bumpsLeft;

// 프로필 수정 후 내 글 카드의 닉네임·학과 배지도 바뀌게
export function mockUpdateMyAuthor(patch: { nickname?: string; departmentBadge?: string }) {
  Object.assign(MY_AUTHOR, patch);
}
