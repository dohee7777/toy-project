import { Pressable, StyleSheet, Text, View } from "react-native";

import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// Figma "Tab" (1:441). 화면 안 탭 줄(하단 탭 바와 다름). 탭을 가로로 같은 폭으로 나눔
// 선택: 아래 2px border.brand + Body2/14 Bold text.brand / 나머지: 아래 1px border.divider + Body2/14 Regular text.tertiary
// 이름이 expo-router의 Tabs와 겹치지 않도록 TabRow로 지음
type Props<T extends string> = {
  tabs: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

export function TabRow<T extends string>({ tabs, value, onChange }: Props<T>) {
  const c = useColors();

  return (
    <View role="tablist" style={styles.row}>
      {tabs.map((tab) => {
        const selected = tab.value === value;
        return (
          <Pressable
            key={tab.value}
            role="tab"
            aria-selected={selected}
            accessibilityLabel={tab.label}
            onPress={() => onChange(tab.value)}
            style={[
              styles.tab,
              selected
                ? { borderBottomWidth: 2, borderBottomColor: c.border.brand }
                : { borderBottomWidth: 1, borderBottomColor: c.border.divider },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                selected ? typography.body214Bold : typography.body214Regular,
                { color: selected ? c.text.brand : c.text.tertiary },
              ]}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    paddingVertical: space.s12,
  },
});
