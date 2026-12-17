import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { TIMETABLE_DAYS, type ClassItem, type TimetableDay } from "@/api/timetable";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { DAY_LABEL, GRID_END_HOUR, GRID_START_HOUR, toMinutes } from "../time";

// Figma TT-01 "Timetable grid" (1:6727)
// 테두리 1·모서리 8, 요일 머리 25, 한 시간 38, 시각 칸 31. 9시~21시 줄(마지막 줄은 21~22시)
// 수업 칸: 위아래·좌우 2씩 띄움, bg.brandSubtle + Body4/10 Medium(text.onSecondary), 안쪽 4·모서리 4
// - 수업 칸을 누르면 onPressClass, 빈 칸(한 시간 단위)을 누르면 onPressEmpty
const HEADER = 25;
const HOUR = 38;
const TIME_COL = 31;
const GAP = 2;
// 좁은 칸에서 글자 단위로 끊기지 않도록 줄을 나눔: 띄어쓰기 → 줄바꿈, 띄어쓰기 없는 4~6자는 가운데서 나눔
// (예: 자료구조 → 자료/구조, 데이터베이스 → 데이터/베이스, Figma 1:6722 와 같은 모양)
function blockLabel(name: string) {
  const trimmed = name.trim();
  if (/\s/.test(trimmed)) return trimmed.split(/\s+/).join("\n");
  if (trimmed.length >= 4 && trimmed.length <= 6) {
    const mid = Math.ceil(trimmed.length / 2);
    return `${trimmed.slice(0, mid)}\n${trimmed.slice(mid)}`;
  }
  return trimmed;
}

const HOURS = Array.from({ length: GRID_END_HOUR - GRID_START_HOUR }, (_, i) => GRID_START_HOUR + i);

type Props = {
  classes: ClassItem[];
  onPressClass?: (index: number) => void;
  onPressEmpty?: (day: TimetableDay, hour: number) => void;
};

export function TimetableGrid({ classes, onPressClass, onPressEmpty }: Props) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const dayWidth = width > 0 ? (width - TIME_COL) / TIMETABLE_DAYS.length : 0;
  const top = (min: number) => HEADER + ((min - GRID_START_HOUR * 60) / 60) * HOUR;

  return (
    <View style={[styles.grid, { borderColor: c.border.default }]}>
      <View style={styles.inner} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {TIMETABLE_DAYS.map((d, i) => (
          <Text
            key={d}
            style={[
              typography.body312Medium,
              styles.dayLabel,
              { left: TIME_COL + dayWidth * i, width: dayWidth, color: c.text.secondary },
            ]}
          >
            {DAY_LABEL[d]}
          </Text>
        ))}
        {HOURS.map((h, i) => (
          <View key={h} pointerEvents="none" style={[styles.row, { top: HEADER + HOUR * i }]}>
            <View style={[styles.line, { backgroundColor: c.bg.subtle }]} />
            <Text style={[typography.body410Regular, styles.hour, { color: c.text.tertiary }]}>{h}</Text>
          </View>
        ))}

        {/* 빈 칸 (요일 × 시간) */}
        {onPressEmpty && dayWidth > 0
          ? TIMETABLE_DAYS.map((d, di) =>
              HOURS.map((h, hi) => (
                <Pressable
                  key={`${d}-${h}`}
                  accessibilityLabel={`${DAY_LABEL[d]}요일 ${h}시에 일정 추가`}
                  onPress={() => onPressEmpty(d, h)}
                  style={({ pressed }) => [
                    styles.cell,
                    {
                      left: TIME_COL + dayWidth * di,
                      top: HEADER + HOUR * hi,
                      width: dayWidth,
                      backgroundColor: pressed ? c.bg.subtle : "transparent",
                    },
                  ]}
                />
              )),
            )
          : null}

        {/* 수업 */}
        {dayWidth > 0
          ? classes.map((item, i) => {
              const di = TIMETABLE_DAYS.indexOf(item.day);
              const start = Math.max(toMinutes(item.start), GRID_START_HOUR * 60);
              const end = Math.min(toMinutes(item.end), GRID_END_HOUR * 60);
              if (di < 0 || end <= start) return null;
              const height = top(end) - top(start) - GAP * 2;
              return (
                <Pressable
                  key={`${item.day}-${item.start}-${i}`}
                  accessibilityLabel={`${item.name}, ${DAY_LABEL[item.day]}요일 ${item.start}~${item.end}`}
                  disabled={!onPressClass}
                  onPress={() => onPressClass?.(i)}
                  style={({ pressed }) => [
                    styles.block,
                    {
                      left: TIME_COL + dayWidth * di + GAP,
                      top: top(start) + GAP,
                      width: dayWidth - GAP * 2,
                      height,
                      backgroundColor: pressed ? c.action.secondaryPressed : c.bg.brandSubtle,
                    },
                  ]}
                >
                  <Text
                    numberOfLines={Math.max(1, Math.floor((height - space.s8) / 13))}
                    style={[typography.body410Medium, { color: c.text.onSecondary }]}
                  >
                    {blockLabel(item.name)}
                  </Text>
                </Pressable>
              );
            })
          : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { borderWidth: 1, borderRadius: radius.r8, overflow: "hidden" },
  inner: { height: HEADER + HOUR * HOURS.length },
  dayLabel: { position: "absolute", top: 5, textAlign: "center" },
  row: { position: "absolute", left: 0, right: 0, height: HOUR },
  line: { height: 1 },
  hour: { position: "absolute", left: 7, top: 2 },
  cell: { position: "absolute", height: HOUR },
  block: { position: "absolute", padding: space.s4, borderRadius: radius.r4, overflow: "hidden" },
});
