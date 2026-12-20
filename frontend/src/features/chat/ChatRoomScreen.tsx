import * as ImagePicker from "expo-image-picker";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { chatApi, type Appointment, type ChatMessage, type ChatRoom, type ExchangeProposal } from "@/api/chat";
import { chatSocket } from "@/api/chatSocket";
import { ApiError } from "@/api/client";
import { uploadImages } from "@/api/upload";
import BackIcon from "@/assets/icons/back.svg";
import InfoIcon from "@/assets/icons/info.svg";
import MoreIcon from "@/assets/icons/more.svg";
import PlusIcon from "@/assets/icons/plus.svg";
import SendIcon from "@/assets/icons/send.svg";
import { useAuth } from "@/auth/AuthProvider";
import { AppBar, Badge, Button, Dialog, EmptyState, Spinner, useToast } from "@/components/ui";
import { reviewStore } from "@/features/extras/reviewStore";
import { useBlockUser } from "@/features/extras/useBlockUser";
import { MenuSheet, type MenuItem } from "@/features/posts/components/MenuSheet";
import { Thumbnail } from "@/features/posts/components/Thumbnail";
import { monthDay, STATUS_LABEL, won } from "@/features/posts/format";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { AppointmentSheet, type AppointmentDraft } from "./components/AppointmentSheet";
import { MessageItem, type AppointmentCardAction } from "./components/MessageItem";
import { dayDividerLabel, ROOM_ACTION_LABEL, roomAction, sameDay } from "./format";

// CH-02 채팅방 (Figma 1:5203 외 상태별 변형 14개, 약속 취소 확인 46:6297)
// 위: 앱 바(닉네임 + 학과 배지 + 더보기) · 상품 줄(사진·제목·가격·상태 + 상황별 버튼)
// 가운데: 메시지 (날짜 구분선, 약속·교환 제안·학번 공개 카드, 시스템 안내). 새 메시지가 아래에 쌓임
// 아래: [+] 사진 · 입력칸 · 보내기. 대화할 수 없는 상대면 입력창 비활성
// 메시지는 WebSocket 으로 주고받고(src/api/chatSocket.ts), 약속·거래 버튼은 REST 로 보낸 뒤 방 정보를 다시 불러옴
const PAGE = 30;

type Row = { key: string; type: "divider"; label: string } | { key: string; type: "message"; message: ChatMessage };

type Confirm = "complete" | "return" | "select" | "cancel" | "cancelRequest" | "leave";

