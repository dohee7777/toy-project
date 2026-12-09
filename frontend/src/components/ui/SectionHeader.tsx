import { Pressable, StyleSheet, Text, View } from "react-native";

import { typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// Figma "Section header" (1:781). 제목(Title/18 Bold) + 오른쪽 "전체 보기"(Body3/12, text.tertiary)
type Props = {
  title: string;
  actionLabel?: string;
  onActionPress?: () => void;
};

export function SectionHeader({ title, actionLabel = "전체 보기", onActionPress }: Props) {
  const c = useColors();

  return (
    <View style={styles.row}>
      <Text
        role="heading"
        numberOfLines={1}
        style={[typography.title18Bold, styles.title, { color: c.text.primary }]}
      >
        {title}
      </Text>
      {onActionPress ? (
        <Pressable role="button" hitSlop={12} onPress={onActionPress}>
          <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  title: { flex: 1, minWidth: 0 },
});
