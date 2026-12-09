import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { authApi, SCHOOL_EMAIL_DOMAIN } from "@/api/auth";
import { ApiError } from "@/api/client";
import { CodeInput, useToast } from "@/components/ui";
import { AuthFormLayout } from "@/features/auth/components/AuthFormLayout";
import { authFlow } from "@/features/auth/flowStore";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// ON-03 인증 코드 입력 (Figma 1:917 · 입력 중 1:1033 · 불일치 1:1065 · 시간 초과 1:1082)
// mode=signup: 가입(ON-02 → ON-08) / mode=reset: 비밀번호 찾기(PW-01 → PW-02)에서 재사용
const CODE_LENGTH = 6;
const TTL_SECONDS = 5 * 60;

const formatTime = (s: number) =>
  `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export default function VerifyCodeScreen() {
  const c = useColors();
  const toast = useToast();
  const { mode } = useLocalSearchParams<{ mode?: "signup" | "reset" }>();
  const isReset = mode === "reset";
  const studentId = authFlow.get().studentId;

  const [code, setCode] = useState("");
  const [error, setError] = useState<"mismatch" | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sentAt, setSentAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());

  const remaining = Math.max(0, TTL_SECONDS - Math.floor((now - sentAt) / 1000));
  const expired = remaining === 0;

  useEffect(() => {
    if (expired) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [expired, sentAt]);

  // 앞 화면 없이 들어온 경우(웹 새로 고침 등) 처음으로
  useEffect(() => {
    if (!studentId) router.replace(isReset ? "/password-email" : "/signup-email");
  }, [studentId, isReset]);

  const resend = async () => {
    try {
      await (isReset ? authApi.sendResetCode(studentId) : authApi.sendSignupCode(studentId));
      setCode("");
      setError(null);
      setSentAt(Date.now());
      setNow(Date.now());
      toast.show("인증 코드를 다시 보냈어요", { bottomOffset: 104 });
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : "잠시 후 다시 시도해 주세요", { bottomOffset: 104 });
    }
  };

  const submit = async () => {
    setSubmitting(true);
    try {
      if (isReset) {
        const { resetToken } = await authApi.verifyResetCode(studentId, code);
        authFlow.setResetToken(resetToken);
        router.replace("/password-new");
      } else {
        const { verifiedToken } = await authApi.verifySignupCode(studentId, code);
        authFlow.setVerifiedToken(verifiedToken);
        router.replace("/signup-profile");
      }
    } catch (e) {
      if (e instanceof ApiError && e.code === "CODE_MISMATCH") setError("mismatch");
      else if (e instanceof ApiError && e.code === "CODE_EXPIRED") setNow(sentAt + TTL_SECONDS * 1000);
      else toast.show(e instanceof ApiError ? e.message : "잠시 후 다시 시도해 주세요", { bottomOffset: 104 });
    } finally {
      setSubmitting(false);
    }
  };

  const message = expired
    ? "인증 시간이 지났어요. 코드를 다시 받아 주세요"
    : error === "mismatch"
      ? "인증 코드가 맞지 않아요. 다시 확인해 주세요"
      : null;

  return (
    <AuthFormLayout
      headline={"메일로 받은 인증 코드를\n입력해 주세요"}
      cta={
        expired
          ? { label: "인증 코드 다시 받기", onPress: resend }
          : {
              label: "확인",
              onPress: submit,
              disabled: code.length < CODE_LENGTH || error !== null || submitting,
            }
      }
    >
      <Text style={[typography.body214Regular, styles.center, styles.email, { color: c.text.secondary }]}>
        {studentId}
        {SCHOOL_EMAIL_DOMAIN}
      </Text>
      <CodeInput
        value={code}
        onChangeText={(v) => {
          setCode(v);
          setError(null);
        }}
        length={CODE_LENGTH}
        error={error !== null}
        autoFocus
      />
      <View style={styles.timerRow}>
        <Text style={[typography.body312Regular, { color: expired ? c.text.danger : c.text.tertiary }]}>
          남은 시간 {formatTime(remaining)}
        </Text>
        <Pressable role="button" onPress={resend} hitSlop={8}>
          <Text style={[typography.body312Medium, styles.underline, { color: c.text.secondary }]}>
            다시 받기
          </Text>
        </Pressable>
      </View>
      {message ? (
        <Text role="alert" style={[typography.body214Medium, styles.center, { color: c.text.danger }]}>
          {message}
        </Text>
      ) : null}
    </AuthFormLayout>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: "center" },
  email: { marginTop: -space.s4 },
  timerRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: space.s8 },
  underline: { textDecorationLine: "underline" },
});
