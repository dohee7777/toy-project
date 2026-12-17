// 굵기별 경로로 import 해야 쓰는 3개 굵기만 번들에 포함 (패키지 루트에서 import 하면 9개 전부 포함)
import { NotoSansKR_400Regular } from "@expo-google-fonts/noto-sans-kr/400Regular";
import { NotoSansKR_500Medium } from "@expo-google-fonts/noto-sans-kr/500Medium";
import { NotoSansKR_700Bold } from "@expo-google-fonts/noto-sans-kr/700Bold";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";

import { AuthProvider, useAuth } from "@/auth/AuthProvider";
import { ToastProvider } from "@/components/ui";
import { ConnectionErrorScreen } from "@/features/auth/components/ConnectionErrorScreen";
import { LoadingScreen } from "@/features/auth/components/LoadingScreen";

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
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </ToastProvider>
  );
}

// 로그인 상태에 따라 보여 줄 화면 묶음을 고름
// 로그인 전: (auth) 시작·가입·로그인 / 로그인 후: (tabs). 상태가 바뀌면 Expo Router가 알맞은 쪽으로 이동
function RootNavigator() {
  const { status, retry } = useAuth();

  if (status === "loading") return <LoadingScreen />;
  if (status === "offline") return <ConnectionErrorScreen onRetry={retry} />;

  const signedIn = status === "signedIn";
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="posts/[id]" />
        <Stack.Screen name="posts/write" options={{ animation: "slide_from_bottom" }} />
        <Stack.Screen name="posts/write-done" options={{ animation: "fade", gestureEnabled: false }} />
        <Stack.Screen name="browse" />
        <Stack.Screen name="chats/[id]" />
        <Stack.Screen name="timetable" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="my/profile" />
        <Stack.Screen name="my/edit" />
        <Stack.Screen name="my/posts" />
        <Stack.Screen name="my/likes" />
        <Stack.Screen name="my/recent" />
        <Stack.Screen name="my/transactions" />
        <Stack.Screen name="my/settings" />
        <Stack.Screen name="my/inquiry" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Screen name="terms/[id]" />
      <Stack.Screen name="ui-preview" />
    </Stack>
  );
}
