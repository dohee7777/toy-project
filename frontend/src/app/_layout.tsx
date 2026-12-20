// 굵기별 경로로 import 해야 쓰는 3개 굵기만 번들에 포함 (패키지 루트에서 import 하면 9개 전부 포함)
import { NotoSansKR_400Regular } from "@expo-google-fonts/noto-sans-kr/400Regular";
import { NotoSansKR_500Medium } from "@expo-google-fonts/noto-sans-kr/500Medium";
import { NotoSansKR_700Bold } from "@expo-google-fonts/noto-sans-kr/700Bold";
import { useFonts } from "expo-font";
import { router, Stack, useSegments } from "expo-router";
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
// 로그인 후라도 계정 상태(verifyStatus)에 따라 막음
// - 이용 정지(SUSPENDED): AU-02 + 문의하기만 / 졸업(GRADUATED): AU-03 + 거래 내역만
// - 재인증 필요·미인증은 탭 화면 그대로 (미인증은 홈이 이용 제한 안내로 바뀌고, 글쓰기·채팅은 서버가 막음)
function RootNavigator() {
  const { status, user, retry } = useAuth();

  if (status === "loading") return <LoadingScreen />;
  if (status === "offline") return <ConnectionErrorScreen onRetry={retry} />;

  const signedIn = status === "signedIn";
  const suspended = signedIn && user?.verifyStatus === "SUSPENDED";
  const graduated = signedIn && user?.verifyStatus === "GRADUATED";
  const active = signedIn && !suspended && !graduated;

  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={suspended}>
          <Stack.Screen
            name="account/suspended"
            options={{ gestureEnabled: false }}
          />
        </Stack.Protected>
        <Stack.Protected guard={graduated}>
          <Stack.Screen
            name="account/graduated"
            options={{ gestureEnabled: false }}
          />
        </Stack.Protected>
        <Stack.Protected guard={active}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="posts/[id]" />
          <Stack.Screen
            name="posts/write"
            options={{ animation: "slide_from_bottom" }}
          />
          <Stack.Screen
            name="posts/write-done"
            options={{ animation: "fade", gestureEnabled: false }}
          />
          <Stack.Screen name="browse" />
          <Stack.Screen name="chats/[id]" />
          <Stack.Screen name="timetable" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="reverify/index" />
          <Stack.Screen name="reverify/code" />
          <Stack.Screen name="my/profile" />
          <Stack.Screen name="my/edit" />
          <Stack.Screen name="my/posts" />
          <Stack.Screen name="my/likes" />
          <Stack.Screen name="my/recent" />
          <Stack.Screen name="my/settings" />
          <Stack.Screen name="my/reviews" />
          <Stack.Screen name="my/blocks" />
          <Stack.Screen name="my/keywords" />
          <Stack.Screen name="users/[id]" />
          <Stack.Screen name="report" />
          <Stack.Screen name="reports/index" />
          <Stack.Screen name="reports/[id]" />
        </Stack.Protected>
        <Stack.Protected guard={active || graduated}>
          <Stack.Screen name="my/transactions" />
          <Stack.Screen name="reviews/write" />
        </Stack.Protected>
        <Stack.Protected guard={active || suspended}>
          <Stack.Screen name="my/inquiry" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Screen name="terms/[id]" />
        <Stack.Screen name="ui-preview" />
      </Stack>
      <AccountRedirect
        to={
          suspended
            ? "/account/suspended"
            : graduated
              ? "/account/graduated"
              : null
        }
      />
    </>
  );
}

// 정지·졸업으로 바뀌면 (로그인 직후, 졸업 처리 직후 등) 그 계정 화면으로 보냄
// 막힌 화면이 빠질 때 Stack 이 고르는 화면이 정해져 있지 않아서 직접 이동
const ALLOWED: Record<string, string[]> = {
  "/account/suspended": ["account", "my/inquiry", "terms"],
  "/account/graduated": ["account", "my/transactions", "reviews", "terms"],
};

function AccountRedirect({
  to,
}: {
  to: "/account/suspended" | "/account/graduated" | null;
}) {
  const segments = useSegments();
  const path = segments.join("/");

  useEffect(() => {
    if (!to) return;
    if (ALLOWED[to].some((p) => path.startsWith(p))) return;
    router.replace(to);
  }, [to, path]);

  return null;
}
