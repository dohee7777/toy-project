import { useCallback, useEffect, useRef, useState } from "react";

import type { Page } from "@/api/posts";

// 커서 목록 공통 (마이 화면들). key 가 바뀌면 처음부터 다시 불러옴
// fetchPage(cursor) 는 key 에 맞는 요청을 보내야 함. extra 는 첫 페이지 응답 전체(총 개수 등)
type State<T, P> = { key: string; items: T[]; nextCursor: string | null; error: boolean; first: P | null };

export function usePagedList<T, P extends Page<T> = Page<T>>(key: string, fetchPage: (cursor: string | null) => Promise<P>) {
  const [state, setState] = useState<State<T, P> | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const requestId = useRef(0);
  // 최신 fetchPage 를 쓰되, key 가 같으면 다시 불러오지 않도록 ref 에 둠
  const fetchRef = useRef(fetchPage);
  useEffect(() => {
    fetchRef.current = fetchPage;
  });

  const fetchFirst = useCallback(async () => {
    const id = ++requestId.current;
    let next: State<T, P>;
    try {
      const page = await fetchRef.current(null);
      next = { key, items: page.items, nextCursor: page.nextCursor, error: false, first: page };
    } catch {
      next = { key, items: [], nextCursor: null, error: true, first: null };
    }
    if (id === requestId.current) {
      // 새로 고침이 실패하면 보던 목록은 그대로 둠
      setState((prev) => (next.error && prev?.key === key && !prev.error ? prev : next));
    }
  }, [key]);

  useEffect(() => {
    fetchFirst();
  }, [fetchFirst, attempt]);

  const current = state?.key === key ? state : null;
  const status: "loading" | "error" | "ready" = !current ? "loading" : current.error ? "error" : "ready";

  const loadMore = useCallback(async () => {
    if (!current?.nextCursor || loadingMore || current.error) return;
    const id = requestId.current;
    setLoadingMore(true);
    try {
      const page = await fetchRef.current(current.nextCursor);
      if (id !== requestId.current) return;
      setState((prev) =>
        prev && prev.key === key ? { ...prev, items: [...prev.items, ...page.items], nextCursor: page.nextCursor } : prev,
      );
    } catch {
      // 다음 페이지 실패는 조용히 넘기고, 다시 스크롤하면 재시도
    } finally {
      setLoadingMore(false);
    }
  }, [current, key, loadingMore]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await fetchFirst();
    setRefreshing(false);
  }, [fetchFirst]);

  const retry = useCallback(() => {
    setState(null);
    setAttempt((a) => a + 1);
  }, []);

  // 목록 안의 한 항목만 바꿀 때 (반납 확인 등)
  const update = useCallback((fn: (items: T[]) => T[]) => {
    setState((prev) => (prev ? { ...prev, items: fn(prev.items) } : prev));
  }, []);

  return {
    items: current?.items ?? [],
    first: current?.first ?? null,
    status,
    hasMore: !!current?.nextCursor,
    loadingMore,
    refreshing,
    loadMore,
    refresh,
    reload: fetchFirst,
    retry,
    update,
  } as const;
}
