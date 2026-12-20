import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { extrasApi, type MyReport } from "@/api/extras";
import AlertIcon from "@/assets/icons/alert.svg";
import RightIcon from "@/assets/icons/right.svg";
import { AppBar, Badge, EmptyState, Spinner } from "@/components/ui";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { REPORT_STATUS_LABEL, reportTargetName, shortDate } from "./ReportResultScreen";

// 내 신고 내역 (Figma에 목록 화면은 없어서 설정 목록 줄 모양으로). 누르면 RP-02 신고 결과
// 설정 → 내 신고 내역, 신고 결과 알림(REPORT_RESULT)에서 들어옴
export function MyReportsScreen() {
  const c = useColors();
  const [items, setItems] = useState<MyReport[] | null | "error">(null);

  // 처음 불러오기는 effect 에서, 다시 시도는 비우고 다시 불러옴
  const fetchData = useCallback(() => {
    extrasApi
      .getMyReports()
      .then((p) => setItems(p.items))
      .catch(() => setItems("error"));
  }, []);
  useEffect(fetchData, [fetchData]);
  const load = () => {
    setItems(null);
    fetchData();
  };

  return (
    <SafeAreaView edges={["top"]} style={[styles.screen, { backgroundColor: c.bg.default }]}>
      <AppBar title="내 신고 내역" />
      {items === null ? (
        <View style={styles.center}>
          <Spinner />
        </View>
      ) : items === "error" ? (
        <View style={styles.center}>
          <EmptyState title="신고 내역을 불러오지 못했어요" actionLabel="다시 시도" onActionPress={load} />
        </View>
      ) : items.length === 0 ? (
        <View style={styles.center}>
          <EmptyState icon={AlertIcon} title="신고한 내역이 없어요" />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(r) => String(r.id)}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={[styles.sep, { backgroundColor: c.border.divider }]} />}
          renderItem={({ item }) => {
            const done = item.status === "RESOLVED" || item.status === "NO_VIOLATION";
            return (
              <Pressable
                role="button"
                onPress={() => router.push({ pathname: "/reports/[id]", params: { id: String(item.id) } })}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <View style={styles.flex}>
                  <View style={styles.titleRow}>
                    <Text numberOfLines={1} style={[typography.body116Medium, styles.shrink, { color: c.text.primary }]}>
                      {reportTargetName(item)}
                    </Text>
                    <Badge label={REPORT_STATUS_LABEL[item.status]} variant={done ? "neutral" : "brand"} />
                  </View>
                  <Text numberOfLines={1} style={[typography.body312Regular, { color: c.text.tertiary }]}>
                    {item.reasonLabels.join(", ")} · {shortDate(item.reportedAt)}
                  </Text>
                </View>
                <RightIcon width={20} height={20} color={c.icon.secondary} />
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1, minWidth: 0, gap: space.s4 },
  shrink: { flexShrink: 1 },
  pressed: { opacity: 0.6 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.s24 },
  list: { paddingHorizontal: space.s24, paddingVertical: space.s8 },
  sep: { height: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: space.s12, paddingVertical: space.s16 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: space.s6 },
});
