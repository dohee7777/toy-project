import { Pressable, StyleSheet, View } from "react-native";

import { radius } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// Figma "Toggle" (1:298). 48×28, 사방 여백 2, 손잡이 24(그림자). 누르면 바로 바뀜
// 꺼짐 트랙 bg.placeholder, 켜짐 트랙 action.primary, 비활성은 전체 40% 투명
type Props = {
  value: boolean;
  onValueChange?: (next: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
};

export function Toggle({ value, onValueChange, disabled = false, accessibilityLabel }: Props) {
  const c = useColors();

  return (
    <Pressable
      role="switch"
      aria-checked={value}
      aria-disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      hitSlop={8}
      onPress={() => onValueChange?.(!value)}
      style={[
        styles.track,
        { backgroundColor: value ? c.action.primary : c.bg.placeholder },
        value ? styles.on : styles.off,
        disabled && styles.disabled,
      ]}
    >
      <View style={[styles.knob, { backgroundColor: c.text.onBrand }]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: 48,
    height: 28,
    padding: 2,
    borderRadius: radius.full,
    flexDirection: "row",
  },
  on: { justifyContent: "flex-end" },
  off: { justifyContent: "flex-start" },
  disabled: { opacity: 0.4 },
  knob: {
    width: 24,
    height: 24,
    borderRadius: 12,
    shadowColor: "#000000",
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 1.5,
    elevation: 2,
  },
});
