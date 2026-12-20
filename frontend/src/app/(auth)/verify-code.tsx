import { router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";

import { authApi } from "@/api/auth";
import { ApiError } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { tokenStorage } from "@/auth/tokenStorage";
import { VerifyCodeForm } from "@/features/auth/components/VerifyCodeForm";
import { authFlow } from "@/features/auth/flowStore";

// ON-03 인증 코드 입력 (화면 본문은 VerifyCodeForm, 재인증 reverify/code 와 같이 씀)
// mode=signup: 가입(ON-02 → ON-08) / mode=reset: 비밀번호 찾기(PW-01 → PW-02)에서 재사용
// mode=device: ⭐ 새 기기 로그인 인증(LG-01 → 로그인). 코드 다시 받기는 같은 학번·비밀번호로 다시 로그인 요청
type Mode = "signup" | "reset" | "device";

export default function VerifyCodeScreen() {
  const { mode = "signup" } = useLocalSearchParams<{ mode?: Mode }>();
  const { signIn } = useAuth();
  const { studentId, deviceLogin } = authFlow.get();

  // 앞 화면 없이 들어온 경우(웹 새로 고침 등) 처음으로
  const missing = !studentId || (mode === "device" && !deviceLogin);
  useEffect(() => {
    if (missing) router.replace(mode === "reset" ? "/password-email" : mode === "device" ? "/login" : "/signup-email");
  }, [missing, mode]);

  const resend = async () => {
    if (mode === "reset") return authApi.sendResetCode(studentId);
    if (mode === "signup") return authApi.sendSignupCode(studentId);
    // 다시 로그인하면 서버가 새 코드를 보내고 같은 오류(NEW_DEVICE_VERIFICATION_REQUIRED)를 줌
    try {
      const deviceId = await tokenStorage.getDeviceId();
      await authApi.login(studentId, deviceLogin?.password ?? "", deviceId);
    } catch (e) {
      if (e instanceof ApiError && e.code === "NEW_DEVICE_VERIFICATION_REQUIRED") return;
      throw e;
    }
  };

  const verify = async (code: string) => {
    if (mode === "reset") {
      const { resetToken } = await authApi.verifyResetCode(studentId, code);
      authFlow.setResetToken(resetToken);
      router.replace("/password-new");
    } else if (mode === "device") {
      const deviceId = await tokenStorage.getDeviceId();
      const { user, accessToken, refreshToken } = await authApi.verifyDeviceLogin(studentId, code, deviceId);
      const remember = deviceLogin?.remember ?? true;
      authFlow.endDeviceLogin();
      await signIn({ accessToken, refreshToken }, { user, remember });
    } else {
      const { verifiedToken } = await authApi.verifySignupCode(studentId, code);
      authFlow.setVerifiedToken(verifiedToken);
      router.replace("/signup-profile");
    }
  };

  return (
    <VerifyCodeForm
      studentId={studentId}
      resend={resend}
      verify={verify}
      headline={mode === "device" ? "새 기기에서 로그인했어요\n메일로 받은 코드를 입력해 주세요" : undefined}
    />
  );
}
