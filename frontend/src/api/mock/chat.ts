// 채팅·약속·거래 목업 (EXPO_PUBLIC_USE_MOCK=true 일 때만 사용)
// 서버 명세(노션 API 명세서 6장)를 흉내 냄. WebSocket 대신 mockChatEvents 로 이벤트를 보냄
// 확인용 채팅방 (목업 계정 20250001 = 수정123, id 1)
// - 수정이A · 공학용 계산기: 약속 확정 + 학번 공개, 상대가 거래 완료를 누른 상태 → [거래 완료] 누르면 판매 완료
// - 수정이B · C언어 입문 교재(내 글): 교환 제안 받음 → [수락] 누르면 약속 잡기
// - 수정이C · 공학용 계산기 (fx-570): 약속 제안 받음 → [수락하기]·[변경 요청]
// - 수정이D · 빔 프로젝터 대여(내 글): 대여 중 → [반납 확인]
// - 수정이E · 폰트 파일: 온라인 상품 → 약속 없이 [거래 완료]
// - 수정이F · 캘리그라피 펜 세트(내 나눔 글): 3명 신청 → [선택]
// - 졸업수정·탈퇴수정: 대화 불가 (입력창 비활성)
// - 글 상세에서 [채팅하기]·[나눔 신청하기]를 누르면 그 글의 채팅방을 새로 만들거나 엶 (첫 문의)

import type {
  Appointment,
  AppointmentSuggestions,
  ChatApi,
  ChatMessage,
  ChatRole,
  ChatRoom,
  ChatRoomSummary,
  ExchangeProposal,
  PartnerStatus,
  TransactionStatus,
} from "../chat";
import type { ChatEvent } from "../chatSocket";
import { ApiError } from "../client";
import type { PostStatus } from "../posts";
import { mockPostsApi } from "./posts";
import { mockHasFreeTime } from "./timetable";

const MY_ID = 1;
const DAY = 24 * 60 * 60 * 1000;
const MIN = 60 * 1000;

type Listener = (event: ChatEvent) => void;
const listeners = new Set<Listener>();
export const mockChatEvents = {
  subscribe(l: Listener) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};
const emit = (e: ChatEvent) => listeners.forEach((l) => l(e));

function wait(ms = 300) {
  return new Promise((r) => setTimeout(r, ms));
}

const pad = (n: number) => String(n).padStart(2, "0");
const dateOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const daysLater = (n: number) => dateOf(new Date(Date.now() + n * DAY));
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

type Room = {
  room: ChatRoom;
  partner: { id: number; profileImageUrl: string | null; status: PartnerStatus; admission: string };
  messages: ChatMessage[];
  unread: number;
  meDone: boolean;
  otherDone: boolean;
  txStatus: TransactionStatus | null;
  dueDate: string | null;
};

let nextMessageId = 1000;
let nextAppointmentId = 500;
let nextRoomId = 20;
let nextTxId = 300;

const rooms: Room[] = [];

type Seed = {
  nickname: string;
  status?: PartnerStatus;
  post: { id: number; title: string; price: number | null; status: PostStatus; isGiveaway?: boolean; isOnline?: boolean; rent?: boolean };
  role: ChatRole;
  unread?: number;
  // [보낸 사람(me|partner|system), 종류, 내용, 몇 분 전]
  lines: ["me" | "partner" | "system", "TEXT" | "SYSTEM" | "IDENTITY", string, number][];
  appointment?: { status: "PROPOSED" | "ACCEPTED"; by: "me" | "partner"; inDays: number; time: string; place: { id: number; name: string } };
  proposal?: { id: number; offered: string };
  tx?: { status: TransactionStatus; partnerDone?: boolean; dueInDays?: number };
  applicants?: number;
};

const LIBRARY = { id: 2, name: "중앙도서관 앞" };

