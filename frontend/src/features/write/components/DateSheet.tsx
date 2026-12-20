import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import BackIcon from "@/assets/icons/back.svg";
import RightIcon from "@/assets/icons/right.svg";
import { BottomSheet, Button } from "@/components/ui";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { monthDay } from "../../posts/format";
import { toDateString } from "../form";

// 날짜 고르기 (Figma WR-01A · 처분 기한 선택 1:4649). 구해요 글의 "필요한 날짜", 내놓아요 글의 처분 기한(maxDays 365)에 사용
// 달력: 일요일 빨강, 오늘 이전은 흐리게·못 고름, 고른 날은 보라 원(36). 아래 [날짜 없음] + [n월 n일까지]
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

type Props = {
  visible: boolean;
  title: string;
  value: string | null;
  clearLabel: string;
  // 오늘부터 고를 수 있는 최대 일수 (처분 기한은 1년)
  maxDays?: number;
  onClose: () => void;
  onSelect: (date: string | null) => void;
};

export function DateSheet({ visible, title, value, clearLabel, maxDays, onClose, onSelect }: Props) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      <Body
        key={String(visible)}
        value={value}
        clearLabel={clearLabel}
        maxDays={maxDays}
        onClose={onClose}
        onSelect={onSelect}
      />
    </BottomSheet>
  );
}

function Body({ value, clearLabel, maxDays, onClose, onSelect }: Omit<Props, "visible" | "title">) {
  const c = useColors();
  const now = new Date();
  const today = toDateString(now);
  const last = maxDays != null ? toDateString(new Date(now.getFullYear(), now.getMonth(), now.getDate() + maxDays)) : null;
  const start = value ? new Date(`${value}T00:00:00`) : new Date();
  const [month, setMonth] = useState({ y: start.getFullYear(), m: start.getMonth() });
  const [picked, setPicked] = useState<string | null>(value);

  const first = new Date(month.y, month.m, 1);
  const days = new Date(month.y, month.m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(first.getDay()).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const canGoPrev = month.y > now.getFullYear() || (month.y === now.getFullYear() && month.m > now.getMonth());

  const move = (delta: number) => {
    const d = new Date(month.y, month.m + delta, 1);
    setMonth({ y: d.getFullYear(), m: d.getMonth() });
  };

  return (
    <View style={styles.body}>
      <View style={styles.header}>
        <Pressable role="button" accessibilityLabel="이전 달" hitSlop={10} disabled={!canGoPrev} onPress={() => move(-1)}>
          <BackIcon width={20} height={20} color={canGoPrev ? c.icon.default : c.icon.muted} />
        </Pressable>
        <Text style={[typography.title16Bold, { color: c.text.primary }]}>
          {month.y}년 {month.m + 1}월
        </Text>
        <Pressable role="button" accessibilityLabel="다음 달" hitSlop={10} onPress={() => move(1)}>
          <RightIcon width={20} height={20} color={c.icon.default} />
        </Pressable>
      </View>

      <View style={styles.grid}>
        {WEEK.map((w, i) => (
          <View key={w} style={styles.cell}>
            <Text style={[typography.body312Regular, { color: i === 0 ? c.text.danger : c.text.tertiary }]}>{w}</Text>
          </View>
        ))}
        {cells.map((d, i) => {
          if (d == null) return <View key={`e${i}`} style={styles.cell} />;
          const date = toDateString(new Date(month.y, month.m, d));
          const past = date < today || (last != null && date > last);
          const selected = date === picked;
          const sunday = i % 7 === 0;
          return (
            <Pressable
              key={date}
              role="button"
              accessibilityLabel={`${month.m + 1}월 ${d}일`}
              aria-selected={selected}
              disabled={past}
              onPress={() => setPicked(date)}
              style={styles.cell}
            >
              <View style={[styles.day, selected && { backgroundColor: c.action.primary }]}>
                <Text
                  style={[
                    typography.body214Regular,
                    {
                      color: selected
                        ? c.text.onBrand
                        : past
                          ? c.text.disabled
                          : sunday
                            ? c.text.danger
                            : c.text.primary,
                    },
                  ]}
                >
                  {d}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>
        {last ? "오늘부터 1년 안의 날짜만 고를 수 있어요" : "오늘 이전 날짜는 고를 수 없어요"}
      </Text>
      <View style={styles.actions}>
        <Button
          variant="secondary"
          label={clearLabel}
          style={styles.secondary}
          onPress={() => {
            onSelect(null);
            onClose();
          }}
        />
        <Button
          label={picked ? `${monthDay(picked)}까지` : "날짜를 골라 주세요"}
          disabled={!picked}
          style={styles.primary}
          onPress={() => {
            onSelect(picked);
            onClose();
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.s24, paddingTop: space.s12, gap: space.s12 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", height: 32 },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: `${100 / 7}%`, height: 44, alignItems: "center", justifyContent: "center" },
  day: { width: 36, height: 36, borderRadius: radius.full, alignItems: "center", justifyContent: "center" },
  actions: { flexDirection: "row", gap: space.s8 },
  secondary: { minWidth: 96 },
  primary: { flex: 1 },
});
