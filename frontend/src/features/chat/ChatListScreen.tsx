import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Animated, FlatList, PanResponder, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { chatApi, type ChatRoomSummary } from "@/api/chat";
import { chatSocket } from "@/api/chatSocket";
import ChatIcon from "@/assets/icons/chat.svg";
import ClockIcon from "@/assets/icons/clock.svg";
import PinIcon from "@/assets/icons/pin.svg";
import TrashIcon from "@/assets/icons/trash.svg";
import { Avatar, Badge, Dialog, EmptyState, Spinner, useToast } from "@/components/ui";
import { Thumbnail } from "@/features/posts/components/Thumbnail";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { appointmentLabel, dDayLabel, listTimeLabel } from "./format";

// CH-01 채팅 목록 (Figma 1:5195, 채팅 없음 1:5266, 탈퇴·졸업한 상대 1:5639, 밀어서 나가기 1:5787)
// 카드: 프로필 사진(48) + 글 사진(24, 오른쪽 아래 겹침) · 닉네임 + 학과 배지 · 마지막 메시지 · 시각 · 안 읽은 수
// 약속이 확정된 채팅은 카드 아래에 약속 상자(날짜·시간, 장소, D-day)
// 카드를 왼쪽으로 밀면 [나가기] (나만 나감, 상대 화면은 그대로)
// 탈퇴·졸업한 상대는 학과 배지를 숨김
type Load = { status: "loading" } | { status: "error" } | { status: "ready"; items: ChatRoomSummary[]; cursor: string | null };

const LEAVE_WIDTH = 96;

export function ChatListScreen() {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [leaving, setLeaving] = useState<ChatRoomSummary | null>(null);
  // 한 번에 하나만 열려 있게
  const [openId, setOpenId] = useState<number | null>(null);

  const fetchFirst = useCallback(async () => {
    try {
      const page = await chatApi.getRooms(null);
      setLoad({ status: "ready", items: page.items, cursor: page.nextCursor });
    } catch {
      setLoad((prev) => (prev.status === "ready" ? prev : { status: "error" }));
    }
  }, []);

  // 탭에 돌아올 때마다 새로 불러옴 (채팅방에서 읽은 수·마지막 메시지 반영)
  useFocusEffect(
    useCallback(() => {
      fetchFirst();
    }, [fetchFirst]),
  );

  // 화면을 보고 있는 동안 새 메시지가 오면 목록을 다시 불러옴
  useEffect(() => chatSocket.subscribe((e) => e.type === "MESSAGE" && fetchFirst()), [fetchFirst]);

  const refresh = async () => {
    setRefreshing(true);
    await fetchFirst();
    setRefreshing(false);
  };

  const loadMore = async () => {
    if (load.status !== "ready" || !load.cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await chatApi.getRooms(load.cursor);
      setLoad({ status: "ready", items: [...load.items, ...page.items], cursor: page.nextCursor });
    } catch {
      // 다음 스크롤 때 다시 시도
    } finally {
      setLoadingMore(false);
    }
  };

  const leave = async () => {
    const target = leaving;
    setLeaving(null);
    if (!target) return;
    try {
      await chatApi.leaveRoom(target.id);
      setLoad((prev) => (prev.status === "ready" ? { ...prev, items: prev.items.filter((r) => r.id !== target.id) } : prev));
      toast.show("채팅방을 나갔어요");
    } catch {
      toast.show("채팅방을 나가지 못했어요. 잠시 후 다시 시도해 주세요");
    }
  };

  const title = (
    <Text role="heading" style={[typography.title20Bold, styles.title, { color: c.text.primary }]}>
      채팅
    </Text>
  );

  if (load.status !== "ready" || load.items.length === 0) {
    return (
      <View style={[styles.screen, { backgroundColor: c.bg.subtle, paddingTop: insets.top }]}>
        {title}
        <View style={styles.center}>
          {load.status === "loading" ? (
            <Spinner />
          ) : load.status === "error" ? (
            <EmptyState
              icon={ChatIcon}
              title="채팅 목록을 불러오지 못했어요"
              description="잠시 후 다시 시도해 주세요"
              actionLabel="다시 시도"
              onActionPress={() => {
                setLoad({ status: "loading" });
                fetchFirst();
              }}
            />
          ) : (
            <EmptyState icon={ChatIcon} title="아직 대화가 없어요" description={"관심 있는 글에서\n채팅을 시작해 보세요"} />
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: c.bg.subtle, paddingTop: insets.top }]}>
      {title}
      <FlatList
        data={load.items}
        keyExtractor={(r) => String(r.id)}
        renderItem={({ item }) => (
          <SwipeRow
            open={openId === item.id}
            onOpenChange={(open) => setOpenId(open ? item.id : null)}
            onLeave={() => setLeaving(item)}
          >
            <RoomCard
              room={item}
              onPress={() => {
                if (openId != null) {
                  setOpenId(null);
                  return;
                }
                router.push({ pathname: "/chats/[id]", params: { id: String(item.id) } });
              }}
            />
          </SwipeRow>
        )}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        contentContainerStyle={styles.list}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        refreshing={refreshing}
        onRefresh={refresh}
        onScrollBeginDrag={() => setOpenId(null)}
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footer}>
              <Spinner />
            </View>
          ) : undefined
        }
      />
      <Dialog
        visible={!!leaving}
        title="채팅방을 나갈까요?"
        body={"대화 내용이 내 목록에서 사라져요\n상대 화면에는 그대로 남아요"}
        tone="danger"
        cancelLabel="취소"
        confirmLabel="나가기"
        onCancel={() => setLeaving(null)}
        onConfirm={leave}
      />
    </View>
  );
}

