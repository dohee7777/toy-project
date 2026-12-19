import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { accountApi, type ReverifyStatus } from "@/api/account";
import { isConnectionError } from "@/api/client";
import CheckIcon from "@/assets/icons/check.svg";
import RightIcon from "@/assets/icons/right.svg";
import { useAuth } from "@/auth/AuthProvider";
import { AppBar, Badge, Button, Spinner, useToast } from "@/components/ui";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { reverifyPeriod, reverifyStore } from "./reverifyStore";
import { useGraduateFlow } from "./useGraduateFlow";

// AU-01 재인증 (Figma 1:955 · 메일 인증 완료 1:1158 · 재인증 실패 1:1166 · 졸업 처리 확인 1:1385)
// 기간 안내 → [1 학교 메일 인증 · 인증하기] → 코드 입력(reverify/code) → 완료 토스트 후 이전 화면으로
// 하단 버튼 없음. [졸업했어요]·메일 발송 실패 → 졸업 처리 확인 → AU-03
const DONE_BACK_DELAY_MS = 1500;

export function ReverifyScreen() {
  const c = useColors();
  const toast = useToast();
  const { user, reloadUser } = useAuth();
  const graduate = useGraduateFlow();
  const [status, setStatus] = useState<ReverifyStatus | null>(null);
  const [done, setDone] = useState(false);
  const [sending, setSending] = useState(false);

  // 처음 열 때와 코드 화면에서 돌아올 때
  useFocusEffect(
    useCallback(() => {
      if (reverifyStore.takeDone()) {
        setDone(true);
        toast.show("재인증을 마쳤어요");
        const timer = setTimeout(() => {
          if (router.canGoBack()) router.back();
          else router.replace("/");
        }, DONE_BACK_DELAY_MS);
        return () => clearTimeout(timer);
      }
      accountApi
        .getReverifyStatus()
        .then(setStatus)
        .catch(() => {
          // 상태를 못 받아도 내 정보 기준으로 보여 줌
          setStatus({
            verifyStatus: user?.verifyStatus ?? "NORMAL",
            isReverifyPeriod: !!user?.isReverifyPeriod,
            dueDate: null,
          });
        });
    }, [toast, user?.verifyStatus, user?.isReverifyPeriod]),
  );

  const pending =
    !done && (status?.verifyStatus === "REVERIFY_REQUIRED" || status?.verifyStatus === "UNVERIFIED");

  const sendCode = async () => {
    if (sending) return;
    setSending(true);
    try {
      await accountApi.sendReverifyCode();
      router.push("/reverify/code");
    } catch (e) {
      if (isConnectionError(e)) toast.show("인터넷 연결을 확인해 주세요");
      // 학교 메일이 정지돼 코드를 보낼 수 없는 경우 등 → 재인증 실패 안내
      else graduate.showMailFail();
    } finally {
      setSending(false);
    }
  };

  // 코드 화면을 거치지 않고 상태만 바뀐 경우(다른 기기에서 인증 등)를 위해 내 정보도 맞춰 둠
  const onBack = () => {
    if (status && status.verifyStatus !== user?.verifyStatus) reloadUser();
    router.back();
  };

  return (
    <SafeAreaView edges={["top"]} style={[styles.screen, { backgroundColor: c.bg.default }]}>
      <AppBar title="재인증" onLeadingPress={onBack} />
      {!status && !done ? (
        <View style={styles.center}>
          <Spinner />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={[styles.info, { backgroundColor: c.bg.subtle }]}>
            <Text style={[typography.body214Bold, { color: c.text.primary }]}>
              {status?.dueDate ? `재인증 기간 · ${reverifyPeriod(status.dueDate)}` : "지금은 재인증 기간이 아니에요"}
            </Text>
            <Text style={[typography.body312Regular, { color: c.text.secondary }]}>
              {"매년 4월에 모든 학생이 학교 메일을 다시 인증해요\n학번상 4학년 이상은 3월·9월에도 인증해요\n기간을 넘기면 내 거래 내역만 볼 수 있어요"}
            </Text>
          </View>

          <View style={[styles.step, { borderColor: c.border.default }]}>
            {pending ? (
              <View style={[styles.stepNo, { backgroundColor: c.bg.subtle }]}>
                <Text style={[typography.body312Bold, { color: c.text.secondary }]}>1</Text>
              </View>
            ) : (
              <View style={[styles.stepNo, { backgroundColor: c.action.primary }]}>
                <CheckIcon width={16} height={16} color={c.icon.onBrand} />
              </View>
            )}
            <Text style={[typography.body116Medium, styles.flex, { color: c.text.primary }]}>학교 메일 인증</Text>
            {pending ? (
              <Button size="S" label="인증하기" onPress={sendCode} disabled={sending} />
            ) : (
              <Badge variant="department" label="완료" />
            )}
          </View>

          {pending ? (
            <Pressable
              role="button"
              onPress={graduate.confirmGraduate}
              style={({ pressed }) => [styles.graduate, { backgroundColor: c.bg.subtle }, pressed && styles.pressed]}
            >
              <View style={styles.flex}>
                <Text style={[typography.body214Bold, { color: c.text.primary }]}>졸업했어요</Text>
                <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>
                  재인증 없이 내 거래 내역만 볼 수 있어요
                </Text>
              </View>
              <RightIcon width={20} height={20} color={c.icon.secondary} />
            </Pressable>
          ) : null}
        </ScrollView>
      )}
      {graduate.dialogs}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  content: { padding: space.s24, paddingTop: space.s8, gap: space.s16 },
  info: { borderRadius: radius.r16, padding: space.s16, gap: space.s6 },
  step: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s12,
    borderWidth: 1,
    borderRadius: radius.r12,
    paddingVertical: space.s14,
    paddingLeft: space.s16,
    paddingRight: space.s16,
    minHeight: 62,
  },
  stepNo: { width: 24, height: 24, borderRadius: radius.full, alignItems: "center", justifyContent: "center" },
  graduate: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s12,
    borderRadius: radius.r16,
    padding: space.s16,
  },
  flex: { flex: 1 },
  pressed: { opacity: 0.8 },
});
