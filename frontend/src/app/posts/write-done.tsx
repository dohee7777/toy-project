import { useLocalSearchParams } from "expo-router";

import { WriteDoneScreen } from "@/features/write/WriteDoneScreen";

// WR-02 등록 완료 (글쓰기에서 등록하면 이 화면으로 바뀜)
export default function WriteDoneRoute() {
  const { postId, linkedPostId, direction } = useLocalSearchParams<{
    postId: string;
    linkedPostId?: string;
    direction?: string;
  }>();
  return (
    <WriteDoneScreen
      postId={Number(postId)}
      linkedPostId={linkedPostId ? Number(linkedPostId) : null}
      direction={direction === "REQUEST" ? "REQUEST" : "OFFER"}
    />
  );
}
