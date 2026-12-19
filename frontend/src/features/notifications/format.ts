import type { NotificationType } from "@/api/notifications";
import AlertIcon from "@/assets/icons/alert.svg";
import BellIcon from "@/assets/icons/bell.svg";
import BoxIcon from "@/assets/icons/box.svg";
import CalendarIcon from "@/assets/icons/calendar.svg";
import ClockIcon from "@/assets/icons/clock.svg";
import InfoIcon from "@/assets/icons/info.svg";
import SparkleIcon from "@/assets/icons/sparkle.svg";
import SwapIcon from "@/assets/icons/swap.svg";
import UserIcon from "@/assets/icons/user.svg";

// 알림 종류별 아이콘·이름 (Figma NT-01 예시 기준, 예시에 없는 교환·거래 상태·신고 결과는 비슷한 아이콘)
export const NOTIFICATION_KIND: Record<NotificationType, { label: string; icon: typeof BellIcon }> = {
  KEYWORD: { label: "키워드", icon: BellIcon },
  APPOINTMENT: { label: "약속", icon: CalendarIcon },
  DEADLINE: { label: "처분 기한", icon: ClockIcon },
  RETURN_DUE: { label: "반납", icon: AlertIcon },
  MATCH: { label: "매칭", icon: SparkleIcon },
  SEMESTER_TIMETABLE: { label: "공강", icon: CalendarIcon },
  REVERIFY: { label: "재인증", icon: UserIcon },
  EXCHANGE: { label: "교환", icon: SwapIcon },
  STATUS: { label: "거래", icon: BoxIcon },
  REPORT_RESULT: { label: "신고", icon: InfoIcon },
};

const MIN = 60 * 1000;
const HOUR = 60 * MIN;

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

// 오늘(기기 날짜 기준) 받은 알림인지. "오늘/이전" 묶음에 사용
export const isToday = (iso: string, now = new Date()) => startOfDay(new Date(iso)) === startOfDay(now);

// "방금 전" · "10분 전" · "3시간 전"(오늘) · "어제" · "2일 전"(7일 안) · "2월 23일" · "2025. 12. 1."
export function relativeTimeLabel(iso: string, now = new Date()) {
  const d = new Date(iso);
  const diff = now.getTime() - d.getTime();
  if (diff < MIN) return "방금 전";
  if (diff < HOUR) return `${Math.floor(diff / MIN)}분 전`;
  const days = Math.round((startOfDay(now) - startOfDay(d)) / (24 * HOUR));
  if (days <= 0) return `${Math.floor(diff / HOUR)}시간 전`;
  if (days === 1) return "어제";
  if (days < 7) return `${days}일 전`;
  if (d.getFullYear() === now.getFullYear()) return `${d.getMonth() + 1}월 ${d.getDate()}일`;
  return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`;
}
