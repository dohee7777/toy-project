import { router } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";

import { accountApi } from "@/api/account";
import { useAuth } from "@/auth/AuthProvider";
import { reverifyStore } from "@/features/account/reverifyStore";
import { useGraduateFlow } from "@/features/account/useGraduateFlow";
import { VerifyCodeForm } from "@/features/auth/components/VerifyCodeForm";
import { typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// AU-01 재인증 코드 입력 (ON-03 화면 재사용). 성공하면 AU-01로 돌아가 완료 토스트
// 졸업해 학교 메일이 정지되면 코드가 오지 않으므로 "메일을 받을 수 없나요?" → 재인증 실패 창(졸업 처리)
export default function ReverifyCodeScreen() {
  const c = useColors();
  const { user, reloadUser } = useAuth();
  const graduate = useGraduateFlow();

  const verify = async (code: string) => {
    await accountApi.verifyReverifyCode(code);
    await reloadUser();
    reverifyStore.markDone();
    router.back();
  };

  return (
    <>
      <VerifyCodeForm
        studentId={user?.studentId ?? ""}
        resend={accountApi.sendReverifyCode}
        verify={verify}
        footer={
          <Pressable role="button" hitSlop={8} onPress={graduate.showMailFail} style={styles.help}>
            <Text style={[typography.body312Medium, styles.underline, { color: c.text.tertiary }]}>
              메일을 받을 수 없나요?
            </Text>
          </Pressable>
        }
      />
      {graduate.dialogs}
    </>
  );
}

const styles = StyleSheet.create({
  help: { alignSelf: "center" },
  underline: { textDecorationLine: "underline" },
});
