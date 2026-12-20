import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { Appointment, ChatMessage, ExchangeProposal } from "@/api/chat";
import InfoIcon from "@/assets/icons/info.svg";
import { Button } from "@/components/ui";
import { Thumbnail } from "@/features/posts/components/Thumbnail";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { clockLabel, dateLabel } from "../format";

// 약속 카드 버튼. CANCEL_REQUEST·CANCEL_ACCEPT·CANCEL_REJECT 는 ⭐ 합의 취소 (서로 취소 횟수에 안 남음)
export type AppointmentCardAction = "ACCEPT" | "CHANGE" | "CANCEL" | "CANCEL_REQUEST" | "CANCEL_ACCEPT" | "CANCEL_REJECT";

// CH-02 채팅방 메시지 한 줄 (Figma 1:5203 외 상태별 변형)
// - 텍스트: 상대는 왼쪽 회색(bg.subtle), 나는 오른쪽 보라(action.primary)
// - 사진: 180 정사각형, 모서리 12
// - 시스템: 가운데 회색 알약
// - 약속 카드(소프트 블루): 보낸 사람 쪽 정렬. 받은 제안 아래에 [변경 요청]·[수락하기], 확정된 약속 아래에 [약속 취소](밑줄)
//   확정된 약속은 [취소 요청](합의 취소)도 있음. 상대가 요청하면 카드 아래 [거절]·[수락]
//   변경 요청된 약속은 흐리게, 취소된 약속은 카드를 숨김(시스템 메시지로 안내)
// - 교환 제안 카드: 받은 제안 아래에 [거절]·[수락]
// - 학번 공개 카드: 약속 확정 뒤 서버가 보냄 (명세 ⭐ IDENTITY)
type Props = {
  message: ChatMessage;
  myId: number | null;
  postTitle: string;
  canAct: boolean;
  busy: boolean;
  onAppointment: (appointment: Appointment, action: AppointmentCardAction) => void;
  onExchange: (proposal: ExchangeProposal, action: "ACCEPT" | "REJECT") => void;
};

const CARD_WIDTH = 248;

// 신원 공개 카드 줄: 서버는 identity.members 로 두 사람 정보를 보냄 (content 는 비어 있음). 예전 목업처럼 content 만 있으면 그대로
function identityLines(m: ChatMessage): string[] {
  const members = m.identity?.members ?? [];
  if (members.length === 0) return m.content ? [m.content] : [];
  return members.map((p) => [p.nickname ?? "알 수 없음", p.departmentBadge, p.admissionLabel].filter(Boolean).join(" · "));
}

