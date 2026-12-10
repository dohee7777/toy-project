import { useSyncExternalStore } from "react";

import type { Campus } from "@/api/auth";
import type { BookCondition, CategoryCode, Direction, Method, PostQuery, PostSort } from "@/api/posts";

// 홈·검색이 같이 쓰는 조건
// - campus: 홈 상단 [캠퍼스 ▾]에서 고름. 홈과 검색 결과에 같이 적용 (null = 전체)
// - filters: HM-02 필터 바텀시트 값. 검색 탭과 검색 결과가 같이 씀
// - sort: HM-03 정렬 바텀시트 값

// 필터의 거래 방식 칩은 판매·대여·교환. 구해요 탭에서는 판매 → 구매(BUY)로 바꿔 보내고 교환은 뺌
export type MethodChip = "SELL" | "RENT" | "EXCHANGE";

export type Filters = {
  categories: CategoryCode[];
  bookCondition: BookCondition[];
  department: string | null;
  minPrice: string;
  maxPrice: string;
  methods: MethodChip[];
  giveawayOnly: boolean;
  hideDone: boolean;
  hideReserved: boolean;
};

export const DEFAULT_FILTERS: Filters = {
  categories: [],
  bookCondition: [],
  department: null,
  minPrice: "",
  maxPrice: "",
  methods: [],
  giveawayOnly: false,
  hideDone: true,
  hideReserved: false,
};

type State = { campus: Campus | null; filters: Filters; sort: PostSort };

let state: State = { campus: null, filters: DEFAULT_FILTERS, sort: "latest" };
const listeners = new Set<() => void>();

function update(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export const searchStore = {
  get: () => state,
  setCampus: (campus: Campus | null) => update({ campus }),
  setFilters: (filters: Filters) => update({ filters }),
  setSort: (sort: PostSort) => update({ sort }),
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export function useSearchState() {
  return useSyncExternalStore(searchStore.subscribe, searchStore.get, searchStore.get);
}

// 기본값과 다른 필터 개수 (필터 버튼 점 표시용)
export function isFiltered(f: Filters) {
  return JSON.stringify(f) !== JSON.stringify(DEFAULT_FILTERS);
}

const toNumber = (s: string) => (s.trim() === "" ? undefined : Number(s.replace(/[^\d]/g, "")));

export function toPostQuery(
  f: Filters,
  extra: { direction: Direction; campus: Campus | null; sort: PostSort; q?: string },
): PostQuery {
  const methods: Method[] =
    extra.direction === "REQUEST"
      ? f.methods.filter((m) => m !== "EXCHANGE").map((m) => (m === "SELL" ? "BUY" : m))
      : f.methods;
  return {
    direction: extra.direction,
    campus: extra.campus ?? undefined,
    q: extra.q?.trim() || undefined,
    sort: extra.sort,
    methods,
    categories: f.categories,
    bookCondition: f.categories.includes("BOOK") ? f.bookCondition : [],
    department: f.department ?? undefined,
    minPrice: toNumber(f.minPrice),
    maxPrice: toNumber(f.maxPrice),
    giveawayOnly: f.giveawayOnly,
    hideDone: f.hideDone,
    hideReserved: f.hideReserved,
  };
}