const seeds: Seed[] = [
  {
    nickname: "수정이A",
    post: { id: 100, title: "공학용 계산기", price: 15000, status: "RESERVED" },
    role: "BUYER",
    unread: 2,
    lines: [
      ["me", "TEXT", "안녕하세요, 계산기 아직 있나요?", 300],
      ["partner", "TEXT", "네 있어요!", 290],
      ["system", "IDENTITY", "수정이A · 컴퓨터공학과 · 22학번", 250],
      ["partner", "TEXT", "그때 뵐게요!", 240],
      ["system", "SYSTEM", "수정이A님이 거래 완료를 눌렀어요. 나도 누르면 완료돼요", 30],
      ["partner", "TEXT", "약속 장소 확인했어요", 20],
    ],
    appointment: { status: "ACCEPTED", by: "partner", inDays: 2, time: "12:30", place: LIBRARY },
    tx: { status: "IN_PROGRESS", partnerDone: true },
  },
  {
    nickname: "수정이B",
    post: { id: 111, title: "C언어 입문 교재", price: 8000, status: "ON_SALE" },
    role: "SELLER",
    unread: 1,
    lines: [["partner", "TEXT", "혹시 교환도 가능할까요?", 180]],
    proposal: { id: 41, offered: "자료구조 교재 (OOO 교수님)" },
  },
  {
    nickname: "수정이C",
    post: { id: 106, title: "공학용 계산기 (fx-570)", price: 10000, status: "ON_SALE" },
    role: "BUYER",
    lines: [
      ["me", "TEXT", "안녕하세요, 계산기 아직 있나요?", DAY / MIN + 60],
      ["partner", "TEXT", "네 있어요!", DAY / MIN + 50],
    ],
    appointment: { status: "PROPOSED", by: "partner", inDays: 6, time: "12:30", place: LIBRARY },
  },
  {
    nickname: "수정이D",
    post: { id: 115, title: "빔 프로젝터 대여", price: 3000, status: "RENTING", rent: true },
    role: "SELLER",
    lines: [
      ["system", "SYSTEM", "대여가 시작됐어요", DAY / MIN + 200],
      ["partner", "TEXT", "잘 쓰고 돌려드릴게요!", DAY / MIN + 190],
    ],
    tx: { status: "RENTING", dueInDays: 3 },
  },
  {
    nickname: "수정이E",
    post: { id: 114, title: "어도비 정품 공유 계정 아님, 폰트 파일", price: 3000, status: "ON_SALE", isOnline: true },
    role: "BUYER",
    lines: [
      ["system", "SYSTEM", "온라인 상품은 약속 없이 바로 거래해요", 2 * DAY / MIN],
      ["partner", "TEXT", "파일 보내 드렸어요!", 2 * DAY / MIN - 10],
      ["me", "TEXT", "받았어요 감사합니다", 2 * DAY / MIN - 20],
    ],
    tx: { status: "IN_PROGRESS" },
  },
  {
    nickname: "수정이F",
    post: { id: 101, title: "캘리그라피 펜 세트", price: 0, status: "ON_SALE", isGiveaway: true },
    role: "SELLER",
    lines: [["partner", "TEXT", "나눔 신청합니다! 내일 받으러 갈 수 있어요", 2 * DAY / MIN + 30]],
    applicants: 3,
  },
  {
    nickname: "졸업수정",
    status: "GRADUATED",
    post: { id: 105, title: "학사모 대여", price: 0, status: "AVAILABLE", rent: true },
    role: "BUYER",
    lines: [["partner", "TEXT", "감사합니다!", 3 * DAY / MIN]],
  },
  {
    nickname: "탈퇴수정",
    status: "WITHDRAWN",
    post: { id: 116, title: "경영학원론 교재", price: 9000, status: "ON_SALE" },
    role: "BUYER",
    lines: [["partner", "TEXT", "내일 공강 때 가능해요", 4 * DAY / MIN]],
  },
];

