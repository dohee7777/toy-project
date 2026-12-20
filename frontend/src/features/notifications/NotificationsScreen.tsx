import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { notificationsApi, type AppNotification } from "@/api/notifications";
import BellIcon from "@/assets/icons/bell.svg";
import { AppBar, EmptyState, Spinner } from "@/components/ui";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { isToday, NOTIFICATION_KIND, relativeTimeLabel } from "./format";

// NT-01 알림 (Figma 1:5932, 알림 없음 1:6128, 알림 항목 1:681)
// - "오늘/이전" 묶음은 받은 시각으로 앱이 나눔. 안 읽은 알림은 연보라 배경
// - 누르면 읽음 처리 후 해당 화면으로 이동 (수락·거절 같은 동작은 하지 않음)
//   글 → 글 상세, 채팅방(약속·교환 제안) → 채팅방, 새 학기 시간표 → 공강 시간 등록(TT-01)
//   거래(반납일 등) → 거래 내역(MY-03, 반납일은 대여 탭), 재인증 → AU-01 재인증
// - 1차는 앱 안 알림 목록만 (푸시는 후순위)
type Load =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; items: AppNotification[]; cursor: string | null };

type Row = { kind: "label"; key: string; label: string } | { kind: "item"; key: string; item: AppNotification };

export function NotificationsScreen() {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const fetchFirst = useCallback(async () => {
    try {
      const page = await notificationsApi.getList(null);
      setLoad({ status: "ready", items: page.items, cursor: page.nextCursor });
    } catch {
      setLoad((prev) => (prev.status === "ready" ? prev : { status: "error" }));
    }
  }, []);

  // 다른 화면에 갔다 돌아오면 새 알림 반영
  useFocusEffect(
    useCallback(() => {
      fetchFirst();
    }, [fetchFirst]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await fetchFirst();
    setRefreshing(false);
  };

  const loadMore = async () => {
    if (load.status !== "ready" || !load.cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await notificationsApi.getList(load.cursor);
      setLoad({ status: "ready", items: [...load.items, ...page.items], cursor: page.nextCursor });
    } catch {
      // 다음 스크롤 때 다시 시도
    } finally {
      setLoadingMore(false);
    }
  };

  const rows = useMemo<Row[]>(() => {
    if (load.status !== "ready") return [];
    const now = new Date();
    const today = load.items.filter((n) => isToday(n.createdAt, now));
    const before = load.items.filter((n) => !isToday(n.createdAt, now));
    const group = (label: string, list: AppNotification[]): Row[] =>
      list.length === 0
        ? []
        : [
            { kind: "label", key: `label-${label}`, label },
            ...list.map((item): Row => ({ kind: "item", key: String(item.id), item })),
          ];
    return [...group("오늘", today), ...group("이전", before)];
  }, [load]);

  const open = (n: AppNotification) => {
    if (!n.isRead) {
      setLoad((prev) =>
        prev.status === "ready"
          ? { ...prev, items: prev.items.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)) }
          : prev,
      );
      // 읽음 처리에 실패해도 이동은 함 (다음에 목록을 불러오면 다시 안 읽음으로 보임)
      notificationsApi.markRead(n.id).catch(() => {});
    }

    const id = n.targetId != null ? String(n.targetId) : null;
    switch (n.targetType) {
      case "POST":
        if (id) router.push({ pathname: "/posts/[id]", params: { id } });
        break;
      case "CHAT_ROOM":
        if (id) router.push({ pathname: "/chats/[id]", params: { id } });
        break;
      case "TIMETABLE":
        router.push("/timetable");
        break;
      case "TRANSACTION":
        // 반납일 알림은 대여 탭으로
        router.push(
          n.type === "RETURN_DUE" ? { pathname: "/my/transactions", params: { tab: "RENT" } } : "/my/transactions",
        );
        break;
      case "REVERIFY":
        router.push("/reverify");
        break;
      case "REVIEW":
        router.push("/my/profile");
        break;
    }
  };

  let body;
  if (load.status === "loading") {
    body = (
      <View style={styles.center}>
        <Spinner />
      </View>
    );
  } else if (load.status === "error") {
    body = (
      <View style={styles.empty}>
        <EmptyState
          icon={BellIcon}
          title="알림을 불러오지 못했어요"
          description="잠시 후 다시 시도해 주세요"
          actionLabel="다시 시도"
          onActionPress={() => {
            setLoad({ status: "loading" });
            fetchFirst();
          }}
        />
      </View>
    );
  } else if (load.items.length === 0) {
    body = (
      <View style={styles.empty}>
        <EmptyState
          icon={BellIcon}
          title="새 알림이 없어요"
          description={"찾던 물건이 올라오거나\n약속이 잡히면 알려 드려요"}
        />
      </View>
    );
  } else {
    body = (
      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        renderItem={({ item: row }) =>
          row.kind === "label" ? (
            <Text style={[typography.body312Medium, styles.groupLabel, { color: c.text.tertiary }]}>{row.label}</Text>
          ) : (
            <NotificationItem item={row.item} onPress={() => open(row.item)} />
          )
        }
        contentContainerStyle={{ paddingBottom: insets.bottom + space.s16 }}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        refreshing={refreshing}
        onRefresh={refresh}
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footer}>
              <Spinner />
            </View>
          ) : undefined
        }
      />
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: c.bg.default, paddingTop: insets.top }]}>
      <AppBar title="알림" />
      {body}
    </View>
  );
}

// Figma "Notification item" (1:681): 위아래 12·좌우 24, 아이콘 원 40(테두리 border.divider) 안 아이콘 20
// 제목 Body2/14 Medium, 아래 "종류 · 시각" Body3/12 text.tertiary. 안 읽음은 bg.brandSubtle
function NotificationItem({ item, onPress }: { item: AppNotification; onPress: () => void }) {
  const c = useColors();
  const kind = NOTIFICATION_KIND[item.type] ?? NOTIFICATION_KIND.KEYWORD;
  const Icon = kind.icon;
  const title = item.title || item.content || "";
  const meta = `${kind.label} · ${relativeTimeLabel(item.createdAt)}`;
  const bg = item.isRead ? c.bg.default : c.bg.brandSubtle;

  return (
    <Pressable
      role="button"
      accessibilityLabel={`${item.isRead ? "" : "안 읽음, "}${title}, ${meta}`}
      onPress={onPress}
      style={({ pressed }) => [styles.item, { backgroundColor: pressed ? c.action.secondaryPressed : bg }]}
    >
      <View style={[styles.iconWrap, { backgroundColor: c.bg.default, borderColor: c.border.divider }]}>
        <Icon width={20} height={20} color={c.icon.default} />
      </View>
      <View style={styles.texts}>
        <Text numberOfLines={2} style={[typography.body214Medium, { color: c.text.primary }]}>
          {title}
        </Text>
        <Text numberOfLines={1} style={[typography.body312Regular, { color: c.text.tertiary }]}>
          {meta}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  // Figma 알림 없음: 빈 화면 안내가 앱 바 아래 160 위치
  empty: { alignItems: "center", paddingTop: 160, paddingHorizontal: space.s40 },
  groupLabel: { paddingTop: space.s16, paddingBottom: space.s4, paddingHorizontal: space.s24 },
  item: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space.s12,
    paddingVertical: space.s12,
    paddingHorizontal: space.s24,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  texts: { flex: 1, minWidth: 0, gap: space.s2 },
  footer: { paddingVertical: space.s16, alignItems: "center" },
});
