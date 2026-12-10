import { StyleSheet, Text, View } from "react-native";

import type { PostStatus } from "@/api/posts";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { STATUS_LABEL, statusTone } from "../format";

// 최신 글 카드 오른쪽 상태 배지 (Figma HM-01 "Status"). 좌우 8·위아래 3, Body4/10 Medium
export function StatusBadge({ status }: { status: PostStatus }) {
  const c = useColors();
  const tone = statusTone(status);
  const bg = tone === "active" ? c.action.primary : tone === "busy" ? c.bg.inverse : c.bg.placeholder;
  const text = tone === "done" ? c.text.secondary : tone === "busy" ? c.bg.default : c.text.onBrand;

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[typography.body410Medium, { color: text }]}>{STATUS_LABEL[status]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { paddingHorizontal: space.s8, paddingVertical: 3, borderRadius: radius.full },
});
