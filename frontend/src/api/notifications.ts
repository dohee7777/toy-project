// 알림 API (노션 API 명세서 8장, NT-01). 새 알림 수(종 빨간 점)는 posts.ts 의 getUnreadNotificationCount
// 목업 스위치(src/api/mockFlags.ts)가 notifications 이면 서버 대신 src/api/mock/notifications.ts 사용
// - 서버에 아직 알림 API 없음 → 열리기 전까지는 목업으로 확인
// - "오늘/이전" 구분은 앱이 createdAt 으로 처리

import { isMock } from "./mockFlags";
import { api } from "./client";
import { mockNotificationsApi } from "./mock/notifications";

// ⭐ KEYWORD·DEADLINE·REPORT_RESULT 는 후순위 기능이지만 오면 그대로 보여 줌
export type NotificationType =
  | "MATCH"
  | "APPOINTMENT"
  | "EXCHANGE"
  | "STATUS"
  | "RETURN_DUE"
  | "SEMESTER_TIMETABLE"
  | "REVERIFY"
  | "KEYWORD"
  | "DEADLINE"
  | "REPORT_RESULT";

// 누르면 이동할 화면. TIMETABLE·REVERIFY 는 targetId 없음(null)
export type NotificationTargetType = "POST" | "CHAT_ROOM" | "TRANSACTION" | "TIMETABLE" | "REVERIFY";

export type AppNotification = {
  id: number;
  type: NotificationType;
  title: string;
  content: string | null;
  targetType: NotificationTargetType | null;
  targetId: number | null;
  isRead: boolean;
  createdAt: string;
};

export type NotificationPage = { items: AppNotification[]; nextCursor: string | null };

export type NotificationsApi = {
  getList(cursor: string | null, size?: number): Promise<NotificationPage>;
  markRead(id: number): Promise<unknown>;
  markAllRead(): Promise<unknown>;
};

const realNotificationsApi: NotificationsApi = {
  getList: (cursor, size = 20) => api.get("/notifications", { cursor: cursor ?? undefined, size }),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch("/notifications/read-all"),
};

export const notificationsApi: NotificationsApi = isMock("notifications") ? mockNotificationsApi : realNotificationsApi;
