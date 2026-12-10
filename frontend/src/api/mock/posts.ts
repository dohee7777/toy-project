// 글 목록·카테고리·알림 수 목업 (EXPO_PUBLIC_USE_MOCK=true 일 때만 사용)
// 서버 명세(GET /posts 쿼리·정렬·커서)를 흉내 냄. 사진은 없음(회색 자리 표시)
// - 검색 결과 없음 확인용 검색어 예시: 없는물건

import type { Campus } from "../auth";
import type { Category, CategoryCode, Method, PostCard, PostQuery, PostsApi, PostStatus } from "../posts";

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
  book?: string[];
};

// 위에서부터 최신 글
const seeds: Seed[] = [
  { title: "공학용 계산기", methods: ["SELL"], price: 15000, category: "ELECTRONICS", tags: ["공학용계산기"] },
  { title: "캘리그라피 펜 세트", methods: ["SELL"], price: 0, category: "LIVING" },
  { title: "공학용 계산기 빌려드려요", methods: ["RENT"], price: 1000, category: "ELECTRONICS", rent: [1, 7], tags: ["공학용계산기"] },
  { title: "자료구조 교재 (OOO 교수님 수업)", methods: ["SELL", "EXCHANGE"], price: 12000, category: "BOOK", status: "RESERVED", campus: "UNJEONG", tags: ["자료구조", "전공책"], book: ["NO_NAME", "NO_DAMAGE"] },
  { title: "전자레인지 나눔해요", methods: ["SELL"], price: 0, category: "LIVING" },
  { title: "학사모 대여", methods: ["RENT"], price: 0, category: "CLOTHES", rent: [1, 3], tags: ["학사모", "졸업"] },
  { title: "공학용 계산기 (fx-570)", methods: ["SELL"], price: 10000, category: "ELECTRONICS", campus: "UNJEONG", tags: ["공학용계산기"] },
  { title: "자료구조 교재 구해요", direction: "REQUEST", methods: ["BUY"], price: 8000, category: "BOOK", status: "OPEN", tags: ["자료구조"] },
  { title: "과잠 M 사이즈", methods: ["SELL", "EXCHANGE"], price: 30000, category: "CLOTHES", dept: "경영학과" },
  { title: "미술 도구 세트", methods: ["SELL"], price: 0, category: "ETC", campus: "UNJEONG" },
  { title: "노트북 거치대", methods: ["SELL"], price: 8000, category: "ELECTRONICS", status: "SOLD" },
  { title: "C언어 입문 교재", methods: ["SELL"], price: 8000, category: "BOOK", tags: ["C언어", "전공책"], book: ["NO_UNDERLINE", "NO_NOTES"] },
  { title: "보조배터리 빌려요", direction: "REQUEST", methods: ["RENT"], price: 500, category: "ELECTRONICS", status: "OPEN", rent: [1, 2] },
  { title: "기숙사 전기포트", methods: ["SELL"], price: 5000, category: "LIVING", dept: "경영학과" },
  { title: "어도비 정품 공유 계정 아님, 폰트 파일", methods: ["SELL"], price: 3000, category: "ONLINE", online: true },
  { title: "빔 프로젝터 대여", methods: ["RENT"], price: 3000, category: "ELECTRONICS", rent: [1, 3], status: "RENTING" },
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

const posts: PostCard[] = seeds.map((s, i) => {
  const direction = s.direction ?? "OFFER";
  const isRent = s.methods.includes("RENT") && direction === "OFFER";
  const status: PostStatus = s.status ?? (direction === "REQUEST" ? "OPEN" : isRent ? "AVAILABLE" : "ON_SALE");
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
    author: { id: 7 + (i % 4), nickname: `수정${120 + (i % 4)}`, departmentBadge: s.dept ?? "컴퓨터공학과" },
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
};
