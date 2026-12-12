import { router } from "expo-router";
import { Tabs } from "expo-router/js-tabs";

import { TabBar } from "@/components/TabBar";

// 탭 순서는 Figma "Tab bar" 컴포넌트 기준: 홈 · 검색 · 글쓰기 · 채팅 · 마이
// [글쓰기]는 탭으로 바뀌지 않고 글쓰기 화면(/posts/write)을 위에 띄움 (닫으면 보던 탭으로 돌아감)
export default function TabLayout() {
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
            router.push("/posts/write");
          },
        }}
      />
      <Tabs.Screen name="chat" options={{ title: "채팅" }} />
      <Tabs.Screen name="my" options={{ title: "마이" }} />
    </Tabs>
  );
}
