// 알림 API (노션 API 명세서 8장, NT-01). 새 알림 수(종 빨간 점)는 posts.ts 의 getUnreadNotificationCount
// 목업 스위치(src/api/mockFlags.ts)가 notifications 이면 서버 대신 src/api/mock/notifications.ts 사용
// - 서버에 열림 (BE #41). 새 알림은 WebSocket NOTIFICATION 이벤트로도 옴 (chatSocket.ts)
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

// 누르면 이동할 화면 (features/notifications/notificationTarget.ts). TIMETABLE·REVERIFY·REVIEW 는 targetId 없음(null)
// REVIEW: 후기 받음 알림(BE #43) → MY-06 받은 후기 / REPORT: 신고 결과 알림(BE #51), targetId = 신고 id → RP-02
export type NotificationTargetType =
  | "POST"
  | "CHAT_ROOM"
  | "TRANSACTION"
  | "TIMETABLE"
  | "REVERIFY"
  | "REVIEW"
  | "REPORT";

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
  // ⭐ 푸시 토큰 등록 (BE #52). Expo 푸시 토큰(ExponentPushToken[...])만, 한 사람당 마지막 기기 하나
  registerPushToken(token: string): Promise<unknown>;
};

const realNotificationsApi: NotificationsApi = {
  getList: (cursor, size = 20) => api.get("/notifications", { cursor: cursor ?? undefined, size }),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch("/notifications/read-all"),
  registerPushToken: (token) => api.post("/users/me/push-token", { token }),
};

export const notificationsApi: NotificationsApi = isMock("notifications") ? mockNotificationsApi : realNotificationsApi;
