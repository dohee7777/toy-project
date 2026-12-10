import { useEffect, useState } from "react";
import { Animated, Easing } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { useColors } from "@/theme/useColors";

// Figma "Spinner" (1:334). 24×24, 굵기 3
// 회색 원(bg.placeholder) 위에 보라 1/4 호(action.primary)가 회전. 회전 애니메이션은 코드에서 처리
type Props = {
  size?: number;
};

export function Spinner({ size = 24 }: Props) {
  const c = useColors();
  const [rotation] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(rotation, {
        toValue: 1,
        duration: 800,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [rotation]);

  const rotate = rotation.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });

  return (
    <Animated.View
      role="progressbar"
      accessibilityLabel="불러오는 중"
      style={{ width: size, height: size, transform: [{ rotate }] }}
    >
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Circle cx={12} cy={12} r={10.5} stroke={c.bg.placeholder} strokeWidth={3} fill="none" />
        <Path d="M12 1.5 A10.5 10.5 0 0 1 22.5 12" stroke={c.action.primary} strokeWidth={3} fill="none" />
      </Svg>
    </Animated.View>
  );
}
