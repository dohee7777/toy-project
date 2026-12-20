// 채팅 실시간 연결 (노션 API 명세서 6장 WebSocket: 순수 WebSocket, JSON)
// - 주소: EXPO_PUBLIC_WS_URL 이 있으면 그 값, 없으면 EXPO_PUBLIC_API_URL 에서 만듦
//   https://(주소)/api → wss://(주소)/ws/chat?token={accessToken}
// - 구독이 하나라도 있으면 연결을 열고, 끊기면 3초 뒤 다시 연결. 구독이 없으면 닫음
//   로그인 뒤 탭 화면((tabs)/_layout)이 계속 구독하고 있어서 채팅 화면 밖에서도 알림(NOTIFICATION)을 받음
// - 목업 모드에서는 연결하지 않고 src/api/mock/chat.ts 의 이벤트를 그대로 받음

import { isMock } from "./mockFlags";
import type { Appointment, ChatMessage, ExchangeProposal } from "./chat";
import { chatApi } from "./chat";
import { getAccessToken } from "./client";
import { mockChatEvents } from "./mock/chat";
import type { AppNotification } from "./notifications";

export type ChatEvent =
  | { type: "MESSAGE"; message: ChatMessage }
  | { type: "READ_ACK"; chatRoomId: number; lastMessageId: number }
  | { type: "APPOINTMENT_UPDATE"; chatRoomId: number; appointment: Appointment }
  | { type: "EXCHANGE_PROPOSAL_UPDATE"; chatRoomId: number; proposal: ExchangeProposal }
  // 새 알림 (종 빨간 점)
  | { type: "NOTIFICATION"; notification: AppNotification }
  // 보낸 SEND·READ 가 실패하면 보낸 사람에게만 옴. code 는 REST 오류 코드와 같음
  | { type: "ERROR"; code: string; message: string };

type Listener = (event: ChatEvent) => void;

const RECONNECT_MS = 3000;

function socketUrl() {
  const explicit = process.env.EXPO_PUBLIC_WS_URL;
  if (explicit) return explicit.replace(/\/+$/, "");
  const api = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
  if (!api) return null;
  return `${api.replace(/^http/, "ws").replace(/\/api$/, "")}/ws/chat`;
}

const listeners = new Set<Listener>();
let socket: WebSocket | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

function emit(event: ChatEvent) {
  listeners.forEach((l) => l(event));
}

function connect() {
  const url = socketUrl();
  const token = getAccessToken();
  if (!url || !token || socket) return;

  const ws = new WebSocket(`${url}?token=${encodeURIComponent(token)}`);
  socket = ws;
  ws.onmessage = (e) => {
    try {
      const data = JSON.parse(String(e.data)) as ChatEvent;
      if (data && typeof data.type === "string") emit(data);
    } catch {
      // 알 수 없는 형식은 무시
    }
  };
  ws.onclose = () => {
    if (socket === ws) socket = null;
    if (listeners.size > 0 && !retryTimer) {
      retryTimer = setTimeout(() => {
        retryTimer = null;
        if (listeners.size > 0) connect();
      }, RECONNECT_MS);
    }
  };
  ws.onerror = () => ws.close();
}

function disconnect() {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  const ws = socket;
  socket = null;
  ws?.close();
}

function sendRaw(payload: object) {
  if (!socket || socket.readyState !== WebSocket.OPEN) return false;
  socket.send(JSON.stringify(payload));
  return true;
}

export const chatSocket = {
  subscribe(listener: Listener) {
    listeners.add(listener);
    const offMock = isMock("chat") ? mockChatEvents.subscribe(listener) : null;
    if (!isMock("chat")) connect();
    return () => {
      listeners.delete(listener);
      offMock?.();
      if (!isMock("chat") && listeners.size === 0) disconnect();
    };
  },

  // 보내기에 성공하면 서버가 MESSAGE 이벤트로 돌려줌. 연결이 없으면 false
  async send(chatRoomId: number, kind: "TEXT" | "IMAGE", content: string) {
    if (isMock("chat")) {
      await chatApi.sendMock?.(chatRoomId, kind, content);
      return true;
    }
    if (!socket) connect();
    return sendRaw({ type: "SEND", chatRoomId, kind, content });
  },

  // 웹소켓이 없으면 REST 로 읽음 처리
  read(chatRoomId: number, lastMessageId: number) {
    if (!isMock("chat") && sendRaw({ type: "READ", chatRoomId, lastMessageId })) return;
    chatApi.markRead(chatRoomId, lastMessageId).catch(() => {});
  },
};
