import type { Campus } from "@/api/auth";
import type { CategoryCode, Method, PostCard, PostDetail, PostStatus } from "@/api/posts";

// 글 카드 표시 규칙 (Figma 「개발 메모 · 홈·찾기」 가격 표시)
// 판매가 0원 → "나눔", 대여료 0원 → "무료 대여", 구해요 → "희망 n원", 대여료는 하루 기준 "하루 n원"

export const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

type PriceInput = Pick<PostCard, "direction" | "methods" | "price" | "isGiveaway" | "isFreeRental">;

export function priceLabel(p: PriceInput) {
  if (p.direction === "REQUEST") return p.price ? `희망 ${won(p.price)}` : "가격 협의";
  if (p.isGiveaway) return "나눔";
  if (p.isFreeRental) return "무료 대여";
  if (p.price == null) return "교환";
  return p.methods.includes("RENT") ? `하루 ${won(p.price)}` : won(p.price);
}

export const CAMPUS_NAME: Record<Campus, string> = { SUJEONG: "돈암수정", UNJEONG: "운정그린" };

export const campusLabel = (p: PostCard) => (p.isOnline ? "온라인" : CAMPUS_NAME[p.campus]);

export const STATUS_LABEL: Record<PostStatus, string> = {
  ON_SALE: "판매 중",
  AVAILABLE: "대여 가능",
  OPEN: "구하는 중",
  RESERVED: "예약 중",
  RENTING: "대여 중",
  SOLD: "판매 완료",
  DONE: "완료",
  CLOSED: "마감",
};

// 상태 배지 색: 거래 가능 = 보라, 예약·대여 중 = 진한 남색, 끝난 글 = 회색
export function statusTone(status: PostStatus): "active" | "busy" | "done" {
  if (status === "RESERVED" || status === "RENTING") return "busy";
  if (status === "SOLD" || status === "DONE" || status === "CLOSED") return "done";
  return "active";
}

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

export function timeAgo(iso: string, now = Date.now()) {
  const diff = Math.max(0, now - Date.parse(iso));
  if (diff < MIN) return "방금 전";
  if (diff < HOUR) return `${Math.floor(diff / MIN)}분 전`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)}시간 전`;
  const days = Math.floor(diff / DAY);
  if (days === 1) return "어제";
  if (days < 7) return `${days}일 전`;
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

// 끌올한 글은 "끌올 n분 전"
export const postedAgo = (p: Pick<PostCard, "bumpedAt" | "createdAt">) => (p.bumpedAt ? `끌올 ${timeAgo(p.bumpedAt)}` : timeAgo(p.createdAt));

export function rentPeriodLabel(p: PostCard) {
  if (!p.rentPeriod) return null;
  const { min, max, unit } = p.rentPeriod;
  const u = unit === "HOUR" ? "시간" : "일";
  return min === max ? `대여 ${min}${u}` : `대여 ${min}~${max}${u}`;
}

// ---- 글 상세 (PO-01) ----

export const METHOD_LABEL: Record<Method, string> = { SELL: "판매", RENT: "대여", EXCHANGE: "교환", BUY: "구매" };

export const CATEGORY_NAME: Record<CategoryCode, string> = {
  BOOK: "교재·도서",
  CLOTHES: "과잠·의류",
  ELECTRONICS: "전자기기",
  LIVING: "생활·자취",
  ONLINE: "온라인 상품",
  ETC: "기타",
};

// "2026-12-10" → "12월 10일"
export function monthDay(date: string) {
  const [, m, d] = date.slice(0, 10).split("-").map(Number);
  return `${m}월 ${d}일`;
}

const isFreeRentalDetail = (d: PostDetail) => d.direction === "OFFER" && !!d.rent && d.rent.price === 0;

// 하단 가격: 판매가 / 나눔(판매가 0원) / 하루 n원·무료 대여 / 희망 n원. 아래 줄은 원가·판매가 0원
export function detailPrice(d: PostDetail) {
  const main = priceLabel({ ...d, isFreeRental: isFreeRentalDetail(d) });
  if (d.isGiveaway) return { main, sub: "판매가 0원" };
  if (d.direction === "OFFER" && d.originalPrice && !d.rent) return { main, sub: `원가 ${won(d.originalPrice)}` };
  return { main, sub: null };
}

// 기간을 안 적은 구해요 글은 min·max·unit 이 null → 표시하지 않음
export function rentDurationLabel(d: PostDetail) {
  if (!d.rent) return null;
  const { minDuration: min, maxDuration: max, durationUnit } = d.rent;
  if (min == null || max == null || durationUnit == null) return null;
  const u = durationUnit === "HOUR" ? "시간" : "일";
  return min === max ? `${min}${u}` : `${min}${u} ~ ${max}${u}`;
}

// 구해요 글의 희망 대여료 (상세 rent.desiredPrice). 없으면 null
export function desiredRentLabel(d: PostDetail) {
  if (d.direction !== "REQUEST" || d.rent?.desiredPrice == null) return null;
  return d.rent.desiredPrice === 0 ? "무료 대여" : `하루 ${won(d.rent.desiredPrice)}`;
}

// 작성자가 고를 수 있는 상태 (명세 「상태 변경 규칙」, 대여 중·반납은 거래 완료·반납 확인으로만 바뀜)
export function statusOptions(d: PostDetail): PostStatus[] {
  if (d.direction === "REQUEST") return ["OPEN", "RESERVED", "DONE"];
  if (d.rent) return ["AVAILABLE", "RESERVED"];
  return ["ON_SALE", "RESERVED", "SOLD"];
}

export const isFinished = (s: PostStatus) => s === "SOLD" || s === "DONE" || s === "CLOSED";

// ⭐ 처분 기한까지 남은 날 (오늘 0, 내일 1). 기한이 없거나 지났으면 null
export function deadlineDays(deadline: string | null | undefined, now = new Date()) {
  if (!deadline) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const [y, m, d] = deadline.split("-").map(Number);
  const days = Math.round((new Date(y, m - 1, d).getTime() - today) / (24 * 60 * 60 * 1000));
  return days < 0 ? null : days;
}

// "D-3", 당일은 "D-Day"
export function deadlineLabel(deadline: string | null | undefined) {
  const n = deadlineDays(deadline);
  if (n == null) return null;
  return n === 0 ? "D-Day" : `D-${n}`;
}
