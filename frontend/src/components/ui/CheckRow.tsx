import { Pressable, StyleSheet, Text } from "react-native";

import RightIcon from "@/assets/icons/right.svg";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { Checkbox } from "./Checkbox";

// Figma "Check row" (1:566). 약관 동의 등. 위아래 14·간격 10
// 체크박스 + 글자(Body2/14) + 화살표(약관 보기, onChevronPress가 있을 때)
type Props = {
  label: string;
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
  onChevronPress?: () => void;
  disabled?: boolean;
};

export function CheckRow({ label, checked, onCheckedChange, onChevronPress, disabled }: Props) {
  const c = useColors();

  return (
    <Pressable
      role="checkbox"
      aria-checked={checked}
      aria-disabled={disabled}
      accessibilityLabel={label}
      disabled={disabled}
      onPress={() => onCheckedChange(!checked)}
      style={styles.row}
    >
      <Checkbox checked={checked} disabled={disabled} />
      <Text
        numberOfLines={1}
        style={[typography.body214Regular, styles.label, { color: c.text.primary }]}
      >
        {label}
      </Text>
      {onChevronPress ? (
        <Pressable
          role="button"
          accessibilityLabel={`${label} 보기`}
          hitSlop={12}
          onPress={onChevronPress}
        >
          <RightIcon width={20} height={20} color={c.icon.muted} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.s10, paddingVertical: space.s14 },
  label: { flex: 1, minWidth: 0 },
});
