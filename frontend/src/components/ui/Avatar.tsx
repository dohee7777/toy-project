import { Image } from "expo-image";
import { View } from "react-native";

import { useColors } from "@/theme/useColors";

// Figma "Avatar" (1:323). 프로필 사진 자리, 사진이 없으면 회색 원(bg.placeholder)
export type AvatarSize = 32 | 40 | 48 | 64 | 88;

type Props = {
  size?: AvatarSize;
  uri?: string | null;
};

export function Avatar({ size = 40, uri }: Props) {
  const c = useColors();
  const shape = { width: size, height: size, borderRadius: size / 2 };

  return (
    <View style={[shape, { backgroundColor: c.bg.placeholder, overflow: "hidden" }]}>
      {uri ? <Image source={{ uri }} style={shape} contentFit="cover" transition={150} /> : null}
    </View>
  );
}
