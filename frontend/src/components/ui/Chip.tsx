import { Pressable, StyleSheet, Text } from "react-native";

import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// Figma "Chip" (1:272). 필터·거래 방식 선택
// 좌우 12·위아래 6, 모서리 full
// 선택 안 됨: 흰 배경 + 테두리 / 선택됨: 연파랑 배경 + 파랑 글씨(Medium)
// 선택 상태가 바뀌어도 크기가 그대로이도록 테두리 1은 항상 두고 색만 바꿈
// 줄 안 세로 정렬은 감싸는 쪽(alignItems)에서 정함
type Props = {
  label: string;
  selected?: boolean;
  disabled?: boolean;
  onPress?: () => void;
};

export function Chip({ label, selected = false, disabled = false, onPress }: Props) {
  const c = useColors();

  return (
    <Pressable
      role="checkbox"
      aria-checked={selected}
      aria-disabled={disabled}
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => {
        let backgroundColor: string = c.bg.default;
        let borderColor: string = c.border.default;
        if (selected) {
          backgroundColor = pressed ? c.action.secondaryPressed : c.bg.brandSubtle;
          borderColor = "transparent";
        } else if (disabled) {
          backgroundColor = c.bg.subtle;
          borderColor = "transparent";
        } else if (pressed) {
          backgroundColor = c.bg.subtle;
        }
        return [styles.chip, { backgroundColor, borderColor }];
      }}
    >
      <Text
        numberOfLines={1}
        style={[
          selected ? typography.body214Medium : typography.body214Regular,
          {
            color: selected ? c.text.onSecondary : disabled ? c.text.disabled : c.text.primary,
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: space.s12 - 1,
    paddingVertical: space.s6 - 1,
    borderWidth: 1,
    borderRadius: radius.full,
  },
});
