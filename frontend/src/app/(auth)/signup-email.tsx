import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";

import { authApi, SCHOOL_EMAIL_DOMAIN } from "@/api/auth";
import { ApiError } from "@/api/client";
import { Input } from "@/components/ui";
import { AuthFormLayout } from "@/features/auth/components/AuthFormLayout";
import { GmailGuideSheet } from "@/features/auth/components/GmailGuideSheet";
import { authFlow } from "@/features/auth/flowStore";
import { isStudentId, onlyDigits } from "@/features/auth/validation";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// ON-02 학번(학교 메일) 입력 (Figma 1:909 · 형식 오류 1:996 · 가입 대상 아님 1:1004 · G메일 안내 1:1012)
const ERROR_TEXT: Record<string, string> = {
  INVALID_STUDENT_ID: "학번 8자리를 입력해 주세요",
  NOT_ELIGIBLE: "학부 재학생 학번만 가입할 수 있어요",
  ALREADY_REGISTERED: "이미 가입한 학번이에요. 로그인해 주세요",
};

export default function SignupEmailScreen() {
  const c = useColors();
  const [studentId, setStudentId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const submit = async () => {
    if (!isStudentId(studentId)) {
      setError(ERROR_TEXT.INVALID_STUDENT_ID);
      return;
    }
    setSending(true);
    try {
      await authApi.sendSignupCode(studentId);
      authFlow.startSignup(studentId);
      router.push({ pathname: "/verify-code", params: { mode: "signup" } });
    } catch (e) {
      setError(e instanceof ApiError ? (ERROR_TEXT[e.code] ?? e.message) : "잠시 후 다시 시도해 주세요");
    } finally {
      setSending(false);
    }
  };

  return (
    <AuthFormLayout
      headline={"학교 메일로\n인증해 주세요"}
      cta={{ label: "인증 코드 받기", onPress: submit, disabled: !studentId || Boolean(error) || sending }}
    >
      <Input
        value={studentId}
        onChangeText={(v) => {
          setStudentId(onlyDigits(v));
          setError(null);
        }}
        placeholder="학번 8자리"
        suffix={SCHOOL_EMAIL_DOMAIN}
        keyboardType="number-pad"
        maxLength={8}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={submit}
        error={error ?? undefined}
      />
      <Pressable role="button" onPress={() => setGuideOpen(true)} style={styles.guide} hitSlop={8}>
        <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>
          성신G메일이 없나요?{"  "}
          <Text style={[typography.body312Medium, styles.underline, { color: c.text.secondary }]}>
            신청 방법 보기
          </Text>
        </Text>
      </Pressable>
      <GmailGuideSheet visible={guideOpen} onClose={() => setGuideOpen(false)} />
    </AuthFormLayout>
  );
}

const styles = StyleSheet.create({
  guide: { alignSelf: "center", paddingVertical: space.s2 },
  underline: { textDecorationLine: "underline" },
});
