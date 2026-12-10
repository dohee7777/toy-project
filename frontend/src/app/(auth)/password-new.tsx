import { router } from "expo-router";
import { useEffect, useState } from "react";

import { authApi } from "@/api/auth";
import { ApiError } from "@/api/client";
import { Input, useToast } from "@/components/ui";
import { AuthFormLayout } from "@/features/auth/components/AuthFormLayout";
import { authFlow } from "@/features/auth/flowStore";
import { isValidPassword, PASSWORD_RULE } from "@/features/auth/validation";

// PW-02 새 비밀번호 (Figma 34:6059 · 불일치 39:6063). 바꾸면 로그인 화면으로
export default function PasswordNewScreen() {
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!authFlow.get().resetToken) router.replace("/password-email");
  }, []);

  const valid = isValidPassword(password);
  const matches = confirm.length > 0 && confirm === password;
  const mismatch = confirm.length > 0 && confirm !== password;

  const submit = async () => {
    const { resetToken } = authFlow.get();
    if (!resetToken) return;
    setSubmitting(true);
    try {
      await authApi.resetPassword(resetToken, password);
      authFlow.clear();
      toast.show("비밀번호를 바꿨어요. 다시 로그인해 주세요", { bottomOffset: 104 });
      router.dismissTo("/login");
    } catch (e) {
      setSubmitting(false);
      if (e instanceof ApiError && e.status === 401) {
        toast.show("인증 시간이 지났어요. 처음부터 다시 해 주세요", { bottomOffset: 104 });
        router.dismissTo("/password-email");
      } else {
        toast.show(e instanceof ApiError ? e.message : "잠시 후 다시 시도해 주세요", { bottomOffset: 104 });
      }
    }
  };

  return (
    <AuthFormLayout
      headline={"새 비밀번호를\n입력해 주세요"}
      cta={{ label: "비밀번호 바꾸기", onPress: submit, disabled: !valid || !matches || submitting }}
    >
      <Input
        value={password}
        onChangeText={setPassword}
        onBlur={() => setTouched(true)}
        placeholder="새 비밀번호"
        secureTextEntry
        maxLength={64}
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        autoFocus
        helper={PASSWORD_RULE}
        error={touched && password.length > 0 && !valid ? `${PASSWORD_RULE}로 입력해 주세요` : undefined}
      />
      <Input
        value={confirm}
        onChangeText={setConfirm}
        placeholder="새 비밀번호 확인"
        secureTextEntry
        maxLength={64}
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        helper={matches ? "비밀번호가 같아요" : undefined}
        error={mismatch ? "비밀번호가 달라요" : undefined}
      />
    </AuthFormLayout>
  );
}