seeds.forEach((s, i) => {
  const id = i + 1;
  const partnerId = 50 + i;
  const sender = (who: "me" | "partner" | "system") => (who === "me" ? MY_ID : who === "partner" ? partnerId : null);
  const messages: ChatMessage[] = s.lines.map(([who, kind, content, minAgo]) => ({
    id: nextMessageId++,
    chatRoomId: id,
    senderId: sender(who),
    kind,
    content,
    appointment: null,
    sentAt: ago(minAgo * MIN),
  }));

  let appointment: Appointment | null = null;
  if (s.appointment) {
    const a = s.appointment;
    appointment = {
      id: nextAppointmentId++,
      date: daysLater(a.inDays),
      time: a.time,
      place: a.place,
      status: a.status,
      proposedBy: sender(a.by) as number,
      canceledBy: null,
    };
    // 약속 카드는 두 번째 메시지 뒤에 둠
    const at = Math.min(2, messages.length);
    const sentAt = messages[at - 1]?.sentAt ?? ago(60 * MIN);
    messages.splice(at, 0, {
      id: nextMessageId++,
      chatRoomId: id,
      senderId: appointment.proposedBy,
      kind: "APPOINTMENT",
      content: null,
      appointment,
      sentAt: new Date(Date.parse(sentAt) + MIN).toISOString(),
    });
  }
  if (s.proposal) {
    messages.push({
      id: nextMessageId++,
      chatRoomId: id,
      senderId: partnerId,
      kind: "EXCHANGE_PROPOSAL",
      content: null,
      appointment: null,
      proposal: { id: s.proposal.id, offeredPost: { id: 103, title: s.proposal.offered, thumbnailUrl: null }, otherItem: null, status: "PENDING" },
      sentAt: ago(179 * MIN),
    });
  }
  messages.sort((a, b) => Date.parse(a.sentAt) - Date.parse(b.sentAt) || a.id - b.id);
  // 서버처럼 메시지 id 가 보낸 순서대로 커지게 다시 매김 (앱은 id 순으로 정렬)
  const firstId = Math.min(...messages.map((m) => m.id));
  messages.forEach((m, k) => (m.id = firstId + k));

  const txId = s.tx ? nextTxId++ : null;
  const confirmed = appointment?.status === "ACCEPTED";
  rooms.push({
    room: {
      id,
      post: { ...s.post, thumbnailUrl: null, methods: s.post.rent ? ["RENT"] : ["SELL"] },
      partner: {
        id: partnerId,
        nickname: s.nickname,
        departmentBadge: s.status ? null : "컴퓨터공학과",
        admissionLabel: confirmed ? "22학번" : null,
      },
      myRole: s.role,
      appointment,
      transactionId: txId,
      transaction: null,
      applicantCount: s.applicants,
      canSend: !s.status,
    },
    partner: { id: partnerId, profileImageUrl: null, status: s.status ?? "ACTIVE", admission: "22학번" },
    messages,
    unread: s.unread ?? 0,
    meDone: false,
    otherDone: !!s.tx?.partnerDone,
    txStatus: s.tx?.status ?? null,
    dueDate: s.tx?.dueInDays != null ? daysLater(s.tx.dueInDays) : null,
  });
});

function find(id: number) {
  const r = rooms.find((x) => x.room.id === id);
  if (!r) throw new ApiError("NOT_FOUND", "채팅방을 찾을 수 없어요.", 404);
  return r;
}

function findByAppointment(appointmentId: number) {
  const r = rooms.find((x) => x.messages.some((m) => m.appointment?.id === appointmentId));
  if (!r) throw new ApiError("NOT_FOUND", "약속을 찾을 수 없어요.", 404);
  return r;
}

function findByTx(txId: number) {
  const r = rooms.find((x) => x.room.transactionId === txId);
  if (!r) throw new ApiError("NOT_FOUND", "거래를 찾을 수 없어요.", 404);
  return r;
}

function push(r: Room, m: Omit<ChatMessage, "id" | "chatRoomId" | "sentAt">) {
  const message: ChatMessage = { ...m, id: nextMessageId++, chatRoomId: r.room.id, sentAt: new Date().toISOString() };
  r.messages.push(message);
  emit({ type: "MESSAGE", message });
  return message;
}

const system = (r: Room, content: string) =>
  push(r, { senderId: null, kind: "SYSTEM", content, appointment: null });

// 약속 카드는 같은 객체를 메시지마다 들고 있어서 상태를 바꾸면 카드가 모두 바뀜
function setAppointment(r: Room, a: Appointment) {
  r.messages.forEach((m) => {
    if (m.appointment?.id === a.id) m.appointment = { ...a };
  });
  emit({ type: "APPOINTMENT_UPDATE", chatRoomId: r.room.id, appointment: { ...a } });
}

