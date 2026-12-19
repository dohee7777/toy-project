import type { ClassItem, TimetableDay } from "@/api/timetable";

// 시간표 격자 범위: 9시~22시 (공강 계산은 서버 기준 9~21시, 야간 수업도 보이도록 한 줄 더)
export const GRID_START_HOUR = 9;
export const GRID_END_HOUR = 22;

export const DAY_LABEL: Record<TimetableDay, string> = {
  MON: "월",
  TUE: "화",
  WED: "수",
  THU: "목",
  FRI: "금",
  SAT: "토",
};

export const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

export const fromMinutes = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

// 같은 요일에서 시간이 겹치는 다른 수업 (index 는 고치는 중인 수업, 새 일정이면 -1)
export function findOverlap(classes: ClassItem[], item: ClassItem, index: number) {
  const s = toMinutes(item.start);
  const e = toMinutes(item.end);
  return classes.find(
    (c, i) => i !== index && c.day === item.day && toMinutes(c.start) < e && s < toMinutes(c.end),
  );
}

// 요일·시작 시각 순으로 정렬
export function sortClasses(classes: ClassItem[]) {
  const order: TimetableDay[] = ["MON", "TUE", "WED", "THU", "FRI", "SAT"];
  return [...classes].sort(
    (a, b) => order.indexOf(a.day) - order.indexOf(b.day) || toMinutes(a.start) - toMinutes(b.start),
  );
}
