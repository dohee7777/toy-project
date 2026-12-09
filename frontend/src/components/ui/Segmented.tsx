import { Pressable, StyleSheet, Text, View } from "react-native";

import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// Figma "Segmented" (1:430). 내놓아요/구해요 같은 2개 이상 중 하나 고르기
// 바탕 bg.subtle·안쪽 4·모서리 full, 칸은 같은 폭으로 나눔(위아래 8)
// 선택: 흰 바탕 + Body2/14 Bold text.primary / 나머지: Body2/14 Regular text.tertiary
type Props<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

export function Segmented<T extends string>({ options, value, onChange }: Props<T>) {
  const c = useColors();

  return (
    <View role="tablist" style={[styles.track, { backgroundColor: c.bg.subtle }]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            role="tab"
            aria-selected={selected}
            accessibilityLabel={option.label}
            onPress={() => onChange(option.value)}
            style={[styles.item, selected && { backgroundColor: c.bg.default }]}
          >
            <Text
              numberOfLines={1}
              style={[
                selected ? typography.body214Bold : typography.body214Regular,
                { color: selected ? c.text.primary : c.text.tertiary },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: "row", padding: space.s4, borderRadius: radius.full },
  item: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: space.s8,
    borderRadius: radius.full,
  },
});
