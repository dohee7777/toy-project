import type { BottomTabBarProps } from "expo-router/js-tabs";
import { Pressable, StyleSheet, Text, useColorScheme, View } from "react-native";
import type { SvgProps } from "react-native-svg";

import ChatIcon from "@/assets/icons/chat.svg";
import HomeIcon from "@/assets/icons/home.svg";
import PlusIcon from "@/assets/icons/plus.svg";
import SearchIcon from "@/assets/icons/search.svg";
import UserIcon from "@/assets/icons/user.svg";
import { colors, radius, shadow, space, typography } from "@/theme/theme";

// Figma 컴포넌트 "Tab bar" (Active=Home 등) 기준
// 바깥 여백 상 8 · 좌우 16 · 하 20(홈 인디케이터가 더 크면 그만큼)
// 알약(Pill): 배경 bg.default, 테두리 border.default 1px, 안쪽 6, 둥글기 full, shadow.floating
// 탭: 세로 정렬, 아이콘 24 + 간격 2 + 라벨(Body3/12 Medium), 위아래 6, 선택 시 배경 bg.subtle
const ICONS: Record<string, React.FC<SvgProps>> = {
  index: HomeIcon,
  search: SearchIcon,
  write: PlusIcon,
  chat: ChatIcon,
  my: UserIcon,
};

export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const c = useColorScheme() === "dark" ? colors.dark : colors.light;

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: c.bg.default, paddingBottom: Math.max(insets.bottom, space.s20) },
      ]}
    >
      <View
        role="tablist"
        style={[styles.pill, { backgroundColor: c.bg.default, borderColor: c.border.default }]}
      >
        {state.routes.map((route, index) => {
          const focused = index === state.index;
          const { options } = descriptors[route.key];
          const label = typeof options.title === "string" ? options.title : route.name;
          const Icon = ICONS[route.name];

          const onPress = () => {
            const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };

          return (
            <Pressable
              key={route.key}
              role="tab"
              aria-selected={focused}
              accessibilityLabel={label}
              onPress={onPress}
              onLongPress={() => emitter.emit({ type: "tabLongPress", target: route.key })}
              style={[styles.item, focused && { backgroundColor: c.bg.subtle }]}
            >
              {Icon && (
                <Icon width={24} height={24} color={focused ? c.icon.brand : c.icon.muted} />
              )}
              <Text
                style={[typography.body312Medium, { color: focused ? c.text.brand : c.text.tertiary }]}
                numberOfLines={1}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: space.s8,
    paddingHorizontal: space.s16,
  },
  pill: {
    flexDirection: "row",
    padding: space.s6,
    borderWidth: 1,
    borderRadius: radius.full,
    ...shadow.floating,
  },
  item: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: space.s2,
    paddingVertical: space.s6,
    borderRadius: radius.full,
  },
});
