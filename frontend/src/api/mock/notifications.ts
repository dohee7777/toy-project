// 알림 목업 (EXPO_PUBLIC_USE_MOCK=true 일 때만 사용)
// - Figma NT-01 예시와 같은 알림 + 교환 제안·거래 상태 알림. 오늘 2개는 안 읽음
// - 이동 대상은 다른 목업과 맞춤: 글 106·127·121(mock/posts.ts), 채팅방 2·3(mock/chat.ts), 거래 301
// - 홈 종 빨간 점(새 알림 수)도 여기 안 읽은 수를 씀

import type { AppNotification, NotificationsApi } from "../notifications";

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const now = Date.now();
const ago = (ms: number) => new Date(now - ms).toISOString();

// 하루 이상 지난 알림은 그날 오전 10시로 맞춤 (자정 근처에 켜도 "오늘/이전"이 예시대로 나뉘게)
const daysAgo = (days: number) => {
  const d = new Date(now - days * DAY);
  d.setHours(10, 0, 0, 0);
  return d.toISOString();
};
// 오늘 알림이 자정을 넘어 어제로 가지 않게
const todayAgo = (ms: number) => {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  return ago(Math.min(ms, now - start.getTime()));
};

let items: AppNotification[] = [
  { id: 12, type: "KEYWORD", title: '찾던 "공학용 계산기" 글이 올라왔어요', content: null, targetType: "POST", targetId: 106, isRead: false, createdAt: todayAgo(10 * MIN) },
  { id: 11, type: "APPOINTMENT", title: "수정이C님이 약속을 제안했어요", content: null, targetType: "CHAT_ROOM", targetId: 3, isRead: false, createdAt: todayAgo(HOUR) },
  { id: 10, type: "DEADLINE", title: '"자취 의자" 처분 기한이 2일 남았어요', content: null, targetType: "POST", targetId: 127, isRead: true, createdAt: todayAgo(3 * HOUR) },
  { id: 14, type: "REPORT_RESULT", title: "신고한 내용의 처리가 끝났어요", content: "운영 원칙에 따라 조치했어요", targetType: "REPORT", targetId: 1, isRead: true, createdAt: daysAgo(1) },
  { id: 13, type: "STATUS", title: "수정이A님이 후기를 남겼어요", content: null, targetType: "REVIEW", targetId: null, isRead: true, createdAt: daysAgo(1) },
  { id: 9, type: "RETURN_DUE", title: '빌린 "학사모" 반납일이 내일이에요', content: null, targetType: "TRANSACTION", targetId: 301, isRead: true, createdAt: daysAgo(1) },
  { id: 8, type: "EXCHANGE", title: "수정이B님이 교환을 제안했어요", content: null, targetType: "CHAT_ROOM", targetId: 2, isRead: true, createdAt: daysAgo(1) },
  { id: 7, type: "MATCH", title: "구해요 글과 맞는 물건이 올라왔어요", content: null, targetType: "POST", targetId: 121, isRead: true, createdAt: daysAgo(2) },
  { id: 6, type: "SEMESTER_TIMETABLE", title: "새 학기 시간표로 공강 시간을 바꿔 주세요", content: null, targetType: "TIMETABLE", targetId: null, isRead: true, createdAt: daysAgo(2) },
  { id: 5, type: "REVERIFY", title: "재인증 기간이 시작됐어요", content: null, targetType: "REVERIFY", targetId: null, isRead: true, createdAt: daysAgo(3) },
  { id: 4, type: "STATUS", title: '"노트북 거치대" 거래가 완료됐어요', content: null, targetType: "POST", targetId: 110, isRead: true, createdAt: daysAgo(5) },
  { id: 3, type: "APPOINTMENT", title: "수정이A님이 약속을 수락했어요", content: null, targetType: "CHAT_ROOM", targetId: 1, isRead: true, createdAt: daysAgo(6) },
  { id: 2, type: "MATCH", title: '"C언어 입문 교재"를 찾는 구해요 글이 있어요', content: null, targetType: "POST", targetId: 111, isRead: true, createdAt: daysAgo(12) },
  { id: 1, type: "REPORT_RESULT", title: "신고한 내용의 처리 결과가 나왔어요", content: null, targetType: null, targetId: null, isRead: true, createdAt: daysAgo(20) },
];

const wait = (ms = 300) => new Promise((r) => setTimeout(r, ms));

export const mockUnreadNotificationCount = () => items.filter((n) => !n.isRead).length;

export const mockNotificationsApi: NotificationsApi = {
  async getList(cursor, size = 20) {
    await wait();
    const start = Number(cursor ?? 0);
    const page = items.slice(start, start + size).map((n) => ({ ...n }));
    return { items: page, nextCursor: start + size < items.length ? String(start + size) : null };
  },

  async markRead(id) {
    await wait(100);
    items = items.map((n) => (n.id === id ? { ...n, isRead: true } : n));
    return null;
  },

  async markAllRead() {
    await wait(100);
    items = items.map((n) => ({ ...n, isRead: true }));
    return null;
  },

  async registerPushToken() {
    return { registered: true };
  },
};
