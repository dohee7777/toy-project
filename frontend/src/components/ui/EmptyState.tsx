import { StyleSheet, Text, View } from "react-native";
import type { SvgProps } from "react-native-svg";

import BoxIcon from "@/assets/icons/box.svg";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { Button } from "./Button";

// Figma "Empty state" (1:732). 목록이 비었을 때
// 아이콘 원 72(bg.subtle) 안 아이콘 32(icon.muted), 제목 Title/18 Bold, 설명 Body2/14 text.secondary(폭 280)
// 버튼은 Secondary S (actionLabel이 있을 때)
type Props = {
  title: string;
  description?: string;
  icon?: React.FC<SvgProps>;
  actionLabel?: string;
  onActionPress?: () => void;
};

export function EmptyState({ title, description, icon: Icon = BoxIcon, actionLabel, onActionPress }: Props) {
  const c = useColors();

  return (
    <View style={styles.container}>
      <View style={[styles.iconWrap, { backgroundColor: c.bg.subtle }]}>
        <Icon width={32} height={32} color={c.icon.muted} />
      </View>
      <Text style={[typography.title18Bold, styles.center, { color: c.text.primary }]}>{title}</Text>
      {description ? (
        <Text style={[typography.body214Regular, styles.center, styles.description, { color: c.text.secondary }]}>
          {description}
        </Text>
      ) : null}
      {actionLabel ? (
        <Button variant="secondary" size="S" label={actionLabel} onPress={onActionPress} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: "center", gap: space.s10 },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  center: { textAlign: "center" },
  description: { width: 280, maxWidth: "100%" },
});
