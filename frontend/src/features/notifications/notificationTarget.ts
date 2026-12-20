import type { Href } from "expo-router";

import type { AppNotification } from "@/api/notifications";

// 알림을 누르면 갈 화면 (알림 목록 NT-01, 푸시 알림 누름에서 같이 씀). 갈 곳이 없으면 null
export function notificationHref(n: Pick<AppNotification, "type" | "targetType" | "targetId">): Href | null {
  const id = n.targetId != null ? String(n.targetId) : null;
  switch (n.targetType) {
    case "POST":
      return id ? { pathname: "/posts/[id]", params: { id } } : null;
    case "CHAT_ROOM":
      return id ? { pathname: "/chats/[id]", params: { id } } : null;
    case "TIMETABLE":
      return "/timetable";
    case "TRANSACTION":
      // 반납일 알림은 대여 탭으로
      return n.type === "RETURN_DUE" ? { pathname: "/my/transactions", params: { tab: "RENT" } } : "/my/transactions";
    case "REVERIFY":
      return "/reverify";
    case "REVIEW":
      return "/my/reviews";
    case "REPORT":
      // 신고 결과 알림 (BE #51): targetId = 신고 id → RP-02
      return id ? { pathname: "/reports/[id]", params: { id } } : "/reports";
    default:
      return null;
  }
}
