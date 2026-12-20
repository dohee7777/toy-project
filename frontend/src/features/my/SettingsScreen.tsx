import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ApiError } from "@/api/client";
import { myApi, type NotificationSettings } from "@/api/my";
import { useAuth } from "@/auth/AuthProvider";
import { AppBar, Dialog, ListRow, Toggle, useToast } from "@/components/ui";
import { TERMS } from "@/features/auth/terms";
import { MenuSheet } from "@/features/posts/components/MenuSheet";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// MY-05 설정 (Figma 1:6105, 로그아웃 확인 1:6602, 탈퇴 확인 1:6627)
// 알림: 채팅·매칭·키워드·거래(약속·반납일·처분 기한·거래 상태) 토글. 누르면 바로 저장, 실패하면 되돌림
//   (공강·계정 알림은 끌 수 없어서 토글 없음)
// 계정: 학교 메일 재인증(재인증 기간에만 기한 표시) · 공강 시간 관리(TT-01)
// 기타: 문의하기(MY-07) · 약관 · 로그아웃 · 탈퇴
// 차단 목록(⭐ 후순위)·기기 알림 꺼짐 배너(푸시 알림 작업 때)는 아직 없음
type Toggles = keyof NotificationSettings;

const TOGGLES: { key: Toggles; label: string; description?: string }[] = [
  { key: "chat", label: "채팅 알림" },
  { key: "match", label: "매칭 알림" },
  { key: "keyword", label: "키워드 알림" },
  { key: "trade", label: "거래 알림", description: "약속·반납일·처분 기한·거래 상태" },
];

export function SettingsScreen() {
  const c = useColors();
  const router = useRouter();
  const toast = useToast();
  const { user, signOut } = useAuth();
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [termsOpen, setTermsOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  // 탈퇴: confirm(처음 확인) → active(진행 중 거래 경고) 순서
  const [withdrawStep, setWithdrawStep] = useState<"confirm" | "active" | null>(null);
  const [activeMessage, setActiveMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const saving = useRef(0);

  useEffect(() => {
    let alive = true;
    myApi
      .getNotificationSettings()
      .then((s) => alive && setSettings(s))
      .catch(() => alive && toast.show("알림 설정을 불러오지 못했어요"));
    return () => {
      alive = false;
    };
  }, [toast]);

  const toggle = async (key: Toggles, value: boolean) => {
    if (!settings) return;
    const prev = settings;
    setSettings({ ...settings, [key]: value });
    const id = ++saving.current;
    try {
      const saved = await myApi.updateNotificationSettings({ [key]: value });
      if (id === saving.current) setSettings(saved);
    } catch {
      if (id === saving.current) setSettings(prev);
      toast.show("알림 설정을 바꾸지 못했어요. 잠시 후 다시 시도해 주세요");
    }
  };

  const logout = async () => {
    setLogoutOpen(false);
    setBusy(true);
    await signOut();
  };

  const withdraw = async (confirm: boolean) => {
    setWithdrawStep(null);
    setBusy(true);
    try {
      await myApi.withdraw(confirm);
      toast.show("탈퇴했어요. 그동안 이용해 주셔서 고마워요");
      await signOut();
    } catch (e) {
      setBusy(false);
      if (e instanceof ApiError && e.code === "HAS_ACTIVE_TRANSACTIONS") {
        setActiveMessage(e.message);
        setWithdrawStep("active");
      } else {
        toast.show("탈퇴하지 못했어요. 잠시 후 다시 시도해 주세요");
      }
    }
  };

  const reverify = user?.verifyStatus === "REVERIFY_REQUIRED" || user?.isReverifyPeriod;

  return (
    <SafeAreaView edges={["top"]} style={[styles.screen, { backgroundColor: c.bg.default }]}>
      <AppBar title="설정" />
      <ScrollView contentContainerStyle={styles.content}>
        <Section title="알림" />
        {TOGGLES.map((t) => (
          <View key={t.key} style={[styles.toggleRow, { borderBottomColor: c.border.divider }]}>
            <View style={styles.flex}>
              <Text style={[typography.body116Regular, { color: c.text.primary }]}>{t.label}</Text>
              {t.description ? (
                <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>{t.description}</Text>
              ) : null}
            </View>
            <Toggle
              value={settings?.[t.key] ?? false}
              disabled={!settings}
              onValueChange={(v) => toggle(t.key, v)}
              accessibilityLabel={t.label}
            />
          </View>
        ))}

        <ListRow label="키워드 알림 관리" onPress={() => router.push("/my/keywords")} />

        <Section title="계정" />
        <ListRow
          label="학교 메일 재인증"
          value={reverify ? "재인증 기간" : undefined}
          onPress={() => router.push("/reverify")}
        />
        <ListRow label="공강 시간 관리" onPress={() => router.push("/timetable")} />
        <ListRow label="차단 목록" onPress={() => router.push("/my/blocks")} />
        <ListRow label="내 신고 내역" onPress={() => router.push("/reports")} />

        <Section title="기타" />
        <ListRow label="문의하기" onPress={() => router.push("/my/inquiry")} />
        <ListRow label="약관" onPress={() => setTermsOpen(true)} />
        <ListRow label="로그아웃" onPress={() => !busy && setLogoutOpen(true)} />
        <ListRow label="탈퇴" onPress={() => !busy && setWithdrawStep("confirm")} />
      </ScrollView>

      <MenuSheet
        visible={termsOpen}
        onClose={() => setTermsOpen(false)}
        title="약관"
        items={TERMS.map((t) => ({
          label: t.shortTitle,
          onPress: () => router.push({ pathname: "/terms/[id]", params: { id: t.id } }),
        }))}
      />
      <Dialog
        visible={logoutOpen}
        title="로그아웃할까요?"
        body="다시 쓰려면 학번과 비밀번호로 로그인해야 해요"
        cancelLabel="취소"
        confirmLabel="로그아웃"
        onCancel={() => setLogoutOpen(false)}
        onConfirm={logout}
      />
      <Dialog
        visible={withdrawStep === "confirm"}
        title="정말 탈퇴할까요?"
        body={"탈퇴하면 올린 글이 모두 마감되고\n같은 학번으로 한 달 동안 다시 가입할 수 없어요"}
        tone="danger"
        cancelLabel="취소"
        confirmLabel="탈퇴"
        onCancel={() => setWithdrawStep(null)}
        onConfirm={() => withdraw(false)}
      />
      <Dialog
        visible={withdrawStep === "active"}
        title="진행 중인 거래가 있어요"
        body={`${activeMessage || "진행 중인 거래가 있어요."}\n탈퇴하면 거래 상대와 더 이상 대화할 수 없어요`}
        tone="danger"
        cancelLabel="취소"
        confirmLabel="탈퇴"
        onCancel={() => setWithdrawStep(null)}
        onConfirm={() => withdraw(true)}
      />
    </SafeAreaView>
  );
}

function Section({ title }: { title: string }) {
  const c = useColors();
  return (
    <Text role="heading" style={[typography.body312Medium, styles.section, { color: c.text.tertiary }]}>
      {title}
    </Text>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1, minWidth: 0, gap: space.s2 },
  content: { paddingHorizontal: space.s24, paddingBottom: space.s32 },
  section: { paddingTop: space.s16, paddingBottom: space.s4 },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s8,
    paddingVertical: space.s14,
    borderBottomWidth: 1,
  },
});
