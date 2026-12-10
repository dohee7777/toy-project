import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { postsApi, type PostCard, type PostQuery } from "@/api/posts";

import { applyPatches, usePostPatches } from "./postStore";

// GET /posts 커서 목록. query가 바뀌면 처음부터 다시 불러옴
// status: loading(첫 페이지) / ready / error
type Result = { key: string; items: PostCard[]; nextCursor: string | null; error: boolean };

export function usePostList(query: PostQuery) {
  const key = JSON.stringify(query);
  // 지금 key 로 받은 결과. key 가 다르면 아직 불러오는 중
  const [result, setResult] = useState<Result | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // 마지막 요청만 반영 (조건을 빨리 바꿔도 앞 요청 결과가 덮어쓰지 않도록)
  const requestId = useRef(0);

  const fetchFirst = useCallback(() => {
    const id = ++requestId.current;
    return postsApi
      .getPosts(JSON.parse(key) as PostQuery)
      .then((page) => ({ key, items: page.items, nextCursor: page.nextCursor, error: false }))
      .catch(() => ({ key, items: [] as PostCard[], nextCursor: null, error: true }))
      .then((next) => {
        if (id === requestId.current) setResult(next);
      });
  }, [key]);

  useEffect(() => {
    fetchFirst();
  }, [fetchFirst, attempt]);

  const current = result?.key === key ? result : null;
  // 상세에서 바꾼 찜·상태·삭제를 반영
  const patches = usePostPatches();
  const items = useMemo(() => applyPatches(current?.items ?? [], patches), [current, patches]);
  const status = !current ? "loading" : current.error ? "error" : "ready";

  const loadMore = useCallback(async () => {
    if (!current?.nextCursor || loadingMore || current.error) return;
    const id = requestId.current;
    setLoadingMore(true);
    try {
      const page = await postsApi.getPosts({ ...(JSON.parse(key) as PostQuery), cursor: current.nextCursor });
      if (id !== requestId.current) return;
      setResult((prev) =>
        prev && prev.key === key
          ? { ...prev, items: [...prev.items, ...page.items], nextCursor: page.nextCursor }
          : prev,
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
    setResult(null);
    setAttempt((a) => a + 1);
  }, []);

  return {
    items,
    status,
    hasMore: !!current?.nextCursor,
    loadingMore,
    refreshing,
    loadMore,
    refresh,
    retry,
  } as const;
}
