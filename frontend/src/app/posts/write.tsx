import { useLocalSearchParams } from "expo-router";

import { WriteScreen } from "@/features/write/WriteScreen";

// WR-01 글쓰기 · WR-03 글 수정
// - /posts/write                          새 글 (탭 바 [글쓰기])
// - /posts/write?direction=REQUEST&tags=… 구해요 글 (검색 결과 없음 → 검색어를 태그로)
// - /posts/write?editId=12                글 수정 (글 상세 더보기 → 글 수정)
export default function WriteRoute() {
  const { editId, direction, tags } = useLocalSearchParams<{ editId?: string; direction?: string; tags?: string }>();
  const id = editId ? Number(editId) : undefined;
  return (
    <WriteScreen
      key={editId ?? "new"}
      editId={id && Number.isFinite(id) ? id : undefined}
      direction={direction === "REQUEST" ? "REQUEST" : "OFFER"}
      tags={tags ? tags.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 10) : []}
    />
  );
}
