import { router } from "expo-router";
import { useState } from "react";

import { authApi, SCHOOL_EMAIL_DOMAIN } from "@/api/auth";
import { ApiError } from "@/api/client";
import { Input } from "@/components/ui";
import { AuthFormLayout } from "@/features/auth/components/AuthFormLayout";
import { authFlow } from "@/features/auth/flowStore";
import { isStudentId, onlyDigits } from "@/features/auth/validation";

// PW-01 비밀번호 찾기: 학번 입력 → 학교 메일로 코드 (Figma 34:6038). 코드 입력은 ON-03 재사용
const ERROR_TEXT: Record<string, string> = {
  INVALID_STUDENT_ID: "학번 8자리를 입력해 주세요",
  NOT_FOUND: "가입하지 않은 학번이에요",
};

export default function PasswordEmailScreen() {
  const [studentId, setStudentId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const submit = async () => {
    if (!isStudentId(studentId)) {
      setError(ERROR_TEXT.INVALID_STUDENT_ID);
      return;
    }
    setSending(true);
    try {
      await authApi.sendResetCode(studentId);
      authFlow.startReset(studentId);
      router.push({ pathname: "/verify-code", params: { mode: "reset" } });
    } catch (e) {
      setError(e instanceof ApiError ? (ERROR_TEXT[e.code] ?? e.message) : "잠시 후 다시 시도해 주세요");
    } finally {
      setSending(false);
    }
  };

  return (
    <AuthFormLayout
      headline={"가입한 학교 메일로\n본인 확인을 해 주세요"}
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
    </AuthFormLayout>
  );
}
