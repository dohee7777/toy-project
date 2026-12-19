import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState, useSyncExternalStore } from "react";

import type { PostCard, PostDetail } from "@/api/posts";

// 최근 본 글 (MY-01 구매 탭). 서버 API 없이 기기에 저장 (SR-01 최근 검색어와 같은 방식)
// 글 상세(PO-01)를 열 때 카드 모양으로 저장. 최근 것부터 최대 30개, 내 글은 저장하지 않음
const KEY = "recentViews";
const MAX = 30;

let list: PostCard[] = [];
let loaded = false;
const listeners = new Set<() => void>();

function emit(next: PostCard[]) {
  list = next;
  listeners.forEach((l) => l());
  AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
}

async function ensureLoaded() {
  if (loaded) return;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const saved = raw ? JSON.parse(raw) : [];
    if (Array.isArray(saved)) {
      // 불러오는 사이 새로 본 글이 있으면 앞에 둠
      const ids = new Set(list.map((p) => p.id));
      list = [...list, ...saved.filter((p: PostCard) => p && typeof p.id === "number" && !ids.has(p.id))].slice(0, MAX);
      listeners.forEach((l) => l());
    }
  } catch {
    // 저장된 목록을 못 읽어도 새로 본 글부터 다시 쌓음
  }
}

function toCard(d: PostDetail): PostCard {
  return {
    id: d.id,
    direction: d.direction,
    methods: d.methods,
    title: d.title,
    thumbnailUrl: d.imageUrls[0] ?? null,
    price: d.price,
    isGiveaway: d.isGiveaway,
    isFreeRental: !!d.rent && d.price === 0,
    rentPeriod:
      d.rent?.minDuration != null && d.rent.maxDuration != null && d.rent.durationUnit
        ? { min: d.rent.minDuration, max: d.rent.maxDuration, unit: d.rent.durationUnit }
        : null,
    status: d.status,
    campus: d.campus,
    isOnline: d.isOnline,
    tags: d.tags,
    likeCount: d.likeCount,
    chatCount: d.chatCount,
    isLiked: d.isLiked,
    author: {
      id: d.author?.id ?? 0,
      nickname: d.author?.nickname ?? "",
      departmentBadge: d.author?.departmentBadge ?? "",
    },
    bumpedAt: d.bumpedAt,
    createdAt: d.createdAt,
  };
}

export async function addRecentView(detail: PostDetail) {
  if (detail.isMine) return;
  await ensureLoaded();
  emit([toCard(detail), ...list.filter((p) => p.id !== detail.id)].slice(0, MAX));
}

export async function clearRecentViews() {
  await ensureLoaded();
  emit([]);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useRecentViews() {
  const items = useSyncExternalStore(subscribe, () => list);
  const [ready, setReady] = useState(loaded);
  useEffect(() => {
    ensureLoaded().then(() => setReady(true));
  }, []);
  return { items, ready };
}

export const useRecentViewCount = () => useRecentViews().items.length;
