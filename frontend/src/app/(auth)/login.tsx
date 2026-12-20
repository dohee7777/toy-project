import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View, type TextInputInstance } from "react-native";

import { authApi } from "@/api/auth";
import { ApiError } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { tokenStorage } from "@/auth/tokenStorage";
import { CheckRow, Input } from "@/components/ui";
import { AuthFormLayout } from "@/features/auth/components/AuthFormLayout";
import { authFlow } from "@/features/auth/flowStore";
import { isStudentId, onlyDigits } from "@/features/auth/validation";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// LG-01 로그인 (Figma 1:967 · 입력 완료 1:1184)
// [자동 로그인]을 끄면 리프레시 토큰을 기기에 저장하지 않음 (앱을 다시 켜면 로그아웃 상태)
// ⭐ 새 기기면 서버가 NEW_DEVICE_VERIFICATION_REQUIRED + 메일 코드 → ON-03 코드 화면(mode=device)으로 (BE #53)
export default function LoginScreen() {
  const c = useColors();
  const { signIn } = useAuth();
  const passwordRef = useRef<TextInputInstance>(null);
  const [studentId, setStudentId] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // 비밀번호 찾기에서 돌아오면 이전 오류와 비밀번호를 지움
  useFocusEffect(
    useCallback(() => {
      setError(null);
      setPassword("");
    }, []),
  );

  const canSubmit = isStudentId(studentId) && password.length > 0 && !submitting;

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      const deviceId = await tokenStorage.getDeviceId();
      const { user, accessToken, refreshToken } = await authApi.login(studentId, password, deviceId);
      await signIn({ accessToken, refreshToken }, { user, remember });
    } catch (e) {
      setSubmitting(false);
      if (e instanceof ApiError && e.code === "NEW_DEVICE_VERIFICATION_REQUIRED") {
        authFlow.startDeviceLogin(studentId, password, remember);
        router.push({ pathname: "/verify-code", params: { mode: "device" } });
      } else if (e instanceof ApiError && e.code === "LOGIN_FAILED") setError("학번 또는 비밀번호가 맞지 않아요");
      else setError(e instanceof ApiError ? e.message : "잠시 후 다시 시도해 주세요");
    }
  };

  return (
    <AuthFormLayout
      headline={"학번으로\n로그인해 주세요"}
      cta={{ label: "로그인", onPress: submit, disabled: !canSubmit }}
    >
      <Input
        value={studentId}
        onChangeText={(v) => {
          setStudentId(onlyDigits(v));
          setError(null);
        }}
        placeholder="학번 8자리"
        keyboardType="number-pad"
        maxLength={8}
        autoComplete="username"
        textContentType="username"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        error={Boolean(error)}
      />
      <Input
        ref={passwordRef}
        value={password}
        onChangeText={(v) => {
          setPassword(v);
          setError(null);
        }}
        placeholder="비밀번호"
        secureTextEntry
        maxLength={64}
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="done"
        onSubmitEditing={submit}
        error={error ?? undefined}
      />
      <View style={styles.options}>
        <View style={styles.flex}>
          <CheckRow label="자동 로그인" checked={remember} onCheckedChange={setRemember} />
        </View>
        <Pressable role="link" hitSlop={8} onPress={() => router.push("/password-email")}>
          <Text style={[typography.body214Regular, { color: c.text.secondary }]}>비밀번호 찾기</Text>
        </Pressable>
      </View>
      <Text style={[typography.body312Regular, styles.center, { color: c.text.tertiary }]}>
        새 기기에서 로그인하면 이전 기기는 자동으로 로그아웃돼요
      </Text>
    </AuthFormLayout>
  );
}

const styles = StyleSheet.create({
  options: { flexDirection: "row", alignItems: "center", gap: space.s16, marginTop: -space.s8 },
  flex: { flex: 1 },
  center: { textAlign: "center" },
});
