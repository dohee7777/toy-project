import { Stack } from "expo-router";

// 로그인 전 화면: 시작(ON-01) → 가입(ON-02·03·08) / 로그인(LG-01) → 비밀번호 찾기(PW-01·02)
export const unstable_settings = { initialRouteName: "welcome" };

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="welcome" />
      <Stack.Screen name="signup-email" />
      <Stack.Screen name="verify-code" />
      <Stack.Screen name="signup-profile" />
      <Stack.Screen name="login" />
      <Stack.Screen name="password-email" />
      <Stack.Screen name="password-new" />
    </Stack>
  );
}
