import { StyleSheet, Text, View } from "react-native";

import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// LD-01·ON-01 가운데 로고 묶음: 앱 아이콘 80 + 앱 이름 + 소개 (보라 배경 위 흰 글자)
// 앱 아이콘 이미지가 아직 없어 Figma처럼 흰 사각형 자리만 둠
export function BrandMark() {
  const c = useColors();
  return (
    <View style={styles.brand}>
      <View style={[styles.icon, { backgroundColor: c.bg.default }]} />
      <Text style={[typography.title20Bold, styles.name, { color: c.text.onBrand }]}>수정마켓</Text>
      <Text style={[typography.body214Regular, styles.center, { color: c.text.onBrand }]}>
        {"신뢰와 편리성을 둘 다 잡은\n성신여대 학생 전용 거래 매칭 앱"}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  brand: { alignItems: "center", width: 280 },
  icon: { width: 80, height: 80, borderRadius: radius.r20 },
  name: { marginTop: space.s12, marginBottom: space.s12 },
  center: { textAlign: "center" },
});
