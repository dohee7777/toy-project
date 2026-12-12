import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// 눌러서 바텀시트를 여는 칸 (카테고리·대여 기간·거래 장소·날짜)
// 모양은 공통 Input 알약(높이 52·좌우 14·테두리 1, 오류는 코랄)과 같고, 값이 없으면 안내 글(text.disabled)
type Props = {
  placeholder: string;
  value?: string | null;
  icon: ReactNode;
  onPress: () => void;
  error?: string | boolean;
  disabled?: boolean;
  flex?: boolean;
};

export function SelectField({ placeholder, value, icon, onPress, error, disabled, flex }: Props) {
  const c = useColors();
  const hasError = Boolean(error);
  return (
    <View style={[styles.container, flex && styles.flex]}>
      <Pressable
        role="button"
        accessibilityLabel={value ? `${placeholder}: ${value}` : placeholder}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.box,
          {
            borderColor: hasError ? c.border.danger : c.border.default,
            backgroundColor: disabled ? c.bg.subtle : pressed ? c.bg.subtle : c.bg.default,
          },
        ]}
      >
        <Text
          numberOfLines={1}
          style={[typography.body116Regular, styles.text, { color: value ? c.text.primary : c.text.disabled }]}
        >
          {value || placeholder}
        </Text>
        {icon}
      </Pressable>
      {typeof error === "string" ? (
        <Text style={[typography.body214Medium, styles.inset, { color: c.text.danger }]}>{error}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: space.s8, alignSelf: "stretch" },
  flex: { flex: 1 },
  box: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: space.s8,
    paddingHorizontal: space.s14 - 1,
    borderWidth: 1,
    borderRadius: radius.full,
  },
  text: { flex: 1, minWidth: 0 },
  inset: { paddingLeft: space.s14 },
});
