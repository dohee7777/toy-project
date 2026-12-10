// 굵기별 경로로 import 해야 쓰는 3개 굵기만 번들에 포함 (패키지 루트에서 import 하면 9개 전부 포함)
import { NotoSansKR_400Regular } from "@expo-google-fonts/noto-sans-kr/400Regular";
import { NotoSansKR_500Medium } from "@expo-google-fonts/noto-sans-kr/500Medium";
import { NotoSansKR_700Bold } from "@expo-google-fonts/noto-sans-kr/700Bold";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";

import { ToastProvider } from "@/components/ui";

// 폰트가 준비될 때까지 스플래시 화면을 유지
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  // 키 이름이 곧 fontFamily 이름 (src/theme/theme.ts 의 fonts 와 같아야 함)
  const [loaded, error] = useFonts({
    NotoSansKR_400Regular,
    NotoSansKR_500Medium,
    NotoSansKR_700Bold,
  });

  useEffect(() => {
    if (loaded || error) {
      SplashScreen.hideAsync();
    }
  }, [loaded, error]);

  if (!loaded && !error) {
    return null;
  }

  return (
    <ToastProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
      </Stack>
    </ToastProvider>
  );
}
