import { Pressable, StyleSheet } from "react-native";

import { useColors } from "@/theme/useColors";

// Figma "Dim" (1:809). 팝업·바텀시트 뒤 배경(bg.dim 40%)
// 화면 전체를 덮고, 누르면 onPress(보통 닫기)
type Props = {
  onPress?: () => void;
};

export function Dim({ onPress }: Props) {
  const c = useColors();

  return (
    <Pressable
      accessibilityLabel="닫기"
      onPress={onPress}
      style={[StyleSheet.absoluteFill, { backgroundColor: c.bg.dim, opacity: 0.4 }]}
    />
  );
}
