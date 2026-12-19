import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import LockIcon from "@/assets/icons/lock.svg";
import { useAuth } from "@/auth/AuthProvider";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { AccountNoticeLayout } from "./AccountNoticeLayout";

// AU-02 이용 정지 (Figma 1:1373). 정지된 계정은 앱을 열면 이 화면만 보임
// 사유·정지 기간은 GET /users/me 의 suspension. [문의해 주세요] → MY-07 문의하기(유형 이용 정지·신고)
// [확인]: 내 정보를 다시 받아 정지가 풀렸으면 앱으로, 아직 정지면 로그아웃(앱을 닫는 대신)
const DAY_MS = 24 * 60 * 60 * 1000;

function untilText(until: string | null | undefined) {
  if (!until) return "운영팀 확인 후 해제";
  const d = new Date(until);
  if (Number.isNaN(d.getTime())) return until;
  const days = Math.max(1, Math.ceil((d.getTime() - Date.now()) / DAY_MS));
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일까지 (${days}일)`;
}

export function SuspendedScreen() {
  const c = useColors();
  const { user, reloadUser, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const suspension = user?.suspension;

  const close = async () => {
    setBusy(true);
    const me = await reloadUser();
    if (!me || me.verifyStatus === "SUSPENDED") await signOut();
    setBusy(false);
  };

  return (
    <AccountNoticeLayout
      icon={LockIcon}
      title="이용이 정지됐어요"
      description={"운영 정책 위반이 확인되어\n이용이 정지됐어요"}
      topOffset={120}
      primary={{ label: "확인", onPress: close, disabled: busy }}
    >
      <View style={styles.gap}>
        <View style={[styles.card, { backgroundColor: c.bg.subtle }]}>
          <Row label="사유" value={suspension?.reason || "운영 정책 위반"} />
          <Row label="정지 기간" value={untilText(suspension?.until)} />
        </View>
        <Text style={[typography.body312Regular, styles.center, { color: c.text.tertiary }]}>
          {"정지 기간에는 글쓰기·채팅·거래를 할 수 없어요\n기간이 끝나면 다시 쓸 수 있어요\n결과에 이의가 있으면 "}
          <Text
            role="link"
            onPress={() => router.push({ pathname: "/my/inquiry", params: { type: "SUSPENSION_REPORT" } })}
            style={[styles.link, { color: c.text.secondary }]}
          >
            문의해 주세요
          </Text>
        </Text>
      </View>
    </AccountNoticeLayout>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  const c = useColors();
  return (
    <View style={styles.row}>
      <Text style={[typography.body214Regular, styles.label, { color: c.text.tertiary }]}>{label}</Text>
      <Text style={[typography.body214Regular, styles.value, { color: c.text.primary }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: space.s24 },
  card: { borderRadius: radius.r16, padding: space.s16, gap: space.s12 },
  row: { flexDirection: "row", gap: space.s12 },
  label: { width: 72 },
  value: { flex: 1 },
  center: { textAlign: "center" },
  link: { textDecorationLine: "underline" },
});