export function MessageItem({ message: m, myId, postTitle, canAct, busy, onAppointment, onExchange }: Props) {
  const c = useColors();
  const mine = m.senderId != null && m.senderId === myId;
  const side = mine ? styles.right : styles.left;

  switch (m.kind) {
    case "SYSTEM":
      return (
        <View style={[styles.system, { backgroundColor: c.bg.subtle }]}>
          <Text style={[typography.body312Regular, styles.center, { color: c.text.secondary }]}>{m.content}</Text>
        </View>
      );

    case "IDENTITY":
      return (
        <View style={[styles.card, styles.left, { backgroundColor: c.bg.brandSubtle }]}>
          <Text style={[typography.body312Bold, { color: c.text.onSecondary }]}>학번 공개</Text>
          {identityLines(m).map((line, i) => (
            <Text key={i} style={[typography.body214Medium, { color: c.text.primary }]}>
              {line}
            </Text>
          ))}
          <Text style={[typography.body312Regular, { color: c.text.secondary }]}>약속이 확정되어 서로의 학번이 공개됐어요</Text>
        </View>
      );

    case "IMAGE":
      return m.content ? (
        <View style={[styles.image, side, { backgroundColor: c.bg.placeholder }]}>
          <Image source={{ uri: m.content }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
        </View>
      ) : null;

    case "APPOINTMENT":
      return m.appointment ? (
        <AppointmentCard
          appointment={m.appointment}
          mine={m.appointment.proposedBy === myId}
          myId={myId}
          canAct={canAct}
          busy={busy}
          onAction={(action) => onAppointment(m.appointment!, action)}
        />
      ) : null;

    case "EXCHANGE_PROPOSAL":
      return m.proposal ? (
        <ExchangeCard
          proposal={m.proposal}
          mine={mine}
          postTitle={postTitle}
          canAct={canAct}
          busy={busy}
          onAction={(action) => onExchange(m.proposal!, action)}
        />
      ) : null;

    default:
      return (
        <View
          style={[
            styles.bubble,
            side,
            { backgroundColor: mine ? c.action.primary : c.bg.subtle },
          ]}
        >
          <Text style={[typography.body214Regular, { color: mine ? c.text.onBrand : c.text.primary }]}>{m.content}</Text>
        </View>
      );
  }
}

function AppointmentCard({
  appointment: a,
  mine,
  myId,
  canAct,
  busy,
  onAction,
}: {
  appointment: Appointment;
  mine: boolean;
  myId: number | null;
  canAct: boolean;
  busy: boolean;
  onAction: (action: AppointmentCardAction) => void;
}) {
  const c = useColors();
  if (a.status === "CANCELED") return null;
  const side = mine ? styles.right : styles.left;
  const old = a.status === "CHANGE_REQUESTED";
  const label =
    a.status === "ACCEPTED" ? "약속 확정" : old ? "변경 요청된 약속" : mine ? "약속 제안 보냄" : "약속 제안";
  const textColor = old ? c.text.tertiary : c.text.primary;
  const cancelRequested = a.cancelRequestedBy != null;
  const requestedByMe = cancelRequested && a.cancelRequestedBy === myId;
  const requestedByPartner = cancelRequested && !requestedByMe;
  const lineStyle = old ? styles.strike : null;

  return (
    <View style={[styles.group, side]}>
      <View style={[styles.card, { backgroundColor: old ? c.bg.subtle : c.bg.brandSubtle }]}>
        <Text style={[typography.body312Bold, { color: old ? c.text.tertiary : c.text.onSecondary }]}>{label}</Text>
        <View>
          <Text style={[typography.body116Regular, lineStyle, { color: textColor }]}>
            {dateLabel(a.date)} {clockLabel(a.time)}
          </Text>
          <Text style={[typography.body116Regular, lineStyle, { color: textColor }]}>{a.place.name}</Text>
        </View>
        {a.status === "PROPOSED" && mine ? (
          <Text style={[typography.body312Regular, { color: c.text.secondary }]}>상대가 수락하면 확정돼요</Text>
        ) : null}
        {a.status === "ACCEPTED" && requestedByMe ? (
          <Text style={[typography.body312Regular, { color: c.text.secondary }]}>
            취소를 요청했어요. 상대가 수락하면 취소돼요
          </Text>
        ) : null}
        {a.status === "ACCEPTED" && requestedByPartner ? (
          <Text style={[typography.body312Medium, { color: c.text.danger }]}>상대가 약속 취소를 요청했어요</Text>
        ) : null}
        {a.status === "ACCEPTED" && canAct && !cancelRequested ? (
          <View style={styles.links}>
            <Pressable role="button" hitSlop={8} disabled={busy} onPress={() => onAction("CANCEL_REQUEST")} style={styles.link}>
              <Text style={[typography.body214Medium, styles.underline, { color: c.text.secondary }]}>취소 요청</Text>
            </Pressable>
            <Pressable role="button" hitSlop={8} disabled={busy} onPress={() => onAction("CANCEL")} style={styles.link}>
              <Text style={[typography.body214Medium, styles.underline, { color: c.text.secondary }]}>약속 취소</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
      {a.status === "ACCEPTED" && requestedByPartner && canAct ? (
        <View style={styles.actions}>
          <Button size="S" variant="secondary" label="거절" disabled={busy} onPress={() => onAction("CANCEL_REJECT")} style={styles.action} />
          <Button size="S" label="취소 수락" disabled={busy} onPress={() => onAction("CANCEL_ACCEPT")} style={styles.action} />
        </View>
      ) : null}
      {a.status === "PROPOSED" && !mine && canAct ? (
        <View style={styles.actions}>
          <Button size="S" variant="secondary" label="변경 요청" disabled={busy} onPress={() => onAction("CHANGE")} style={styles.action} />
          <Button size="S" label="수락하기" disabled={busy} onPress={() => onAction("ACCEPT")} style={styles.action} />
        </View>
      ) : null}
    </View>
  );
}

function ExchangeCard({
  proposal: p,
  mine,
  postTitle,
  canAct,
  busy,
  onAction,
}: {
  proposal: ExchangeProposal;
  mine: boolean;
  postTitle: string;
  canAct: boolean;
  busy: boolean;
  onAction: (action: "ACCEPT" | "REJECT") => void;
}) {
  const c = useColors();
  const title = p.offeredPost?.title ?? p.otherItem ?? "";
  const done = p.status !== "PENDING";
  const result = p.status === "ACCEPTED" ? "수락한 제안이에요" : p.status === "REJECTED" ? "거절된 제안이에요" : null;
  return (
    <View style={[styles.group, mine ? styles.right : styles.left]}>
      <View style={[styles.card, { backgroundColor: done && p.status === "REJECTED" ? c.bg.subtle : c.bg.brandSubtle }]}>
        <Text style={[typography.body312Bold, { color: c.text.onSecondary }]}>{mine ? "교환 제안 보냄" : "교환 제안"}</Text>
        <View style={styles.exchange}>
          {p.offeredPost ? (
            <Thumbnail uri={p.offeredPost.thumbnailUrl} size={40} radius={radius.r8} />
          ) : (
            <View style={[styles.otherIcon, { backgroundColor: c.bg.default }]}>
              <InfoIcon width={20} height={20} color={c.icon.secondary} />
            </View>
          )}
          <View style={styles.exchangeText}>
            <Text numberOfLines={2} style={[typography.body214Medium, { color: c.text.primary }]}>
              {title}
            </Text>
            <Text numberOfLines={1} style={[typography.body312Regular, { color: c.text.secondary }]}>
              ↔ {mine ? postTitle : `내 ${postTitle}`}
            </Text>
          </View>
        </View>
        {result ? <Text style={[typography.body312Regular, { color: c.text.secondary }]}>{result}</Text> : null}
      </View>
      {!mine && !done && canAct ? (
        <View style={styles.actions}>
          <Button size="S" variant="secondary" label="거절" disabled={busy} onPress={() => onAction("REJECT")} style={styles.action} />
          <Button size="S" label="수락" disabled={busy} onPress={() => onAction("ACCEPT")} style={styles.action} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  left: { alignSelf: "flex-start" },
  right: { alignSelf: "flex-end" },
  center: { textAlign: "center" },
  bubble: { maxWidth: "75%", paddingHorizontal: space.s12, paddingVertical: space.s8, borderRadius: radius.r4 },
  image: { width: 180, height: 180, borderRadius: radius.r12, overflow: "hidden" },
  system: {
    alignSelf: "center",
    maxWidth: "90%",
    paddingHorizontal: space.s12,
    paddingVertical: space.s6,
    borderRadius: radius.r8,
  },
  group: { width: CARD_WIDTH, maxWidth: "80%", gap: space.s12 },
  card: {
    width: CARD_WIDTH,
    maxWidth: "100%",
    paddingHorizontal: space.s14,
    paddingVertical: space.s12,
    borderRadius: radius.r12,
    gap: space.s6,
  },
  strike: { textDecorationLine: "line-through" },
  link: { alignSelf: "flex-start", paddingTop: space.s4 },
  links: { flexDirection: "row", gap: space.s16 },
  underline: { textDecorationLine: "underline" },
  actions: { flexDirection: "row", gap: space.s8 },
  action: { flex: 1 },
  exchange: { flexDirection: "row", alignItems: "center", gap: space.s8 },
  exchangeText: { flex: 1, minWidth: 0 },
  otherIcon: { width: 40, height: 40, borderRadius: radius.r8, alignItems: "center", justifyContent: "center" },
});
