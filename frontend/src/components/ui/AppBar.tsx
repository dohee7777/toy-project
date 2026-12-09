import { router } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { SvgProps } from "react-native-svg";

import BackIcon from "@/assets/icons/back.svg";
import CloseIcon from "@/assets/icons/close.svg";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// Figma "App bar" (1:532). 높이 56, 배경 bg.default
// 아이콘 잉크 끝이 좌우 24에 오도록 배치: 뒤로 x17, 닫기 x19, 오른쪽 아이콘 x315(오른쪽 여백 21), 오른쪽 아이콘 사이 16
// back·close: 제목 Title/18 Bold, x60 / large: 제목 Title/20 Bold, x24
// 상단 안전 영역(노치)은 화면 쪽에서 처리 (SafeAreaView edges={["top"]} 등)
export type AppBarVariant = "back" | "close" | "large";

type Props = {
  variant?: AppBarVariant;
  title?: string;
  // 뒤로·닫기를 눌렀을 때. 기본은 router.back()
  onLeadingPress?: () => void;
  // 오른쪽 아이콘들 (AppBarAction). 왼쪽부터 순서대로
  actions?: ReactNode;
};

const LEADING_X: Record<Exclude<AppBarVariant, "large">, number> = { back: 17, close: 19 };
const TITLE_X = 60;
const ICON = 24;

export function AppBar({ variant = "back", title, onLeadingPress, actions }: Props) {
  const c = useColors();
  const isLarge = variant === "large";
  const LeadingIcon = variant === "close" ? CloseIcon : BackIcon;

  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: c.bg.default, paddingLeft: isLarge ? space.s24 : LEADING_X[variant] },
      ]}
    >
      {!isLarge && (
        <Pressable
          role="button"
          accessibilityLabel={variant === "close" ? "닫기" : "뒤로"}
          hitSlop={12}
          onPress={onLeadingPress ?? (() => router.back())}
        >
          <LeadingIcon width={ICON} height={ICON} color={c.icon.default} />
        </Pressable>
      )}
      {title ? (
        <Text
          role="heading"
          numberOfLines={1}
          style={[
            isLarge ? typography.title20Bold : typography.title18Bold,
            styles.title,
            { color: c.text.primary },
            !isLarge && { marginLeft: TITLE_X - LEADING_X[variant] - ICON },
          ]}
        >
          {title}
        </Text>
      ) : (
        <View style={styles.title} />
      )}
      {actions ? <View style={styles.actions}>{actions}</View> : null}
    </View>
  );
}

type ActionProps = {
  icon: React.FC<SvgProps>;
  accessibilityLabel: string;
  onPress?: () => void;
};

// 앱 바 오른쪽 아이콘 버튼 (24, icon.default)
export function AppBarAction({ icon: Icon, accessibilityLabel, onPress }: ActionProps) {
  const c = useColors();
  return (
    <Pressable role="button" accessibilityLabel={accessibilityLabel} hitSlop={8} onPress={onPress}>
      <Icon width={ICON} height={ICON} color={c.icon.default} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    paddingRight: 21,
  },
  title: { flex: 1 },
  actions: { flexDirection: "row", alignItems: "center", gap: space.s16, marginLeft: space.s16 },
});
