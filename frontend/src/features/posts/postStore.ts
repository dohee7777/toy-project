import { useCallback, useRef, useSyncExternalStore } from "react";

import type { PostCard } from "@/api/posts";
import { postsApi } from "@/api/posts";
import { useToast } from "@/components/ui";

// 상세 화면에서 바꾼 값(찜·상태·끌올·삭제·글 수정)을 목록 카드에도 바로 반영하기 위한 메모리 저장소
// 목록을 다시 불러오지 않아도 홈·검색 카드가 같은 값을 보여 줌 (앱을 끄면 사라짐)
export type PostPatch = Partial<
  Pick<
    PostCard,
    | "isLiked"
    | "likeCount"
    | "status"
    | "bumpedAt"
    | "title"
    | "price"
    | "isGiveaway"
    | "thumbnailUrl"
    | "tags"
    | "campus"
    | "isOnline"
  >
> & {
  deleted?: boolean;
};

let patches: ReadonlyMap<number, PostPatch> = new Map();
const listeners = new Set<() => void>();

export function patchPost(id: number, patch: PostPatch) {
  const next = new Map(patches);
  next.set(id, { ...next.get(id), ...patch });
  patches = next;
  listeners.forEach((l) => l());
}

// 글 수정(WR-03) 후 상세 화면으로 돌아오면 다시 불러오도록 표시
const edited = new Set<number>();
export const notifyPostEdited = (id: number) => edited.add(id);
export const consumePostEdited = (id: number) => edited.delete(id);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePostPatches() {
  return useSyncExternalStore(subscribe, () => patches);
}

// 삭제한 글은 빼고, 바뀐 값은 덮어씀
export function applyPatches(items: PostCard[], map: ReadonlyMap<number, PostPatch>) {
  if (map.size === 0) return items;
  return items.flatMap((p) => {
    const patch = map.get(p.id);
    if (!patch) return [p];
    if (patch.deleted) return [];
    const { deleted: _deleted, ...rest } = patch;
    return [{ ...p, ...rest }];
  });
}

// 찜 켜기·끄기 (POST·DELETE /posts/{id}/likes). 먼저 화면을 바꾸고, 실패하면 되돌림
export function useLike(id: number, initial: { isLiked: boolean; likeCount: number }) {
  const map = usePostPatches();
  const toast = useToast();
  const pending = useRef(false);
  const patch = map.get(id);
  const isLiked = patch?.isLiked ?? initial.isLiked;
  const likeCount = patch?.likeCount ?? initial.likeCount;

  const toggle = useCallback(async () => {
    if (pending.current) return;
    pending.current = true;
    const next = !isLiked;
    patchPost(id, { isLiked: next, likeCount: Math.max(0, likeCount + (next ? 1 : -1)) });
    try {
      const res = next ? await postsApi.like(id) : await postsApi.unlike(id);
      patchPost(id, res);
    } catch {
      patchPost(id, { isLiked, likeCount });
      toast.show("찜을 바꾸지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      pending.current = false;
    }
  }, [id, isLiked, likeCount, toast]);

  return { isLiked, likeCount, toggle };
}
