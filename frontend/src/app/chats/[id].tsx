import { useLocalSearchParams } from "expo-router";

import { ChatRoomScreen } from "@/features/chat/ChatRoomScreen";

// CH-02 채팅방. 채팅 목록, 글 상세의 [채팅하기]·[나눔 신청하기]에서 들어옴
export default function ChatRoomRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ChatRoomScreen key={id} id={Number(id)} />;
}
