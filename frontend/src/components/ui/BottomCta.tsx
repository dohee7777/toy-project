import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { space } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { Button } from "./Button";

// Figma "Bottom CTA" (1:547). 화면 맨 아래 고정 버튼 영역
// 좌우 24·위 12·아래 24(홈 인디케이터가 더 크면 그 높이), 버튼 사이 8
// 버튼 1개: Primary 가득 / 2개: 왼쪽 Secondary(최소 폭 96) + 오른쪽 Primary 가득
type Action = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
};

type Props = {
  primary: Action;
  secondary?: Action;
};

export function BottomCta({ primary, secondary }: Props) {
  const c = useColors();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: c.bg.default, paddingBottom: Math.max(space.s24, insets.bottom) },
      ]}
    >
      {secondary ? (
        <Button variant="secondary" style={styles.secondary} {...secondary} />
      ) : null}
      <Button variant="primary" style={styles.primary} {...primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    gap: space.s8,
    paddingTop: space.s12,
    paddingHorizontal: space.s24,
  },
  secondary: { minWidth: 96 },
  primary: { flex: 1 },
});
