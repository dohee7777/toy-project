// 채팅·약속·거래 API (노션 API 명세서 6장, 교환 제안 수락·거절은 5장)
// EXPO_PUBLIC_USE_MOCK=true 이면 서버 대신 src/api/mock/chat.ts 사용
// 실시간 메시지는 WebSocket (src/api/chatSocket.ts)
// 명세에 없어 앱이 임시로 기대하는 값은 "BE 확인 필요" 로 표시 (값이 없으면 화면은 기본 동작으로 처리)

import { USE_MOCK } from "./auth";
import { api } from "./client";
import { mockChatApi } from "./mock/chat";
import type { Method, Page, PostStatus } from "./posts";

export type PartnerStatus = "ACTIVE" | "WITHDRAWN" | "GRADUATED";
export type ChatRole = "SELLER" | "BUYER";
export type MessageKind = "TEXT" | "IMAGE" | "APPOINTMENT" | "EXCHANGE_PROPOSAL" | "SYSTEM" | "IDENTITY";
export type AppointmentStatus = "PROPOSED" | "ACCEPTED" | "CHANGE_REQUESTED" | "CANCELED";
export type ProposalStatus = "PENDING" | "ACCEPTED" | "REJECTED";
export type TransactionStatus = "IN_PROGRESS" | "COMPLETED" | "RENTING" | "RETURNED" | "CANCELED";
export type Weekday = "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT" | "SUN";

// 날짜 "2026-12-23", 시각 "12:30"
export type Appointment = {
  id: number;
  date: string;
  time: string;
  place: { id: number; name: string };
  status: AppointmentStatus;
  proposedBy: number;
  canceledBy: number | null;
};

export type ExchangeProposal = {
  id: number;
  offeredPost: { id: number; title: string; thumbnailUrl: string | null } | null;
  otherItem: string | null;
  status: ProposalStatus;
};

export type ChatMessage = {
  id: number;
  chatRoomId: number;
  senderId: number | null;
  kind: MessageKind;
  content: string | null;
  appointment: Appointment | null;
  proposal?: ExchangeProposal | null;
  sentAt: string;
};

// 채팅 목록 (GET /chat-rooms 의 items)
export type ChatRoomSummary = {
  id: number;
  partner: { nickname: string; departmentBadge: string | null; profileImageUrl: string | null; status: PartnerStatus };
  post: { id: number; thumbnailUrl: string | null; title: string };
  lastMessage: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
  // 확정된 약속만. place 는 장소 이름
  appointment: { date: string; time: string; place: string; dDay: number } | null;
};

// 채팅방 정보 (GET /chat-rooms/{id})
export type ChatRoom = {
  id: number;
  post: {
    id: number; // BE 확인 필요: 상품 줄을 눌러 글 상세로 갈 때 사용
    thumbnailUrl: string | null;
    title: string;
    price: number | null;
    status: PostStatus;
    isGiveaway?: boolean; // BE 확인 필요: [선택] 버튼·"나눔" 표시
    isOnline?: boolean; // BE 확인 필요: 약속 없이 [거래 완료]
    methods?: Method[]; // BE 확인 필요: 대여 글 구분
  };
  partner: {
    id?: number;
    nickname: string;
    departmentBadge: string | null;
    admissionLabel: string | null;
    status?: PartnerStatus; // BE 확인 필요: 대화 불가 안내 문구(졸업 / 탈퇴·차단) 구분
  };
  myRole: ChatRole;
  appointment: Appointment | null;
  transactionId: number | null;
  // BE 확인 필요: 거래 완료를 누가 눌렀는지·반납 예정일 (버튼 상태)
  transaction?: {
    id: number;
    status: TransactionStatus;
    sellerCompleted: boolean;
    partnerCompleted: boolean;
    dueDate: string | null;
  } | null;
  // BE 확인 필요: 나눔 글에 신청한 채팅방 수 (2명 이상이면 안내 배너)
  applicantCount?: number;
  canSend: boolean;
};

export type FreeSlot = { day: Weekday; start: string; end: string };

export type AppointmentSuggestions = {
  freeSlots: FreeSlot[];
  myFreeTimeRegistered: boolean;
  places: { id: number; name: string; campus: string }[];
};

export type AppointmentAction =
  | { action: "ACCEPT" }
  | { action: "CANCEL" }
  | { action: "CHANGE_REQUESTED"; date: string; time: string; placeId: number };

export type ChatApi = {
  getRooms(cursor?: string | null): Promise<Page<ChatRoomSummary>>;
  // BE 확인 필요: 응답 형식이 명세에 없어 { chatRoomId } 로 가정
  openRoom(postId: number): Promise<{ chatRoomId: number }>;
  leaveRoom(id: number): Promise<void>;
  getRoom(id: number): Promise<ChatRoom>;
  getMessages(id: number, before?: number | null, size?: number): Promise<{ items: ChatMessage[] }>;
  markRead(id: number, lastMessageId: number): Promise<void>;
  selectRecipient(id: number): Promise<void>;
  completeTransaction(transactionId: number): Promise<void>;
  confirmReturn(transactionId: number): Promise<void>;
  getSuggestions(id: number): Promise<AppointmentSuggestions>;
  proposeAppointment(id: number, body: { date: string; time: string; placeId: number }): Promise<void>;
  updateAppointment(appointmentId: number, body: AppointmentAction): Promise<void>;
  respondExchange(proposalId: number, action: "ACCEPT" | "REJECT"): Promise<void>;
  // 목업 전용: 서버에서는 WebSocket 으로 보냄
  sendMock?(chatRoomId: number, kind: "TEXT" | "IMAGE", content: string): Promise<void>;
};

const realChatApi: ChatApi = {
  getRooms: (cursor) => api.get("/chat-rooms", { cursor, size: 20 }),
  openRoom: (postId) => api.post("/chat-rooms", { postId }),
  leaveRoom: (id) => api.delete(`/chat-rooms/${id}`),
  getRoom: (id) => api.get(`/chat-rooms/${id}`),
  getMessages: (id, before, size = 30) => api.get(`/chat-rooms/${id}/messages`, { before, size }),
  markRead: (id, lastMessageId) => api.patch(`/chat-rooms/${id}/read`, { lastMessageId }),
  selectRecipient: (id) => api.post(`/chat-rooms/${id}/select-recipient`),
  completeTransaction: (transactionId) => api.post(`/transactions/${transactionId}/complete`),
  confirmReturn: (transactionId) => api.post(`/transactions/${transactionId}/return`),
  getSuggestions: (id) => api.get(`/chat-rooms/${id}/appointment-suggestions`),
  proposeAppointment: (id, body) => api.post(`/chat-rooms/${id}/appointments`, body),
  updateAppointment: (appointmentId, body) => api.patch(`/appointments/${appointmentId}`, body),
  respondExchange: (proposalId, action) => api.patch(`/exchange-proposals/${proposalId}`, { action }),
};

export const chatApi: ChatApi = USE_MOCK ? mockChatApi : realChatApi;
