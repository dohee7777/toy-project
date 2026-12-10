import { Pressable, StyleSheet, Text, View } from "react-native";

import RightIcon from "@/assets/icons/right.svg";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { Badge } from "./Badge";
import { Toggle } from "./Toggle";

// Figma "List row" (1:553). 위아래 14·간격 8
// menu=설정·마이 메뉴(값·개수 배지·화살표·아래 구분선)
// toggle=알림 설정(오른쪽 Toggle·아래 구분선)
// action=바텀시트 동작 목록(글자만, 구분선 없음)
type Common = {
  label: string;
  value?: string;
};

type Props =
  | (Common & { variant?: "menu"; count?: number; onPress?: () => void })
  | (Common & { variant: "action"; onPress?: () => void })
  | (Common & {
      variant: "toggle";
      checked: boolean;
      onCheckedChange: (next: boolean) => void;
      disabled?: boolean;
    });

export function ListRow(props: Props) {
  const c = useColors();
  const variant = props.variant ?? "menu";
  const divider = variant !== "action" && {
    borderBottomWidth: 1,
    borderBottomColor: c.border.divider,
  };

  const label = (
    <Text
      numberOfLines={1}
      style={[typography.body116Regular, styles.label, { color: c.text.primary }]}
    >
      {props.label}
    </Text>
  );
  const value = props.value ? (
    <Text
      numberOfLines={1}
      style={[typography.body214Regular, styles.value, { color: c.text.tertiary }]}
    >
      {props.value}
    </Text>
  ) : null;

  if (props.variant === "toggle") {
    return (
      <View style={[styles.row, divider]}>
        {label}
        <Toggle
          value={props.checked}
          onValueChange={props.onCheckedChange}
          disabled={props.disabled}
          accessibilityLabel={props.label}
        />
      </View>
    );
  }

  return (
    <Pressable
      role="button"
      accessibilityLabel={props.label}
      onPress={props.onPress}
      style={({ pressed }) => [styles.row, divider, pressed && styles.pressed]}
    >
      {label}
      {value}
      {props.variant !== "action" && props.count !== undefined ? (
        <Badge label={String(props.count)} variant="brand" />
      ) : null}
      {variant === "menu" ? <RightIcon width={20} height={20} color={c.icon.muted} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s8,
    paddingVertical: space.s14,
  },
  label: { flex: 1, minWidth: 0 },
  value: { maxWidth: 140 },
  pressed: { opacity: 0.6 },
});
