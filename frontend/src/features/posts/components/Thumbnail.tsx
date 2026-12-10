import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";

import { useColors } from "@/theme/useColors";

// 글 사진 자리. 사진이 없거나 불러오기 전에는 bg.placeholder 회색 (Figma 개발 메모 · 사진 영역)
type Props = { uri: string | null; size: number; radius: number };

export function Thumbnail({ uri, size, radius }: Props) {
  const c = useColors();
  return (
    <View style={[styles.box, { width: size, height: size, borderRadius: radius, backgroundColor: c.bg.placeholder }]}>
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: "hidden" },
});
