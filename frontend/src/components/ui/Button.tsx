import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from "react-native";

import { radius, space, typography } from "@/theme/theme";
import { useColors, type Colors } from "@/theme/useColors";

// Figma "Button" (1:223)
// 크기 L=높이 52·좌우 20·Button/16, S=높이 32·좌우 12·Button/14. 모서리 full
// 화면에서는 가로로 늘려 쓰는 경우가 많아 fullWidth 제공
export type ButtonVariant = "primary" | "secondary" | "danger" | "text";
export type ButtonSize = "L" | "S";

type Props = {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  // 꺼진 모양이지만 누를 수는 있음 (글쓰기 [등록하기]: 빈 칸이 있으면 눌렀을 때 빈 칸을 알려 줌)
  looksDisabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
};

function bgColor(c: Colors, variant: ButtonVariant, pressed: boolean, disabled: boolean) {
  if (variant === "text") return pressed && !disabled ? c.bg.subtle : "transparent";
  if (disabled) return c.action.disabled;
  switch (variant) {
    case "primary":
      return pressed ? c.action.primaryPressed : c.action.primary;
    case "secondary":
      return pressed ? c.action.secondaryPressed : c.action.secondary;
    case "danger":
      return pressed ? c.action.dangerPressed : c.action.danger;
  }
}

function textColor(c: Colors, variant: ButtonVariant, disabled: boolean) {
  if (disabled) return c.text.disabled;
  switch (variant) {
    case "primary":
      return c.text.onBrand;
    case "secondary":
      return c.text.onSecondary;
    case "danger":
      return c.text.onDanger;
    case "text":
      return c.text.brand;
  }
}

export function Button({
  label,
  onPress,
  variant = "primary",
  size = "L",
  disabled = false,
  looksDisabled = false,
  fullWidth = false,
  style,
}: Props) {
  const c = useColors();
  const dim = disabled || looksDisabled;

  return (
    <Pressable
      role="button"
      accessibilityLabel={label}
      aria-disabled={dim}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        size === "L" ? styles.large : styles.small,
        fullWidth && styles.fullWidth,
        { backgroundColor: bgColor(c, variant, pressed, dim) },
        style,
      ]}
    >
      <Text
        numberOfLines={1}
        style={[
          size === "L" ? typography.button16Medium : typography.button14Medium,
          { color: textColor(c, variant, dim) },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.full,
  },
  large: { height: 52, paddingHorizontal: space.s20 },
  small: { height: 32, paddingHorizontal: space.s12 },
  fullWidth: { alignSelf: "stretch" },
});
