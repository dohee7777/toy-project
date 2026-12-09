import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";

import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { BrandMark } from "./BrandMark";

// LD-01 로딩. 자동 로그인(토큰 갱신·내 정보)을 확인하는 동안 표시
// 진행 막대 160×4 안에서 64 길이 막대가 왼쪽→오른쪽으로 반복 (진행률을 알 수 없어 반복 애니메이션)
const TRACK = 160;
const FILL = 64;

export function LoadingScreen() {
  const c = useColors();
  const [x] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(x, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [x]);

  const translateX = x.interpolate({ inputRange: [0, 1], outputRange: [-FILL, TRACK] });

  return (
    <View style={[styles.screen, { backgroundColor: c.action.primary }]}>
      <View style={styles.brand}>
        <BrandMark />
      </View>
      <View style={styles.loading} role="progressbar" accessibilityLabel="불러오는 중">
        <View style={styles.track}>
          <View style={[StyleSheet.absoluteFill, styles.trackBg, { backgroundColor: c.text.onBrand }]} />
          <Animated.View
            style={[styles.fill, { backgroundColor: c.text.onBrand, transform: [{ translateX }] }]}
          />
        </View>
        <Text style={[typography.body312Regular, { color: c.text.onBrand }]}>불러오는 중…</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: "center" },
  brand: { position: "absolute", top: 216 },
  loading: { position: "absolute", bottom: 64, alignItems: "center", gap: space.s8 },
  track: { width: TRACK, height: 4, borderRadius: radius.full, overflow: "hidden" },
  trackBg: { opacity: 0.3 },
  fill: { width: FILL, height: 4, borderRadius: radius.full },
});
