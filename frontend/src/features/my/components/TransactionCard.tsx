import { Pressable, StyleSheet, Text, View } from "react-native";

import type { Transaction } from "@/api/my";
import RightIcon from "@/assets/icons/right.svg";
import { Thumbnail } from "@/features/posts/components/Thumbnail";
import { monthDay, won } from "@/features/posts/format";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// MY-03 거래 내역 카드 (Figma "Product card" 거래 내역 F, 1:6026)
// 테두리 카드: 날짜(Title/16 Bold) + › → 구분선 → 상태 줄 → 사진 64 + 가격·제목·"종류 · 상대 · 반납일" → 버튼
// 버튼: 대여 중이고 내가 빌려준 사람이면 [반납 확인], 끝난 거래면 [후기 남기기]
const TYPE_LABEL: Record<Transaction["type"], string> = {
  BUY: "구매",
  SELL: "판매",
  RENT: "대여",
  EXCHANGE: "교환",
  GIVE: "나눔",
};

function statusLabel(t: Transaction) {
  if (t.status === "RENTING") {
    if (t.dDay == null) return "대여 중";
    if (t.dDay < 0) return `대여 중 · 반납일 ${-t.dDay}일 지남`;
    return `대여 중 · 반납 ${t.dDay === 0 ? "D-day" : `D-${t.dDay}`}`;
  }
  if (t.status === "IN_PROGRESS") return "거래 진행 중";
  if (t.status === "CANCELED") return "거래 취소";
  if (t.status === "RETURNED") return "거래 완료";
  if (t.type === "BUY") return "구매 완료";
  if (t.type === "SELL") return "판매 완료";
  if (t.type === "EXCHANGE") return "교환 완료";
  if (t.type === "GIVE") return "나눔 완료";
  return "거래 완료";
}

function priceText(t: Transaction) {
  const p = t.post.price;
  if (t.type === "RENT") return p ? `하루 ${won(p)}` : "무료 대여";
  if (t.type === "EXCHANGE" || p == null) return "교환";
  return p === 0 ? "나눔" : won(p);
}

function dateText(iso: string | null | undefined) {
  if (!iso) return null;
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

export type TransactionAction = "return" | "review";

export function transactionAction(t: Transaction): TransactionAction | null {
  if (t.status === "RENTING" && t.myRole !== "BUYER") return "return";
  if ((t.status === "COMPLETED" || t.status === "RETURNED") && !t.reviewWritten) return "review";
  return null;
}

type Props = { item: Transaction; busy?: boolean; onOpen?: () => void; onAction: (action: TransactionAction) => void };

export function TransactionCard({ item, busy, onOpen, onAction }: Props) {
  const c = useColors();
  const date = dateText(item.createdAt ?? item.completedAt);
  const action = transactionAction(item);
  const meta = [
    TYPE_LABEL[item.type],
    item.partner?.nickname,
    item.status === "RENTING" && item.dueDate ? `반납일 ${monthDay(item.dueDate)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <View style={[styles.card, { borderColor: c.border.default, backgroundColor: c.bg.default }]}>
      <Pressable
        role="button"
        accessibilityLabel={`${date ?? ""} ${item.post.title} 글 보기`}
        disabled={!onOpen}
        onPress={onOpen}
        style={({ pressed }) => [styles.head, { borderBottomColor: c.border.divider }, pressed && styles.pressed]}
      >
        <Text style={[typography.title16Bold, styles.flex, { color: c.text.primary }]}>{date ?? "거래"}</Text>
        {onOpen ? <RightIcon width={20} height={20} color={c.icon.secondary} /> : null}
      </Pressable>
      <Text style={[typography.body116Medium, { color: c.text.primary }]}>{statusLabel(item)}</Text>
      <View style={styles.row}>
        <Thumbnail uri={item.post.thumbnailUrl} size={64} radius={radius.r8} />
        <View style={styles.flex}>
          <Text style={[typography.title16Bold, { color: c.text.primary }]}>{priceText(item)}</Text>
          <Text numberOfLines={1} style={[typography.body214Regular, { color: c.text.primary }]}>
            {item.post.title}
          </Text>
          <Text numberOfLines={1} style={[typography.body312Regular, { color: c.text.tertiary }]}>
            {meta}
          </Text>
        </View>
      </View>
      {action ? (
        <Pressable
          role="button"
          disabled={busy}
          onPress={() => onAction(action)}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: pressed ? c.action.secondaryPressed : c.action.secondary },
            busy && styles.pressed,
          ]}
        >
          <Text style={[typography.button14Medium, { color: c.text.onSecondary }]}>
            {action === "return" ? "반납 확인" : "후기 남기기"}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.r16, paddingHorizontal: space.s16, paddingBottom: space.s16, gap: space.s12 },
  head: { flexDirection: "row", alignItems: "center", paddingVertical: space.s14, borderBottomWidth: 1 },
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.6 },
  row: { flexDirection: "row", alignItems: "center", gap: space.s12 },
  button: { height: 42, borderRadius: radius.r8, alignItems: "center", justifyContent: "center", marginTop: space.s2 },
});