function availableStatus(r: Room): PostStatus {
  return r.room.post.methods?.includes("RENT") ? "AVAILABLE" : "ON_SALE";
}

function startTransaction(r: Room) {
  r.room.transactionId ??= nextTxId++;
  r.txStatus = "IN_PROGRESS";
  r.meDone = false;
  r.otherDone = false;
}

function preview(m: ChatMessage) {
  switch (m.kind) {
    case "IMAGE":
      return "사진을 보냈어요";
    case "APPOINTMENT":
      return "약속을 제안했어요";
    case "EXCHANGE_PROPOSAL":
      return "교환을 제안했어요";
    default:
      return m.content;
  }
}

function dDay(date: string) {
  const today = new Date(dateOf(new Date()) + "T00:00:00").getTime();
  return Math.round((new Date(date + "T00:00:00").getTime() - today) / DAY);
}

function toSummary(r: Room): ChatRoomSummary {
  const last = [...r.messages].reverse().find((m) => m.kind !== "IDENTITY");
  const a = r.room.appointment;
  return {
    id: r.room.id,
    partner: {
      nickname: r.room.partner.nickname,
      departmentBadge: r.room.partner.departmentBadge,
      profileImageUrl: r.partner.profileImageUrl,
      status: r.partner.status,
    },
    post: { id: r.room.post.id, thumbnailUrl: r.room.post.thumbnailUrl, title: r.room.post.title },
    lastMessage: last ? preview(last) : null,
    lastMessageAt: last?.sentAt ?? null,
    unreadCount: r.unread,
    appointment: a && a.status === "ACCEPTED" ? { date: a.date, time: a.time, place: a.place.name, dDay: dDay(a.date) } : null,
  };
}

function toRoom(r: Room): ChatRoom {
  return {
    ...r.room,
    post: { ...r.room.post },
    partner: { ...r.room.partner, status: r.partner.status },
    transaction:
      r.room.transactionId && r.txStatus
        ? {
            id: r.room.transactionId,
            status: r.txStatus,
            // 내 쪽 완료 여부는 역할에 따라 seller/partner 중 하나
            sellerCompleted: r.room.myRole === "SELLER" ? r.meDone : r.otherDone,
            partnerCompleted: r.room.myRole === "SELLER" ? r.otherDone : r.meDone,
            dueDate: r.dueDate,
          }
        : null,
  };
}

// 내가 누른 완료 여부 (역할과 상관없이 "나")
function myDone(r: Room) {
  return r.meDone;
}

