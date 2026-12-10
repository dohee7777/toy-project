import { StyleSheet, View, type DimensionValue } from "react-native";

import { radius, space } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// 불러오는 중 회색 자리 (Figma "HM-01 · 불러오는 중" 1:2723, "Skeleton card" 1:760)
type BlockProps = { width: DimensionValue; height: number; round?: number };

export function SkeletonBlock({ width, height, round = radius.r8 }: BlockProps) {
  const c = useColors();
  return <View style={{ width, height, borderRadius: round, backgroundColor: c.bg.subtle }} />;
}

// 나눔·대여 줄 자리
export function SkeletonRow() {
  return (
    <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <SkeletonBlock width={44} height={44} />
      <View style={styles.lines}>
        <SkeletonBlock width="70%" height={14} round={radius.r4} />
        <SkeletonBlock width="45%" height={10} round={radius.r4} />
      </View>
      <SkeletonBlock width={40} height={18} round={radius.full} />
    </View>
  );
}

// 최신 글·검색 결과 카드 자리
export function SkeletonCard({ height = 92 }: { height?: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <SkeletonBlock width="100%" height={height} round={radius.r16} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.s12 },
  lines: { flex: 1, gap: space.s6 },
});
