import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { extrasApi, type MyReport, type ReportStatus } from "@/api/extras";
import AlertIcon from "@/assets/icons/alert.svg";
import CheckIcon from "@/assets/icons/check.svg";
import InfoIcon from "@/assets/icons/info.svg";
import RightIcon from "@/assets/icons/right.svg";
import { AppBar, BottomCta, EmptyState, Spinner } from "@/components/ui";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// RP-02 신고 결과 (Figma 1:5800 접수 · 1:5830 운영팀 확인 · 1:5861 조치 완료 · 1:5896 위반 없음)
// 신고하면 바로 이 화면(접수), 내 신고 내역·신고 결과 알림에서도 들어옴. 상태는 운영자가 바꿈
// 단건 조회 API가 없어서 GET /reports/me 에서 id 로 찾음
const COPY: Record<ReportStatus, { title: string; body: string }> = {
  RECEIVED: { title: "신고가 접수됐어요", body: "운영팀이 확인한 뒤 결과를 알림으로 알려 드려요" },
  REVIEWING: { title: "운영팀이 확인하고 있어요", body: "대화 기록과 거래 내역을 살펴보고 있어요\n보통 1~2일 안에 끝나요" },
  RESOLVED: { title: "조치가 끝났어요", body: "운영 정책 위반이 확인되어 상대의 이용을 제한했어요" },
  NO_VIOLATION: { title: "위반이 확인되지 않았어요", body: "운영 정책 위반이 확인되지 않아 별도 조치는 하지 않았어요" },
};

export const REPORT_STATUS_LABEL: Record<ReportStatus, string> = {
  RECEIVED: "접수",
  REVIEWING: "운영팀 확인",
  RESOLVED: "조치 완료",
  NO_VIOLATION: "위반 없음",
};

const STEP_INDEX: Record<ReportStatus, number> = { RECEIVED: 0, REVIEWING: 1, RESOLVED: 2, NO_VIOLATION: 2 };

export function reportTargetName(r: MyReport) {
  if (r.target.type === "POST") return r.target.postTitle ?? "삭제된 글";
  return r.target.nickname ?? "알 수 없는 사용자";
}

export function shortDate(iso: string) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

export function ReportResultScreen({ id }: { id: number }) {
  const c = useColors();
  const [report, setReport] = useState<MyReport | null | "error" | "missing">(null);

  // 처음 불러오기는 effect 에서, 다시 시도는 비우고 다시 불러옴
  const fetchData = useCallback(() => {
    extrasApi
      .getMyReports()
      .then((p) => setReport(p.items.find((r) => r.id === id) ?? "missing"))
      .catch(() => setReport("error"));
  }, [id]);
  useEffect(fetchData, [fetchData]);
  const load = () => {
    setReport(null);
    fetchData();
  };

  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

  let body;
  if (report === null) {
    body = (
      <View style={styles.center}>
        <Spinner />
      </View>
    );
  } else if (report === "error" || report === "missing") {
    body = (
      <View style={styles.center}>
        <EmptyState
          title={report === "missing" ? "신고 내역을 찾을 수 없어요" : "신고 결과를 불러오지 못했어요"}
          actionLabel={report === "error" ? "다시 시도" : undefined}
          onActionPress={report === "error" ? load : undefined}
        />
      </View>
    );
  } else {
    const copy = COPY[report.status];
    const at = STEP_INDEX[report.status];
    const steps = ["접수", "운영팀 확인", report.status === "NO_VIOLATION" ? "위반 없음" : "조치 완료"];
    const Icon = report.status === "RESOLVED" ? CheckIcon : report.status === "NO_VIOLATION" ? AlertIcon : InfoIcon;
    body = (
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <View style={[styles.iconCircle, { backgroundColor: c.bg.brandSubtle }]}>
            <Icon width={28} height={28} color={c.text.onSecondary} />
          </View>
          <Text role="heading" style={[typography.title20Bold, { color: c.text.primary }]}>
            {copy.title}
          </Text>
          <Text style={[typography.body214Regular, styles.centerText, { color: c.text.secondary }]}>{copy.body}</Text>
        </View>

        <View style={styles.steps}>
          {steps.map((label, i) => {
            const done = i < at;
            const current = i === at;
            return (
              <View key={label} style={styles.stepWrap}>
                {i > 0 ? <RightIcon width={14} height={14} color={c.icon.muted} /> : null}
                <View
                  style={[
                    styles.step,
                    {
                      backgroundColor: current ? c.action.primary : done ? c.bg.brandSubtle : c.bg.subtle,
                    },
                  ]}
                >
                  {done ? <CheckIcon width={12} height={12} color={c.text.onSecondary} /> : null}
                  <Text
                    style={[
                      typography.body312Medium,
                      { color: current ? c.text.onBrand : done ? c.text.onSecondary : c.text.disabled },
                    ]}
                  >
                    {label}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        <View style={[styles.card, { backgroundColor: c.bg.subtle }]}>
          <InfoRow label="신고 대상" value={reportTargetName(report)} />
          <InfoRow label="신고 사유" value={report.reasonLabels.join(", ")} />
          <InfoRow label="신고일" value={shortDate(report.reportedAt)} />
          {report.resolvedAt ? <InfoRow label="처리일" value={shortDate(report.resolvedAt)} /> : null}
        </View>

        <View style={styles.note}>
          <Text style={[typography.body312Regular, styles.centerText, { color: c.text.tertiary }]}>
            신고한 사람의 정보는 상대에게 알리지 않아요
          </Text>
          <Pressable
            role="link"
            onPress={() => router.push({ pathname: "/my/inquiry", params: { type: "SUSPENSION_REPORT" } })}
          >
            <Text style={[typography.body312Regular, styles.centerText, { color: c.text.tertiary }]}>
              결과에 이의가 있으면 <Text style={styles.underline}>문의해 주세요</Text>
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={[styles.screen, { backgroundColor: c.bg.default }]}>
      <AppBar title="신고 결과" onLeadingPress={close} />
      {body}
      {report && typeof report === "object" ? <BottomCta primary={{ label: "확인", onPress: close }} /> : null}
    </SafeAreaView>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  const c = useColors();
  return (
    <View style={styles.infoRow}>
      <Text style={[typography.body214Regular, styles.infoLabel, { color: c.text.secondary }]}>{label}</Text>
      <Text style={[typography.body214Medium, styles.flex, { color: c.text.primary }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.s24 },
  centerText: { textAlign: "center" },
  underline: { textDecorationLine: "underline" },
  content: { paddingHorizontal: space.s24, paddingTop: space.s24, paddingBottom: space.s24, gap: space.s24 },
  hero: { alignItems: "center", gap: space.s8 },
  iconCircle: { width: 64, height: 64, borderRadius: radius.full, alignItems: "center", justifyContent: "center", marginBottom: space.s8 },
  steps: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.s4 },
  stepWrap: { flexDirection: "row", alignItems: "center", gap: space.s4 },
  step: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s4,
    paddingHorizontal: space.s10,
    paddingVertical: space.s6,
    borderRadius: radius.full,
  },
  card: { borderRadius: radius.r12, padding: space.s16, gap: space.s14 },
  infoRow: { flexDirection: "row", gap: space.s12 },
  infoLabel: { width: 64 },
  note: { gap: space.s2, alignItems: "center" },
});
