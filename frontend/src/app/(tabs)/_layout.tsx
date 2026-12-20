import { router } from "expo-router";
import { useEffect } from "react";
import { Tabs } from "expo-router/js-tabs";

import { chatSocket } from "@/api/chatSocket";
import { useAuth } from "@/auth/AuthProvider";
import { TabBar } from "@/components/TabBar";
import { useToast } from "@/components/ui";
import { usePushNotifications } from "@/features/notifications/push";

// 탭 순서는 Figma "Tab bar" 컴포넌트 기준: 홈 · 검색 · 글쓰기 · 채팅 · 마이
// [글쓰기]는 탭으로 바뀌지 않고 글쓰기 화면(/posts/write)을 위에 띄움 (닫으면 보던 탭으로 돌아감)
// 미인증(재인증 기간이 지난) 계정은 글쓰기 대신 안내 토스트
// 로그인해 있는 동안 실시간 연결을 열어 둠 (채팅 화면 밖에서도 새 알림·메시지를 받게), 푸시 알림도 여기서 등록
export default function TabLayout() {
  const { user } = useAuth();
  const toast = useToast();
  const limited = user?.verifyStatus === "UNVERIFIED";

  const signedIn = user != null;
  useEffect(() => (signedIn ? chatSocket.subscribe(() => {}) : undefined), [signedIn]);
  // ⭐ 푸시 토큰 등록 + 푸시 누르면 이동 (BE #52)
  usePushNotifications(signedIn);

  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: "홈" }} />
      <Tabs.Screen name="search" options={{ title: "검색" }} />
      <Tabs.Screen
        name="write"
        options={{ title: "글쓰기" }}
        listeners={{
          tabPress: (e) => {
            e.preventDefault();
            if (limited) toast.show("재인증을 마치면 글을 쓸 수 있어요", { bottomOffset: 112 });
            else router.push("/posts/write");
          },
        }}
      />
      <Tabs.Screen name="chat" options={{ title: "채팅" }} />
      <Tabs.Screen name="my" options={{ title: "마이" }} />
    </Tabs>
  );
}