export const mockChatApi: ChatApi = {
  async getRooms() {
    await wait();
    const items = rooms
      .map(toSummary)
      .sort((a, b) => Date.parse(b.lastMessageAt ?? "0") - Date.parse(a.lastMessageAt ?? "0"));
    return { items, nextCursor: null };
  },

  async openRoom(postId) {
    await wait();
    const existing = rooms.find((r) => r.room.post.id === postId);
    if (existing) return { chatRoomId: existing.room.id };
    const post = await mockPostsApi.getPost(postId);
    const author = post.author ?? { id: 0, nickname: "알 수 없음", departmentBadge: null };
    if (post.isMine) throw new ApiError("INVALID_INPUT", "내 글에는 채팅할 수 없어요.", 400);
    const id = nextRoomId++;
    rooms.push({
      room: {
        id,
        post: {
          id: post.id,
          thumbnailUrl: post.imageUrls[0] ?? null,
          title: post.title,
          price: post.price,
          status: post.status,
          isGiveaway: post.isGiveaway,
          isOnline: post.isOnline,
          methods: post.methods,
        },
        partner: { id: author.id, nickname: author.nickname, departmentBadge: author.departmentBadge, admissionLabel: null },
        myRole: post.direction === "REQUEST" ? "SELLER" : "BUYER",
        appointment: null,
        transactionId: null,
        transaction: null,
        canSend: true,
      },
      partner: { id: author.id, profileImageUrl: null, status: "ACTIVE", admission: "24학번" },
      messages: [],
      unread: 0,
      meDone: false,
      otherDone: false,
      txStatus: null,
      dueDate: null,
    });
    return { chatRoomId: id };
  },

  async leaveRoom(id) {
    await wait();
    const i = rooms.findIndex((r) => r.room.id === id);
    if (i >= 0) rooms.splice(i, 1);
  },

  async getRoom(id) {
    await wait();
    return toRoom(find(id));
  },

  async getMessages(id, before, size = 30) {
    await wait();
    const all = find(id).messages;
    const end = before ? all.findIndex((m) => m.id === before) : all.length;
    const upto = end < 0 ? all.length : end;
    return { items: all.slice(Math.max(0, upto - size), upto).map((m) => ({ ...m })) };
  },

  async markRead(id) {
    find(id).unread = 0;
  },

  async selectRecipient(id) {
    await wait();
    const r = find(id);
    if (r.room.myRole !== "SELLER" || !r.room.post.isGiveaway) throw new ApiError("FORBIDDEN", "나눔 글 작성자만 고를 수 있어요.", 403);
    r.room.post.status = "RESERVED";
    startTransaction(r);
    system(r, `${r.room.partner.nickname}님에게 나눔하기로 했어요`);
  },

  async completeTransaction(txId) {
    await wait();
    const r = findByTx(txId);
    if (myDone(r)) return;
    r.meDone = true;
    if (!r.otherDone) {
      system(r, "거래 완료를 눌렀어요. 상대도 누르면 완료돼요");
      return;
    }
    if (r.room.post.methods?.includes("RENT")) {
      r.txStatus = "RENTING";
      r.room.post.status = "RENTING";
      r.dueDate = daysLater(3);
      system(r, "대여가 시작됐어요");
    } else {
      r.txStatus = "COMPLETED";
      r.room.post.status = "SOLD";
      system(r, "거래가 완료됐어요");
    }
  },

  async confirmReturn(txId) {
    await wait();
    const r = findByTx(txId);
    if (r.room.myRole !== "SELLER") throw new ApiError("FORBIDDEN", "빌려준 사람만 반납을 확인할 수 있어요.", 403);
    r.txStatus = "RETURNED";
    r.room.post.status = "AVAILABLE";
    system(r, "반납이 확인됐어요");
  },

  async getSuggestions(id) {
    await wait();
    const r = find(id);
    const { items } = await mockPostsApi.getPlaces("SUJEONG");
    const result: AppointmentSuggestions = {
      // 수정이C 방은 내 공강이 없는 상태 (공강 미등록 안내 확인용). 공강 시간표(TT-01)를 저장하면 등록된 상태로 바뀜
      myFreeTimeRegistered: r.room.id !== 3 || mockHasFreeTime(),
      freeSlots:
        r.room.id === 3 && !mockHasFreeTime()
          ? []
          : [
              { day: "WED", start: "12:00", end: "13:00" },
              { day: "THU", start: "15:00", end: "16:30" },
              { day: "FRI", start: "10:30", end: "12:00" },
            ],
      places: items.map((p) => ({ id: p.id, name: p.name, campus: p.campus })),
    };
    return result;
  },

  async proposeAppointment(id, body) {
    await wait();
    const r = find(id);
    const { items } = await mockPostsApi.getPlaces();
    const place = items.find((p) => p.id === body.placeId);
    if (!place) throw new ApiError("INVALID_INPUT", "장소를 골라 주세요.", 400);
    const appointment: Appointment = {
      id: nextAppointmentId++,
      date: body.date,
      time: body.time,
      place: { id: place.id, name: place.name },
      status: "PROPOSED",
      proposedBy: MY_ID,
      canceledBy: null,
    };
    push(r, { senderId: MY_ID, kind: "APPOINTMENT", content: null, appointment });
  },

  async updateAppointment(appointmentId, body) {
    await wait();
    const r = findByAppointment(appointmentId);
    const current = r.messages.find((m) => m.appointment?.id === appointmentId)!.appointment!;
    if (body.action === "ACCEPT") {
      const accepted = { ...current, status: "ACCEPTED" as const };
      setAppointment(r, accepted);
      r.room.appointment = accepted;
      r.room.post.status = "RESERVED";
      r.room.partner.admissionLabel = r.partner.admission;
      startTransaction(r);
      push(r, {
        senderId: null,
        kind: "IDENTITY",
        content: [r.room.partner.nickname, r.room.partner.departmentBadge, r.partner.admission].filter(Boolean).join(" · "),
        appointment: null,
      });
    } else if (body.action === "CANCEL" || body.action === "CANCEL_ACCEPT") {
      const by = body.action === "CANCEL" ? MY_ID : (current.cancelRequestedBy ?? MY_ID);
      const canceled = { ...current, status: "CANCELED" as const, canceledBy: by, cancelRequestedBy: null };
      setAppointment(r, canceled);
      r.room.appointment = null;
      r.room.partner.admissionLabel = null;
      r.room.post.status = availableStatus(r);
      r.txStatus = null;
      r.room.transactionId = null;
      system(r, body.action === "CANCEL" ? "약속이 취소됐어요" : "약속이 합의로 취소됐어요");
    } else if (body.action === "CANCEL_REQUEST") {
      // 목업: 상대 응답 없이 요청 중 상태로 둠
      const next = { ...current, cancelRequestedBy: MY_ID };
      setAppointment(r, next);
      r.room.appointment = next;
      system(r, "약속 취소를 요청했어요");
    } else if (body.action === "CANCEL_REJECT") {
      const next = { ...current, cancelRequestedBy: null };
      setAppointment(r, next);
      r.room.appointment = next;
      system(r, "약속 취소 요청이 거절됐어요. 약속은 그대로예요");
    } else {
      setAppointment(r, { ...current, status: "CHANGE_REQUESTED" });
      const { items } = await mockPostsApi.getPlaces();
      const place = items.find((p) => p.id === body.placeId) ?? current.place;
      push(r, {
        senderId: MY_ID,
        kind: "APPOINTMENT",
        content: null,
        appointment: {
          id: nextAppointmentId++,
          date: body.date,
          time: body.time,
          place: { id: place.id, name: place.name },
          status: "PROPOSED",
          proposedBy: MY_ID,
          canceledBy: null,
        },
      });
    }
  },

  async respondExchange(proposalId, action) {
    await wait();
    const r = rooms.find((x) => x.messages.some((m) => m.proposal?.id === proposalId));
    if (!r) throw new ApiError("NOT_FOUND", "교환 제안을 찾을 수 없어요.", 404);
    const status = action === "ACCEPT" ? "ACCEPTED" : "REJECTED";
    r.messages.forEach((m) => {
      if (m.proposal?.id === proposalId) m.proposal = { ...m.proposal, status };
    });
    system(r, action === "ACCEPT" ? "교환 제안을 수락했어요. 약속을 잡아 보세요" : "교환 제안을 거절했어요");
  },

  async sendMock(chatRoomId, kind, content) {
    await wait(150);
    push(find(chatRoomId), { senderId: MY_ID, kind, content, appointment: null });
  },
};

// 교환 제안 보내기 목업 (POST /posts/{id}/exchange-proposals, mock/exchange.ts 에서 사용)
// 서버처럼 채팅방을 만들거나 열고 교환 제안 카드 메시지를 보냄
let nextProposalId = 60;
export async function mockSendExchangeProposal(
  postId: number,
  offered: { offeredPost: ExchangeProposal["offeredPost"]; otherItem: string | null },
) {
  const { chatRoomId } = await mockChatApi.openRoom(postId);
  const r = find(chatRoomId);
  const pending = r.messages.some((m) => m.proposal?.status === "PENDING" && m.senderId === MY_ID);
  if (pending) throw new ApiError("ALREADY_EXISTS", "이미 보낸 교환 제안이 있어요.", 409);
  const proposalId = nextProposalId++;
  push(r, {
    senderId: MY_ID,
    kind: "EXCHANGE_PROPOSAL",
    content: null,
    appointment: null,
    proposal: { id: proposalId, ...offered, status: "PENDING" },
  });
  return { proposalId, chatRoomId };
}
