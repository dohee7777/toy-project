import { Pressable, StyleSheet, Text } from "react-native";

import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { Radio } from "./Radio";

// Figma "Radio row" (1:570). 하나만 고르는 목록(신고 사유 등). 위아래 14·간격 10, 글자 Body1/16
type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
};

export function RadioRow({ label, selected, onPress, disabled }: Props) {
  const c = useColors();

  return (
    <Pressable
      role="radio"
      aria-checked={selected}
      aria-disabled={disabled}
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={styles.row}
    >
      <Radio selected={selected} disabled={disabled} />
      <Text
        numberOfLines={1}
        style={[typography.body116Regular, styles.label, { color: c.text.primary }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.s10, paddingVertical: space.s14 },
  label: { flex: 1, minWidth: 0 },
});
