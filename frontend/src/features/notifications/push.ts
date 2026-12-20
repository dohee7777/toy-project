import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { router, type Href } from "expo-router";
import { useEffect } from "react";
import { Platform } from "react-native";

import { notificationsApi, type NotificationTargetType, type NotificationType } from "@/api/notifications";

import { notificationHref } from "./notificationTarget";

// ⭐ 푸시 알림 (BE #52)
// - 로그인하면 알림 권한을 받고 Expo 푸시 토큰을 POST /users/me/push-token 으로 보냄 (로그아웃·탈퇴하면 서버가 지움)
// - 푸시를 누르면 data.kind 로 이동: NOTIFICATION → 알림 목록과 같은 곳, CHAT → 채팅방
// - 웹·시뮬레이터·Expo Go 처럼 토큰을 못 받는 환경은 조용히 넘어감 (개발 빌드·스토어 빌드에서만 동작)
// - 토큰 발급에 EAS projectId 가 필요함 (app.json extra.eas.projectId, EAS 설정 후 생김)

// 앱을 보고 있을 때 온 푸시도 위에 띄움 (소리 없이)
if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

type PushData =
  | {
      kind: "NOTIFICATION";
      notificationId?: number;
      type: NotificationType;
      targetType: NotificationTargetType | null;
      targetId: number | null;
    }
  | { kind: "CHAT"; chatRoomId: number; messageId?: number };

export function pushHref(data: unknown): Href | null {
  const d = data as Partial<PushData> | null;
  if (!d || typeof d !== "object") return null;
  if (d.kind === "CHAT" && d.chatRoomId != null) {
    return { pathname: "/chats/[id]", params: { id: String(d.chatRoomId) } };
  }
  if (d.kind === "NOTIFICATION") {
    const n = d as Extract<PushData, { kind: "NOTIFICATION" }>;
    if (n.notificationId != null) notificationsApi.markRead(n.notificationId).catch(() => {});
    return notificationHref({ type: n.type, targetType: n.targetType ?? null, targetId: n.targetId ?? null });
  }
  return null;
}

async function registerPush() {
  if (Platform.OS === "web" || !Device.isDevice) return;
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "기본",
      importance: AndroidImportance.DEFAULT,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted;
  if (!granted) return;
  const projectId: string | undefined =
    Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId ?? undefined;
  const { data: token } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
  await notificationsApi.registerPushToken(token);
}

// 로그인한 동안 (탭 화면 묶음에서) 호출
export function usePushNotifications(signedIn: boolean) {
  useEffect(() => {
    if (!signedIn) return;
    registerPush().catch(() => {});
  }, [signedIn]);

  useEffect(() => {
    if (!signedIn || Platform.OS === "web") return;
    const go = (response: Notifications.NotificationResponse | null) => {
      const href = response ? pushHref(response.notification.request.content.data) : null;
      if (href) router.push(href);
    };
    // 앱이 꺼진 상태에서 푸시를 눌러 켠 경우
    const last = Notifications.getLastNotificationResponse();
    if (last) {
      go(last);
      Notifications.clearLastNotificationResponse();
    }
    const sub = Notifications.addNotificationResponseReceivedListener(go);
    return () => sub.remove();
  }, [signedIn]);
}
