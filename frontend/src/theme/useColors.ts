import { useColorScheme } from "react-native";

import { colors } from "./theme";

type Widen<T> = { [G in keyof T]: { [K in keyof T[G]]: string } };

// 라이트·다크 팔레트를 같은 모양으로 다루기 위한 타입
export type Colors = Widen<typeof colors.light>;

// 현재 기기 설정(라이트/다크)에 맞는 색 토큰 반환
export function useColors(): Colors {
  return useColorScheme() === "dark" ? colors.dark : colors.light;
}