function RoomCard({ room, onPress }: { room: ChatRoomSummary; onPress: () => void }) {
  const c = useColors();
  const active = room.partner.status === "ACTIVE";
  const a = room.appointment;
  return (
    <Pressable
      role="button"
      accessibilityLabel={`${room.partner.nickname}, ${room.lastMessage ?? ""}${room.unreadCount ? `, 안 읽은 메시지 ${room.unreadCount}개` : ""}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, { backgroundColor: pressed ? c.action.secondaryPressed : c.bg.default }]}
    >
      <View style={styles.row}>
        <View style={styles.avatar}>
          <Avatar size={48} uri={room.partner.profileImageUrl} />
          <View style={[styles.postThumb, { borderColor: c.bg.default }]}>
            <Thumbnail uri={room.post.thumbnailUrl} size={24} radius={radius.r6} />
          </View>
        </View>
        <View style={styles.texts}>
          <View style={styles.line}>
            <Text numberOfLines={1} style={[typography.title16Bold, styles.shrink, { color: c.text.primary }]}>
              {room.partner.nickname}
            </Text>
            {active && room.partner.departmentBadge ? <Badge label={room.partner.departmentBadge} variant="department" /> : null}
            <View style={styles.grow} />
            {room.lastMessageAt ? (
              <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>{listTimeLabel(room.lastMessageAt)}</Text>
            ) : null}
          </View>
          <View style={styles.line}>
            <Text numberOfLines={1} style={[typography.body214Regular, styles.grow, { color: c.text.secondary }]}>
              {room.lastMessage ?? "대화를 시작해 보세요"}
            </Text>
            {room.unreadCount > 0 ? (
              <View style={[styles.unread, { backgroundColor: c.action.danger }]}>
                <Text style={[typography.body312Bold, { color: c.text.onBrand }]}>
                  {room.unreadCount > 99 ? "99+" : room.unreadCount}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>

      {a ? (
        <View style={[styles.appointment, { backgroundColor: c.bg.brandSubtle }]}>
          <View style={styles.line}>
            <ClockIcon width={16} height={16} color={c.text.onSecondary} />
            <Text numberOfLines={1} style={[typography.body214Medium, styles.grow, { color: c.text.onSecondary }]}>
              {appointmentLabel(a)}
            </Text>
            <View style={[styles.dDay, { backgroundColor: c.action.danger }]}>
              <Text style={[typography.body312Bold, { color: c.text.onBrand }]}>{dDayLabel(a.dDay)}</Text>
            </View>
          </View>
          <View style={styles.line}>
            <PinIcon width={16} height={16} color={c.icon.secondary} />
            <Text numberOfLines={1} style={[typography.body312Regular, styles.grow, { color: c.text.secondary }]}>
              {a.place.name}
            </Text>
          </View>
        </View>
      ) : null}
    </Pressable>
  );
}

// 왼쪽으로 밀면 오른쪽에 [나가기]가 보이는 줄. 제스처 라이브러리 없이 PanResponder 로 처리 (웹에서도 동작)
function SwipeRow({
  open,
  onOpenChange,
  onLeave,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLeave: () => void;
  children: ReactNode;
}) {
  const c = useColors();
  const [x] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.spring(x, { toValue: open ? -LEAVE_WIDTH : 0, useNativeDriver: true, bounciness: 0 }).start();
  }, [open, x]);

  // onOpenChange 는 목록이 넘겨주는 같은 동작(setOpenId)이라 처음 값을 그대로 씀
  const [responder] = useState(() => {
    let base = 0;
    return PanResponder.create({
      // 가로로 확실히 움직일 때만 가져감 (세로 스크롤 방해 안 함)
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderGrant: () => x.stopAnimation((v) => (base = v)),
      onPanResponderMove: (_, g) => x.setValue(Math.min(0, Math.max(-LEAVE_WIDTH * 1.3, base + g.dx))),
      onPanResponderRelease: (_, g) => {
        const next = base + g.dx < -LEAVE_WIDTH / 2;
        Animated.spring(x, { toValue: next ? -LEAVE_WIDTH : 0, useNativeDriver: true, bounciness: 0 }).start();
        onOpenChange(next);
      },
      onPanResponderTerminate: () => {
        Animated.spring(x, { toValue: base, useNativeDriver: true, bounciness: 0 }).start();
      },
    });
  });

  return (
    <View style={styles.swipe}>
      {/* 밀기 전에는 숨김 (둥근 모서리 밖으로 빨간 배경이 비치지 않게) */}
      <Animated.View
        style={[
          styles.leaveBg,
          { backgroundColor: c.action.danger, opacity: x.interpolate({ inputRange: [-24, 0], outputRange: [1, 0], extrapolate: "clamp" }) },
        ]}
      >
        <Pressable role="button" accessibilityLabel="채팅방 나가기" onPress={onLeave} style={styles.leave}>
          <TrashIcon width={24} height={24} color={c.icon.onBrand} />
          <Text style={[typography.body312Bold, { color: c.text.onBrand }]}>나가기</Text>
        </Pressable>
      </Animated.View>
      <Animated.View style={{ transform: [{ translateX: x }] }} {...responder.panHandlers}>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  title: { paddingHorizontal: space.s24, paddingVertical: space.s14 },
  center: { flex: 1, justifyContent: "center", paddingBottom: space.s48 },
  list: { paddingHorizontal: space.s16, paddingTop: space.s8, paddingBottom: space.s24 },
  gap: { height: space.s8 },
  footer: { paddingVertical: space.s16, alignItems: "center" },
  card: { borderRadius: radius.r20, padding: space.s16, gap: space.s12 },
  row: { flexDirection: "row", alignItems: "center", gap: space.s16 },
  avatar: { width: 48, height: 48 },
  postThumb: { position: "absolute", right: -4, bottom: -6, borderWidth: 2, borderRadius: radius.r8 },
  texts: { flex: 1, minWidth: 0, gap: space.s4 },
  line: { flexDirection: "row", alignItems: "center", gap: space.s6 },
  shrink: { flexShrink: 1 },
  grow: { flex: 1, minWidth: 0 },
  unread: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: space.s6,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  appointment: { borderRadius: radius.r12, paddingHorizontal: space.s14, paddingVertical: space.s10, gap: space.s4 },
  dDay: { paddingHorizontal: space.s8, paddingVertical: 2, borderRadius: radius.full },
  swipe: { borderRadius: radius.r20, overflow: "hidden" },
  leaveBg: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "flex-end" },
  leave: { width: LEAVE_WIDTH, flex: 1, alignItems: "center", justifyContent: "center", gap: space.s4 },
});
