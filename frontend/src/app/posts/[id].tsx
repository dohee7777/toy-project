import { useLocalSearchParams } from "expo-router";

import { PostDetailScreen } from "@/features/posts/detail/PostDetailScreen";

// PO-01 글 상세. 홈·검색 카드, 대여 중 배너의 [대여 글 보기]에서 들어옴
export default function PostDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // 같은 화면에서 다른 글로 이동해도 새로 불러오도록 key 지정
  return <PostDetailScreen key={id} id={Number(id)} />;
}
