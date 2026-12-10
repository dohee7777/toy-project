import { Image } from "expo-image";
import { useState } from "react";
import { ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { useColors } from "@/theme/useColors";

// 글 상세 사진 영역 (Figma PO-01 Photo 360×360)
// 가로로 넘기는 정사각 사진. 사진이 없거나 불러오기 전에는 bg.placeholder 회색
// 위 110: 검정 45% → 0 (뒤로·더보기 아이콘이 보이도록), 아래 140: 배경색 0 → 60%(55%) → 100% (본문으로 이어짐)
// 사진이 2장 이상이면 아래 가운데 점 표시
type Props = { urls: string[]; size: number };

export function PhotoPager({ urls, size }: Props) {
  const c = useColors();
  const [page, setPage] = useState(0);
  const pages = urls.length > 0 ? urls : [null];

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setPage(Math.round(e.nativeEvent.contentOffset.x / size));
  };

  return (
    <View style={{ width: size, height: size }}>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScrollEnd}
        scrollEnabled={pages.length > 1}
      >
        {pages.map((uri, i) => (
          <View key={uri ?? i} style={{ width: size, height: size, backgroundColor: c.bg.placeholder }}>
            {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} /> : null}
          </View>
        ))}
      </ScrollView>

      <Svg pointerEvents="none" width={size} height={110} style={styles.top}>
        <Defs>
          <LinearGradient id="photoTop" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#000000" stopOpacity={0.45} />
            <Stop offset="1" stopColor="#000000" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width={size} height={110} fill="url(#photoTop)" />
      </Svg>
      <Svg pointerEvents="none" width={size} height={140} style={styles.bottom}>
        <Defs>
          <LinearGradient id="photoBottom" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.bg.default} stopOpacity={0} />
            <Stop offset="0.55" stopColor={c.bg.default} stopOpacity={0.6} />
            <Stop offset="1" stopColor={c.bg.default} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width={size} height={140} fill="url(#photoBottom)" />
      </Svg>

      {pages.length > 1 ? (
        <View pointerEvents="none" style={styles.dots}>
          {pages.map((_, i) => (
            <View
              key={i}
              style={[styles.dot, { backgroundColor: i === page ? c.text.secondary : c.icon.muted }]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: "absolute", top: 0, left: 0 },
  bottom: { position: "absolute", bottom: 0, left: 0 },
  dots: { position: "absolute", bottom: 22, left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 4 },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