export function ChatRoomScreen({ id }: { id: number }) {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { user } = useAuth();
  const myId = user?.id ?? null;

  const [room, setRoom] = useState<ChatRoom | null>(null);
  const [failed, setFailed] = useState<"notFound" | "error" | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirm, setConfirm] = useState<{ type: Confirm; appointment?: Appointment } | null>(null);
  const [sheet, setSheet] = useState<{ mode: "propose" | "change"; target?: Appointment } | null>(null);
  const lastRead = useRef(0);
  // 차단하면 대화할 수 없으니 채팅 목록으로
  const blocker = useBlockUser(() => router.replace("/chat"));

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/chat"));

  const merge = useCallback((incoming: ChatMessage[]) => {
    setMessages((prev) => {
      const map = new Map(prev.map((m) => [m.id, m]));
      incoming.forEach((m) => map.set(m.id, m));
      return [...map.values()].sort((a, b) => a.id - b.id);
    });
  }, []);

  const reloadRoom = useCallback(() => {
    chatApi.getRoom(id).then(setRoom).catch(() => {});
  }, [id]);

  // 후기 쓰기·프로필 등에서 돌아오면 방 정보를 다시 받음 (처음 열 때는 아래에서 받으니 건너뜀)
  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focused.current) reloadRoom();
      focused.current = true;
    }, [reloadRoom]),
  );

  // 버튼 동작 뒤 최신 메시지를 다시 받아 카드 상태를 맞춤 (서버가 소켓으로 보내 주지 않아도 반영되게)
  const syncLatest = useCallback(() => {
    chatApi
      .getMessages(id, null, PAGE)
      .then((res) => merge(res.items))
      .catch(() => {});
  }, [id, merge]);

  useEffect(() => {
    let alive = true;
    Promise.all([chatApi.getRoom(id), chatApi.getMessages(id, null, PAGE)])
      .then(([r, page]) => {
        if (!alive) return;
        setRoom(r);
        setMessages([...page.items].sort((a, b) => a.id - b.id));
        setHasMore(page.items.length >= PAGE);
        setFailed(null);
      })
      .catch((e) => alive && setFailed(e instanceof ApiError && e.code === "NOT_FOUND" ? "notFound" : "error"));
    return () => {
      alive = false;
    };
  }, [id, attempt]);

  const showError = useCallback(
    (e: unknown, fallback: string) => {
      const code = e instanceof ApiError ? e.code : null;
      if (code === "CHAT_DISABLED") toast.show("대화할 수 없는 상대예요");
      else if (code === "INVALID_STATE") toast.show("이미 처리됐거나 지금은 할 수 없는 요청이에요");
      else if (code === "REVERIFY_REQUIRED") toast.show("재인증을 마치면 거래할 수 있어요");
      else toast.show(fallback);
    },
    [toast],
  );

  useEffect(
    () =>
      chatSocket.subscribe((e) => {
        if (e.type === "MESSAGE" && e.message.chatRoomId === id) {
          merge([e.message]);
          // 약속·교환·시스템 메시지는 방 상태(버튼·상품 상태)도 바뀌었을 수 있음
          if (e.message.kind !== "TEXT" && e.message.kind !== "IMAGE") reloadRoom();
        } else if (e.type === "APPOINTMENT_UPDATE" && e.chatRoomId === id) {
          setMessages((prev) =>
            prev.map((m) => (m.appointment?.id === e.appointment.id ? { ...m, appointment: e.appointment } : m)),
          );
          reloadRoom();
        } else if (e.type === "EXCHANGE_PROPOSAL_UPDATE" && e.chatRoomId === id) {
          setMessages((prev) => prev.map((m) => (m.proposal?.id === e.proposal.id ? { ...m, proposal: e.proposal } : m)));
          reloadRoom();
        } else if (e.type === "ERROR") {
          // 보낸 메시지가 서버에서 거절됨 (대화 불가·정지·잘못된 내용 등). 방 상태도 바뀌었을 수 있어 다시 불러옴
          showError(new ApiError(e.code, e.message, 0), e.message || "메시지를 보내지 못했어요");
          reloadRoom();
        }
      }),
    [id, merge, reloadRoom, showError],
  );

  // 상대 메시지를 보면 읽음 처리
  useEffect(() => {
    const last = messages[messages.length - 1];
    if (!last || last.id <= lastRead.current) return;
    lastRead.current = last.id;
    if (last.senderId !== myId) chatSocket.read(id, last.id);
  }, [messages, id, myId]);

  const loadOlder = async () => {
    if (!hasMore || loadingOlder || messages.length === 0) return;
    setLoadingOlder(true);
    try {
      const page = await chatApi.getMessages(id, messages[0].id, PAGE);
      merge(page.items);
      setHasMore(page.items.length >= PAGE);
    } catch {
      // 다음 스크롤 때 다시 시도
    } finally {
      setLoadingOlder(false);
    }
  };

  // 날짜 구분선을 끼운 뒤 뒤집음 (FlatList inverted: 맨 아래가 최신)
  const rows = useMemo(() => {
    const out: Row[] = [];
    messages.forEach((m, i) => {
      if (i === 0 || !sameDay(messages[i - 1].sentAt, m.sentAt)) {
        out.push({ key: `d${m.id}`, type: "divider", label: dayDividerLabel(m.sentAt) });
      }
      out.push({ key: `m${m.id}`, type: "message", message: m });
    });
    return out.reverse();
  }, [messages]);


  // 버튼 동작 공통: 보내는 동안 다른 버튼 막고, 끝나면 방 정보·최신 메시지 다시 불러옴
  const run = async (fn: () => Promise<void>, fallback: string, done?: string) => {
    if (busy) return false;
    setBusy(true);
    try {
      await fn();
      if (done) toast.show(done);
      return true;
    } catch (e) {
      showError(e, fallback);
      return false;
    } finally {
      setBusy(false);
      reloadRoom();
      syncLatest();
    }
  };

  if (!room) {
    return (
      <View style={[styles.screen, { backgroundColor: c.bg.default, paddingTop: insets.top }]}>
        <AppBar onLeadingPress={goBack} />
        <View style={styles.center}>
          {failed === "notFound" ? (
            <EmptyState title="채팅방을 찾을 수 없어요" description="나간 채팅방이거나 삭제된 채팅이에요" />
          ) : failed ? (
            <EmptyState
              title="채팅을 불러오지 못했어요"
              description="잠시 후 다시 시도해 주세요"
              actionLabel="다시 시도"
              onActionPress={() => {
                setFailed(null);
                setAttempt((a) => a + 1);
              }}
            />
          ) : (
            <Spinner />
          )}
        </View>
      </View>
    );
  }

  const txId = room.transaction?.id ?? room.transactionId;
  // 거래가 끝났거나 대여 중이면 약속 카드의 취소·수락 버튼을 숨김 (실서버 확인 12/20)
  const tradeClosed = room.transaction != null && room.transaction.status !== "IN_PROGRESS";
  // 후기를 쓰고 돌아오면 서버 값이 오기 전에도 [후기 쓰기]를 숨김
  const action = roomAction(room) === "review" && reviewStore.isWritten(txId) ? null : roomAction(room);
  const isRent = !!room.post.methods?.includes("RENT");
  const priceText =
    room.post.status === "RENTING" && room.transaction?.dueDate
      ? `반납일 ${monthDay(room.transaction.dueDate)}`
      : room.post.isGiveaway
        ? "나눔"
        : room.post.price == null
          ? "교환"
          : room.post.price === 0 && isRent
            ? "무료 대여"
            : isRent
              ? `하루 ${won(room.post.price)}`
              : won(room.post.price);
  const showApplicants = action === "select" && (room.applicantCount ?? 0) >= 2;
  // 이용 정지된 상대는 partner.status ACTIVE + canSend false (BE 답변 12/18)
  const disabledNotice =
    room.partner.status === "GRADUATED"
      ? "상대가 졸업해 더 이상 대화할 수 없어요\n대화 기록은 남아 있어요"
      : room.partner.status === "ACTIVE"
        ? "지금은 상대와 대화할 수 없어요"
        : "상대가 탈퇴했거나 차단해서 대화할 수 없어요";

  const openPost = () => router.push({ pathname: "/posts/[id]", params: { id: String(room.post.id) } });

  const onAction = () => {
    switch (action) {
      case "appointment":
        setSheet({ mode: "propose" });
        break;
      case "complete":
      case "return":
      case "select":
        if (action !== "select" && !txId) {
          toast.show("거래 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요");
          reloadRoom();
          return;
        }
        setConfirm({ type: action });
        break;
      case "review":
        if (!txId) {
          toast.show("거래 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요");
          reloadRoom();
          return;
        }
        router.push({
          pathname: "/reviews/write",
          params: { transactionId: String(txId), partner: room.partner.nickname, title: room.post.title },
        });
        break;
    }
  };

  const onConfirm = async () => {
    const target = confirm;
    setConfirm(null);
    if (!target) return;
    switch (target.type) {
      case "complete":
        await run(() => chatApi.completeTransaction(txId!), "거래 완료를 보내지 못했어요");
        break;
      case "return":
        await run(() => chatApi.confirmReturn(txId!), "반납 확인을 보내지 못했어요", "반납을 확인했어요");
        break;
      case "select":
        await run(() => chatApi.selectRecipient(room.id), "받을 사람을 정하지 못했어요", `${room.partner.nickname}님에게 나눔해요`);
        break;
      case "cancel":
        if (target.appointment) {
          const a = target.appointment;
          await run(() => chatApi.updateAppointment(a.id, { action: "CANCEL" }), "약속을 취소하지 못했어요", "약속을 취소했어요");
        }
        break;
      case "cancelRequest":
        if (target.appointment) {
          const a = target.appointment;
          await run(
            () => chatApi.updateAppointment(a.id, { action: "CANCEL_REQUEST" }),
            "취소를 요청하지 못했어요",
            "취소를 요청했어요",
          );
        }
        break;
      case "leave":
        try {
          await chatApi.leaveRoom(room.id);
          toast.show("채팅방을 나갔어요");
          router.replace("/chat");
        } catch {
          toast.show("채팅방을 나가지 못했어요. 잠시 후 다시 시도해 주세요");
        }
        break;
    }
  };

  const onAppointment = (a: Appointment, act: AppointmentCardAction) => {
    switch (act) {
      case "ACCEPT":
        run(() => chatApi.updateAppointment(a.id, { action: "ACCEPT" }), "약속을 수락하지 못했어요", "약속이 확정됐어요");
        break;
      case "CHANGE":
        setSheet({ mode: "change", target: a });
        break;
      case "CANCEL":
        setConfirm({ type: "cancel", appointment: a });
        break;
      case "CANCEL_REQUEST":
        setConfirm({ type: "cancelRequest", appointment: a });
        break;
      case "CANCEL_ACCEPT":
        run(
          () => chatApi.updateAppointment(a.id, { action: "CANCEL_ACCEPT" }),
          "취소를 수락하지 못했어요",
          "약속이 합의로 취소됐어요",
        );
        break;
      case "CANCEL_REJECT":
        run(() => chatApi.updateAppointment(a.id, { action: "CANCEL_REJECT" }), "취소 요청을 거절하지 못했어요");
        break;
    }
  };

  const onExchange = async (p: ExchangeProposal, act: "ACCEPT" | "REJECT") => {
    const ok = await run(
      () => chatApi.respondExchange(p.id, act),
      act === "ACCEPT" ? "교환 제안을 수락하지 못했어요" : "교환 제안을 거절하지 못했어요",
    );
    // 수락하면 바로 약속 잡기로 (개발 메모: 교환 제안 [수락] → 약속 잡기)
    if (ok && act === "ACCEPT") setSheet({ mode: "propose" });
  };

  const submitAppointment = (draft: AppointmentDraft) => {
    const target = sheet?.target;
    return run(
      () =>
        target
          ? chatApi.updateAppointment(target.id, { action: "CHANGE_REQUESTED", ...draft })
          : chatApi.proposeAppointment(room.id, draft),
      "약속을 보내지 못했어요",
    );
  };

  const send = async () => {
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    setText("");
    const ok = await chatSocket.send(room.id, "TEXT", content).catch(() => false);
    if (!ok) {
      setText(content);
      toast.show("메시지를 보내지 못했어요. 연결을 확인해 주세요");
    }
    setSending(false);
  };

  const sendPhoto = async () => {
    if (sending) return;
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 });
    if (res.canceled || !res.assets[0]) return;
    const a = res.assets[0];
    setSending(true);
    try {
      const [url] = await uploadImages([{ uri: a.uri, mimeType: a.mimeType, fileName: a.fileName }]);
      const ok = await chatSocket.send(room.id, "IMAGE", url);
      if (!ok) toast.show("사진을 보내지 못했어요. 연결을 확인해 주세요");
    } catch {
      toast.show("사진을 올리지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setSending(false);
    }
  };

  const partnerId = room.partner.id;
  const menu: MenuItem[] = [
    { label: "글 보기", onPress: openPost },
    ...(partnerId
      ? [
          {
            label: "상대 프로필",
            onPress: () => router.push({ pathname: "/users/[id]", params: { id: String(partnerId) } }),
          },
          { label: "차단하기", onPress: () => blocker.ask({ id: partnerId, nickname: room.partner.nickname }) },
          {
            label: "신고하기",
            danger: true,
            onPress: () => router.push({ pathname: "/report", params: { type: "USER", id: String(partnerId) } }),
          },
        ]
      : []),
    { label: "채팅방 나가기", danger: true, onPress: () => setConfirm({ type: "leave" }) },
  ];

  const confirmText: Record<Confirm, { title: string; body?: string; ok: string; cancel: string; danger?: boolean }> = {
    complete: {
      title: "거래를 완료할까요?",
      body: "상대도 [거래 완료]를 누르면 거래가 끝나요",
      ok: "거래 완료",
      cancel: "취소",
    },
    return: { title: "반납을 확인할까요?", body: "물건을 돌려받았을 때만 눌러 주세요", ok: "반납 확인", cancel: "취소" },
    select: {
      title: `${room.partner.nickname}님에게 나눔할까요?`,
      body: "다른 신청자에게는 나눔이 끝났다고 안내돼요",
      ok: "선택",
      cancel: "취소",
    },
    cancel: {
      title: "약속을 바로 취소할까요?",
      body: "상대에게 약속 취소 알림이 가고\n내 취소 횟수에 남아요",
      ok: "약속 취소",
      cancel: "닫기",
      danger: true,
    },
    cancelRequest: {
      title: "약속 취소를 요청할까요?",
      body: "상대가 수락하면 취소되고\n서로 취소 횟수에 남지 않아요",
      ok: "취소 요청",
      cancel: "닫기",
    },
    leave: {
      title: "채팅방을 나갈까요?",
      body: "대화 내용이 내 목록에서 사라져요\n상대 화면에는 그대로 남아요",
      ok: "나가기",
      cancel: "취소",
      danger: true,
    },
  };
  const dialog = confirm ? confirmText[confirm.type] : null;

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: c.bg.default }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={{ paddingTop: insets.top }}>
        <View style={styles.appBar}>
          <Pressable role="button" accessibilityLabel="뒤로" hitSlop={12} onPress={goBack}>
            <BackIcon width={24} height={24} color={c.icon.default} />
          </Pressable>
          <View style={styles.titleRow}>
            <Text role="heading" numberOfLines={1} style={[typography.title18Bold, styles.shrink, { color: c.text.primary }]}>
              {room.partner.nickname}
            </Text>
            {room.partner.departmentBadge && room.canSend ? (
              <Badge label={room.partner.departmentBadge} variant="department" />
            ) : null}
          </View>
          <Pressable role="button" accessibilityLabel="더보기" hitSlop={8} onPress={() => setMenuOpen(true)}>
            <MoreIcon width={24} height={24} color={c.icon.default} />
          </Pressable>
        </View>

        <View style={[styles.postBar, { borderBottomColor: c.border.divider }]}>
          <Pressable role="button" accessibilityLabel={`글 보기, ${room.post.title}`} onPress={openPost} style={styles.post}>
            <Thumbnail uri={room.post.thumbnailUrl} size={46} radius={radius.r8} />
            <View style={styles.postText}>
              <Text numberOfLines={1} style={[typography.body214Regular, { color: c.text.primary }]}>
                {room.post.title}
              </Text>
              <View style={styles.priceRow}>
                <Text numberOfLines={1} style={[typography.body214Bold, styles.shrink, { color: c.text.primary }]}>
                  {priceText}
                </Text>
                <Badge label={STATUS_LABEL[room.post.status]} variant="neutral" />
              </View>
            </View>
          </Pressable>
          {action ? (
            <Button
              size="S"
              variant="secondary"
              label={ROOM_ACTION_LABEL[action]}
              disabled={busy || action === "waiting"}
              onPress={onAction}
              style={styles.postAction}
            />
          ) : null}
        </View>
      </View>

      <FlatList
        inverted
        data={rows}
        keyExtractor={(r) => r.key}
        renderItem={({ item }) =>
          item.type === "divider" ? (
            <View style={[styles.divider, { backgroundColor: c.bg.subtle }]}>
              <Text style={[typography.body312Regular, { color: c.text.secondary }]}>{item.label}</Text>
            </View>
          ) : (
            <MessageItem
              message={item.message}
              myId={myId}
              postTitle={room.post.title}
              canAct={room.canSend && !tradeClosed}
              busy={busy}
              onAppointment={onAppointment}
              onExchange={onExchange}
            />
          )
        }
        contentContainerStyle={styles.messages}
        onEndReached={loadOlder}
        onEndReachedThreshold={0.3}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <>
            {!room.canSend ? (
              <View style={[styles.notice, { backgroundColor: c.bg.subtle }]}>
                <Text style={[typography.body312Regular, styles.centerText, { color: c.text.secondary }]}>{disabledNotice}</Text>
              </View>
            ) : null}
          </>
        }
        ListFooterComponent={
          <>
            {loadingOlder ? (
              <View style={styles.older}>
                <Spinner />
              </View>
            ) : null}
            {showApplicants ? (
              <View style={[styles.banner, { backgroundColor: c.bg.brandSubtle }]}>
                <InfoIcon width={20} height={20} color={c.text.onSecondary} />
                <Text style={[typography.body312Medium, styles.shrink, { color: c.text.primary }]}>
                  {`같은 글에 ${room.applicantCount}명이 신청했어요\n나눔하고 싶은 사람의 채팅창에서 선택을 눌러요`}
                </Text>
              </View>
            ) : null}
          </>
        }
      />

      <View style={[styles.inputBar, { borderTopColor: c.border.divider, paddingBottom: Math.max(insets.bottom, space.s12) }]}>
        <Pressable
          role="button"
          accessibilityLabel="사진 보내기"
          hitSlop={8}
          disabled={!room.canSend || sending}
          onPress={sendPhoto}
        >
          <PlusIcon width={24} height={24} color={room.canSend ? c.icon.default : c.icon.muted} />
        </Pressable>
        <TextInput
          value={text}
          onChangeText={setText}
          editable={room.canSend}
          placeholder={room.canSend ? "메시지 입력" : "메시지를 보낼 수 없어요"}
          placeholderTextColor={c.text.disabled}
          multiline
          rows={1}
          maxLength={1000}
          style={[typography.body214Regular, styles.input, { backgroundColor: c.bg.subtle, color: c.text.primary }]}
        />
        <Pressable
          role="button"
          accessibilityLabel="보내기"
          hitSlop={8}
          disabled={!room.canSend || !text.trim() || sending}
          onPress={send}
        >
          {sending ? (
            <ActivityIndicator size="small" color={c.icon.brand} />
          ) : (
            <SendIcon width={24} height={24} color={room.canSend ? c.icon.brand : c.icon.muted} />
          )}
        </Pressable>
      </View>

      <MenuSheet visible={menuOpen} onClose={() => setMenuOpen(false)} title={room.post.title} items={menu} />
      {blocker.dialog}
      {dialog ? (
        <Dialog
          visible
          title={dialog.title}
          body={dialog.body}
          tone={dialog.danger ? "danger" : "default"}
          cancelLabel={dialog.cancel}
          confirmLabel={dialog.ok}
          onCancel={() => setConfirm(null)}
          onConfirm={onConfirm}
        />
      ) : null}
      <AppointmentSheet
        visible={!!sheet}
        roomId={room.id}
        mode={sheet?.mode ?? "propose"}
        initial={
          sheet?.target ? { date: sheet.target.date, time: sheet.target.time, placeId: sheet.target.place.id } : null
        }
        onClose={() => setSheet(null)}
        onSubmit={submitAppointment}
        onRegisterFreeTime={() => {
          setSheet(null);
          router.push("/timetable");
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, justifyContent: "center", paddingBottom: space.s48 },
  appBar: { height: 56, flexDirection: "row", alignItems: "center", paddingLeft: 17, paddingRight: 21, gap: space.s16 },
  titleRow: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: space.s6, marginLeft: 3 },
  shrink: { flexShrink: 1 },
  postBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s12,
    paddingHorizontal: space.s24,
    paddingTop: space.s4,
    paddingBottom: space.s12,
    borderBottomWidth: 1,
  },
  post: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: space.s10 },
  postText: { flex: 1, minWidth: 0, gap: space.s2 },
  priceRow: { flexDirection: "row", alignItems: "center", gap: space.s6 },
  postAction: { height: 40, borderRadius: radius.r12 },
  messages: { paddingHorizontal: space.s24, paddingVertical: space.s16, gap: space.s12 },
  divider: { alignSelf: "center", paddingHorizontal: space.s12, paddingVertical: space.s6, borderRadius: radius.r8 },
  notice: { alignSelf: "center", paddingHorizontal: space.s12, paddingVertical: space.s6, borderRadius: radius.r8 },
  centerText: { textAlign: "center" },
  older: { paddingVertical: space.s8, alignItems: "center" },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s10,
    paddingHorizontal: space.s14,
    paddingVertical: space.s12,
    borderRadius: radius.r12,
  },
  inputBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s12,
    paddingHorizontal: space.s24,
    paddingTop: space.s10,
    borderTopWidth: 1,
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 104,
    paddingHorizontal: space.s14,
    paddingTop: 9,
    paddingBottom: 9,
    borderRadius: radius.r20,
  },
});
