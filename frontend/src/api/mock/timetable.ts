// 공강 시간표 목업 (EXPO_PUBLIC_USE_MOCK=true 일 때만 사용)
// - 처음에는 등록한 시간표 없음 → 채팅 약속 잡기의 [공강 시간 등록하기]부터 확인 가능
// - 캡처 인식: 1.5초 뒤 예시 시간표(Figma TT-01 인식 결과와 같은 수업)를 돌려줌
//   앱을 켠 뒤 처음 올린 이미지는 NOT_TIMETABLE (읽기 실패 화면 확인용), 다시 올리면 성공
// - 저장하면 서버처럼 월~토 09:00~21:00 중 수업이 없는 시간을 공강으로 계산

import { ApiError } from "../client";
import type { ClassItem, FreeTimes, FreeTimeSlot, TimetableApi, TimetableDay } from "../timetable";

// timetable.ts 의 TIMETABLE_DAYS 와 같음 (서로 import 하면 순환 참조라 따로 둠)
const TIMETABLE_DAYS: TimetableDay[] = ["MON", "TUE", "WED", "THU", "FRI", "SAT"];
const OPEN = 9 * 60;
const CLOSE = 21 * 60;

let saved: FreeTimes = { classes: [], slots: [] };
let recognizeCount = 0;

// 채팅 목업(약속 잡기)에서 내 공강 등록 여부를 확인할 때 사용
export const mockHasFreeTime = () => saved.slots.length > 0;

const wait = (ms = 300) => new Promise((r) => setTimeout(r, ms));
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

function freeSlots(classes: ClassItem[]): FreeTimeSlot[] {
  const out: FreeTimeSlot[] = [];
  for (const day of TIMETABLE_DAYS) {
    const busy = classes
      .filter((c) => c.day === day)
      .map((c) => [toMin(c.start), toMin(c.end)] as const)
      .sort((a, b) => a[0] - b[0]);
    let cursor = OPEN;
    for (const [s0, e0] of busy) {
      const s = Math.max(s0, OPEN);
      const e = Math.min(e0, CLOSE);
      if (e <= s) continue;
      if (s > cursor) out.push({ day, start: fmt(cursor), end: fmt(s) });
      cursor = Math.max(cursor, e);
    }
    if (cursor < CLOSE) out.push({ day, start: fmt(cursor), end: fmt(CLOSE) });
  }
  return out;
}

const SAMPLE: (ClassItem & { room: string })[] = [
  { name: "자료구조", day: "MON", start: "09:00", end: "11:00", room: "수정관 301" },
  { name: "운영체제", day: "MON", start: "14:00", end: "16:00", room: "수정관 402" },
  { name: "C언어", day: "TUE", start: "12:00", end: "14:00", room: "난향관 105" },
  { name: "공학수학", day: "WED", start: "10:30", end: "12:00", room: "수정관 210" },
  { name: "디자인실습", day: "WED", start: "19:00", end: "21:00", room: "조형관 201" },
  { name: "영어", day: "THU", start: "13:00", end: "14:30", room: "성신관 B101" },
  { name: "데이터베이스", day: "FRI", start: "11:00", end: "13:00", room: "수정관 305" },
  { name: "교양글쓰기", day: "SAT", start: "10:00", end: "12:00", room: "성신관 204" },
];

export const mockTimetableApi: TimetableApi = {
  async getMine() {
    await wait();
    return { classes: saved.classes.map((c) => ({ ...c })), slots: saved.slots.map((s) => ({ ...s })) };
  },

  async saveClasses(classes) {
    await wait(500);
    for (const c of classes) {
      if (!c.name.trim() || c.name.trim().length > 50) throw new ApiError("INVALID_INPUT", "수업 이름은 1~50자로 입력해 주세요.", 400);
      if (toMin(c.start) >= toMin(c.end)) throw new ApiError("INVALID_INPUT", "시작 시각이 끝나는 시각보다 빨라야 해요.", 400);
    }
    const sorted = [...classes].sort(
      (a, b) => TIMETABLE_DAYS.indexOf(a.day) - TIMETABLE_DAYS.indexOf(b.day) || toMin(a.start) - toMin(b.start),
    );
    saved = { classes: sorted.map((c) => ({ ...c, name: c.name.trim() })), slots: freeSlots(sorted) };
    return this.getMine();
  },

  async recognize() {
    await wait(1500);
    recognizeCount += 1;
    if (recognizeCount === 1) throw new ApiError("NOT_TIMETABLE", "시간표 이미지가 아닙니다.", 400);
    return { classes: SAMPLE.map((c) => ({ ...c })), freeSlots: freeSlots(SAMPLE) };
  },
};
