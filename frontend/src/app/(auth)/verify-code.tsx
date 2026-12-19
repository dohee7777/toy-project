import { router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";

import { authApi } from "@/api/auth";
import { VerifyCodeForm } from "@/features/auth/components/VerifyCodeForm";
import { authFlow } from "@/features/auth/flowStore";

// ON-03 인증 코드 입력 (화면 본문은 VerifyCodeForm, 재인증 reverify/code 와 같이 씀)
// mode=signup: 가입(ON-02 → ON-08) / mode=reset: 비밀번호 찾기(PW-01 → PW-02)에서 재사용
export default function VerifyCodeScreen() {
  const { mode } = useLocalSearchParams<{ mode?: "signup" | "reset" }>();
  const isReset = mode === "reset";
  const studentId = authFlow.get().studentId;

  // 앞 화면 없이 들어온 경우(웹 새로 고침 등) 처음으로
  useEffect(() => {
    if (!studentId) router.replace(isReset ? "/password-email" : "/signup-email");
  }, [studentId, isReset]);

  const resend = () => (isReset ? authApi.sendResetCode(studentId) : authApi.sendSignupCode(studentId));

  const verify = async (code: string) => {
    if (isReset) {
      const { resetToken } = await authApi.verifyResetCode(studentId, code);
      authFlow.setResetToken(resetToken);
      router.replace("/password-new");
    } else {
      const { verifiedToken } = await authApi.verifySignupCode(studentId, code);
      authFlow.setVerifiedToken(verifiedToken);
      router.replace("/signup-profile");
    }
  };

  return <VerifyCodeForm studentId={studentId} resend={resend} verify={verify} />;
}
