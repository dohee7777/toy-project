import { StyleSheet, Text, View } from "react-native";

import { radius, space, typography } from "@/theme/theme";
import { useColors, type Colors } from "@/theme/useColors";

// Figma "Badge" (1:285)
// brand=방향(내놓아요·구해요), neutral=거래 방식·거래 상태, department=학과,
// accent=처분 기한·D-day(코랄, Bold), outline=테두리 강조, danger=경고
// 테두리 있는 종류와 크기가 같도록 테두리 1은 항상 두고(없는 종류는 투명) 안쪽 여백에서 1을 뺌
// 줄 안 세로 정렬은 감싸는 쪽(alignItems)에서 정함
export type BadgeVariant = "brand" | "neutral" | "department" | "outline" | "danger" | "accent";

type Props = {
  label: string;
  variant?: BadgeVariant;
};

function badgeColors(c: Colors, variant: BadgeVariant) {
  switch (variant) {
    case "brand":
      return { bg: c.action.primary, border: undefined, text: c.text.onBrand };
    case "neutral":
      return { bg: c.bg.subtle, border: undefined, text: c.text.secondary };
    case "department":
      return { bg: c.bg.brandSubtle, border: undefined, text: c.text.onSecondary };
    case "outline":
      return { bg: "transparent", border: c.border.strong, text: c.text.primary };
    case "danger":
      return { bg: "transparent", border: c.border.danger, text: c.text.danger };
    case "accent":
      return { bg: c.bg.accentSubtle, border: undefined, text: c.text.accent };
  }
}

export function Badge({ label, variant = "brand" }: Props) {
  const c = useColors();
  const { bg, border, text } = badgeColors(c, variant);

  return (
    <View
      style={[styles.badge, { backgroundColor: bg, borderColor: border ?? "transparent" }]}
    >
      <Text
        numberOfLines={1}
        style={[
          variant === "accent" ? typography.body312Bold : typography.body312Medium,
          { color: text },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: space.s6 - 1,
    paddingVertical: space.s2 - 1,
    borderWidth: 1,
    borderRadius: radius.full,
  },
});
