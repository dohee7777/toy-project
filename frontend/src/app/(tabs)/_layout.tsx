import { Tabs } from "expo-router/js-tabs";
import { type ColorValue, useColorScheme } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { SvgProps } from "react-native-svg";

import ChatIcon from "@/assets/icons/chat.svg";
import EditIcon from "@/assets/icons/edit.svg";
import HomeIcon from "@/assets/icons/home.svg";
import SearchIcon from "@/assets/icons/search.svg";
import UserIcon from "@/assets/icons/user.svg";
import { colors, typography } from "@/theme/theme";

function tabIcon(Icon: React.FC<SvgProps>) {
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Icon width={size} height={size} color={color} />;
  }
  return TabIcon;
}

export default function TabLayout() {
  const c = useColorScheme() === "dark" ? colors.dark : colors.light;
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.icon.brand,
        tabBarInactiveTintColor: c.icon.muted,
        tabBarLabelStyle: typography.body312Medium,
        tabBarStyle: {
          backgroundColor: c.bg.default,
          borderTopColor: c.border.divider,
          // 기본 높이(49)로는 Noto Sans KR 라벨(lineHeight 16)이 잘려서 높여 둠
          height: 60 + insets.bottom,
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "홈", tabBarIcon: tabIcon(HomeIcon) }} />
      <Tabs.Screen name="chat" options={{ title: "채팅", tabBarIcon: tabIcon(ChatIcon) }} />
      <Tabs.Screen name="write" options={{ title: "글쓰기", tabBarIcon: tabIcon(EditIcon) }} />
      <Tabs.Screen name="search" options={{ title: "검색", tabBarIcon: tabIcon(SearchIcon) }} />
      <Tabs.Screen name="my" options={{ title: "마이", tabBarIcon: tabIcon(UserIcon) }} />
    </Tabs>
  );
}
