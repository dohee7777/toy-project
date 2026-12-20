import type { ChatRoom, Weekday } from "@/api/chat";

// 채팅 화면 표시용 문구 (시각은 기기 시간대 기준)
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
export const WEEKDAY_NAME: Record<Weekday, string> = {
  SUN: "일",
  MON: "월",
  TUE: "화",
  WED: "수",
  THU: "목",
  FRI: "금",
  SAT: "토",
};
export const WEEKDAY_INDEX: Record<Weekday, number> = { SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6 };

const pad = (n: number) => String(n).padStart(2, "0");
export const toDateString = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDate = (date: string) => new Date(`${date.slice(0, 10)}T00:00:00`);

// "12:30" → "오후 12:30", "09:05" → "오전 9:05"
export function clockLabel(time: string) {
  const [h, m] = time.split(":").map(Number);
  const ampm = h < 12 ? "오전" : "오후";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${ampm} ${h12}:${pad(m)}`;
}

// "2026-12-23" → "12월 23일 (수)"
export function dateLabel(date: string) {
  const d = parseDate(date);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[d.getDay()]})`;
}

export const appointmentLabel = (a: { date: string; time: string }) => `${dateLabel(a.date)} ${clockLabel(a.time)}`;

export const dDayLabel = (dDay: number) => (dDay === 0 ? "D-DAY" : dDay > 0 ? `D-${dDay}` : `D+${-dDay}`);

// 채팅 목록 오른쪽 시각: 오늘은 "오후 2:10", 어제는 "어제", 올해는 "12월 1일", 그 전은 "2025. 12. 1."
export function listTimeLabel(iso: string, now = new Date()) {
  const d = new Date(iso);
  const today = toDateString(now);
  const day = toDateString(d);
  if (day === today) return clockLabel(`${pad(d.getHours())}:${pad(d.getMinutes())}`);
  const yesterday = toDateString(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  if (day === yesterday) return "어제";
  if (d.getFullYear() === now.getFullYear()) return `${d.getMonth() + 1}월 ${d.getDate()}일`;
  return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`;
}

// 채팅방 날짜 구분선: "12월 1일", 다른 해면 "2025년 12월 1일"
export function dayDividerLabel(iso: string, now = new Date()) {
  const d = new Date(iso);
  const md = `${d.getMonth() + 1}월 ${d.getDate()}일`;
  return d.getFullYear() === now.getFullYear() ? md : `${d.getFullYear()}년 ${md}`;
}

export const sameDay = (a: string, b: string) => toDateString(new Date(a)) === toDateString(new Date(b));

// 공강 요일에 맞는 가장 가까운 날 (오늘 포함)
export function nextDateOf(day: Weekday, from = new Date()) {
  const diff = (WEEKDAY_INDEX[day] - from.getDay() + 7) % 7;
  return toDateString(new Date(from.getFullYear(), from.getMonth(), from.getDate() + diff));
}

export const weekdayOf = (date: string) => parseDate(date).getDay();

// "12:00"~"13:00" → ["12:00", "12:30"] (30분 간격 시작 시각, 끝 시각은 빼고)
export function slotStarts(start: string, end: string) {
  const toMin = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };
  const out: string[] = [];
  for (let t = toMin(start); t < toMin(end); t += 30) out.push(`${pad(Math.floor(t / 60))}:${pad(t % 60)}`);
  return out;
}

// ---- 채팅방 위쪽 상품 줄의 버튼 ----
export type RoomAction = "appointment" | "complete" | "waiting" | "return" | "select" | "review" | null;

const isRent = (room: ChatRoom) => !!room.post.methods?.includes("RENT");

// 개발 메모(1:5609) 기준
// - 나눔 글 작성자: 받을 사람을 고르기 전 [선택]
// - 약속 전: [약속 잡기] (온라인 상품은 약속 없이 [거래 완료])
// - 약속 확정(거래 진행 중): [거래 완료], 내가 이미 눌렀으면 비활성 "완료 대기"
// - 대여 중: 빌려준 사람만 [반납 확인]
// - 거래 완료·반납 완료: [후기 쓰기] (후기는 명세 ⭐ 후순위)
export function roomAction(room: ChatRoom): RoomAction {
  if (!room.canSend) return null;
  const tx = room.transaction;
  const status = tx?.status;
  if (status === "COMPLETED" || status === "RETURNED" || room.post.status === "SOLD" || room.post.status === "DONE") {
    return tx?.reviewWritten ? null : "review";
  }
  if (status === "RENTING" || (room.post.status === "RENTING" && room.transactionId)) {
    return room.myRole === "SELLER" ? "return" : null;
  }
  if (room.transactionId || room.post.isOnline) {
    const mine = room.myRole === "SELLER" ? tx?.sellerCompleted : tx?.partnerCompleted;
    return mine ? "waiting" : "complete";
  }
  if (room.post.isGiveaway && room.myRole === "SELLER") return "select";
  if (room.post.status === "RESERVED" && !room.appointment) return null;
  return isRent(room) && room.post.status === "RENTING" ? null : "appointment";
}

export const ROOM_ACTION_LABEL: Record<Exclude<RoomAction, null>, string> = {
  appointment: "약속 잡기",
  complete: "거래 완료",
  waiting: "완료 대기",
  return: "반납 확인",
  select: "선택",
  review: "후기 쓰기",
};
