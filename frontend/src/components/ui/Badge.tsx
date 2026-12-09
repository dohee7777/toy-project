import { StyleSheet, Text, View } from "react-native";

import { radius, space, typography } from "@/theme/theme";
import { useColors, type Colors } from "@/theme/useColors";

// Figma "Badge" (1:285)
// brand=방향(내놓아요·구해요), neutral=거래 방식·거래 상태, department=학과,
// accent=처분 기한·D-day(코랄, Bold), outline=테두리 강조, danger=경고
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
      style={[
        styles.badge,
        { backgroundColor: bg },
        border && { borderWidth: 1, borderColor: border },
      ]}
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
    alignSelf: "flex-start",
    paddingHorizontal: space.s6,
    paddingVertical: space.s2,
    borderRadius: radius.full,
  },
});
