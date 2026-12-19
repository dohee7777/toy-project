import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ApiError } from "@/api/client";
import { myApi, type MyPostCard, type MyPostsPage } from "@/api/my";
import { postsApi, type Direction, type PostSort, type PostStatus } from "@/api/posts";
import DocIcon from "@/assets/icons/doc.svg";
import DownIcon from "@/assets/icons/down.svg";
import InfoIcon from "@/assets/icons/info.svg";
import { AppBar, Chip, Dialog, EmptyState, SearchBar, Spinner, TabRow, useToast } from "@/components/ui";
import { MenuSheet, type MenuItem } from "@/features/posts/components/MenuSheet";
import { SkeletonCard } from "@/features/posts/components/Skeleton";
import { StatusSheet } from "@/features/posts/detail/StatusSheet";
import { STATUS_LABEL } from "@/features/posts/format";
import { applyPatches, patchPost, usePostPatches } from "@/features/posts/postStore";
import { OptionSheet } from "@/features/search/components/OptionSheet";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { MyPostItem } from "./components/MyPostItem";
import { usePagedList } from "./usePagedList";

// MY-02 내 글 관리 (Figma 1:6004, 예약 중 탭 1:6219, 판매 완료 탭 1:6235, 글 없음 1:6250,
// 더보기 1:6264, 상태 변경 1:6289, 끌올 완료 1:6316, 끌올 제한 1:6333, 삭제 확인 1:6350)
// 내놓아요|구해요 탭 → 상태 칩(전체·판매 중·예약 중·판매 완료) → 검색 → "글 n개" + 정렬 → 오늘 남은 끌올 안내 → 카드 목록
// 끌올: 하루 5회, 같은 글은 24시간마다 (토스트로 남은 횟수, 제한이면 안내 토스트)
// 더보기: 끌올 · 글 수정(WR-03) · 상태 변경 · 삭제(확인 후, 진행 중인 채팅은 남음)
const BUMP_LIMIT = 5;

const TABS = [
  { value: "OFFER", label: "내놓아요" },
  { value: "REQUEST", label: "구해요" },
] as const;

type Filter = "all" | "open" | "reserved" | "done";

// 판매 중에는 대여 가능·대여 중도 포함 (거래가 끝나지 않은 글)
const FILTERS: Record<Direction, { value: Filter; label: string; status?: PostStatus[] }[]> = {
  OFFER: [
    { value: "all", label: "전체" },
    { value: "open", label: "판매 중", status: ["ON_SALE", "AVAILABLE", "RENTING"] },
    { value: "reserved", label: "예약 중", status: ["RESERVED"] },
    { value: "done", label: "판매 완료", status: ["SOLD", "CLOSED"] },
  ],
  REQUEST: [
    { value: "all", label: "전체" },
    { value: "open", label: "구하는 중", status: ["OPEN"] },
    { value: "reserved", label: "예약 중", status: ["RESERVED"] },
    { value: "done", label: "완료", status: ["DONE", "CLOSED"] },
  ],
};

const SORTS = [
  { value: "latest", label: "최신순" },
  { value: "price", label: "낮은 가격순" },
] as const;

// 작성자가 고를 수 있는 상태 (명세 「상태 변경 규칙」, 대여 중·반납은 거래 완료·반납 확인으로만 바뀜)
function statusOptions(p: MyPostCard): PostStatus[] {
  if (p.direction === "REQUEST") return ["OPEN", "RESERVED", "DONE"];
  if (p.methods.includes("RENT")) return ["AVAILABLE", "RESERVED"];
  return ["ON_SALE", "RESERVED", "SOLD"];
}

export function MyPostsScreen() {
  const c = useColors();
  const router = useRouter();
  const toast = useToast();
  const [direction, setDirection] = useState<Direction>("OFFER");
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<PostSort>("latest");
  const [sortOpen, setSortOpen] = useState(false);
  const [menuFor, setMenuFor] = useState<MyPostCard | null>(null);
  const [statusFor, setStatusFor] = useState<MyPostCard | null>(null);
  const [deleteFor, setDeleteFor] = useState<MyPostCard | null>(null);
  const [busy, setBusy] = useState(false);
  // 끌올·삭제로 바뀐 남은 끌올 횟수 (다시 불러오면 서버 값)
  const [remainingOverride, setRemainingOverride] = useState<number | null>(null);

  const status = FILTERS[direction].find((f) => f.value === filter)?.status;
  const keyword = q.trim();
  const key = JSON.stringify({ direction, status, keyword, sort });
  const list = usePagedList<MyPostCard, MyPostsPage>(key, (cursor) =>
    myApi.getMyPosts({ direction, status, q: keyword || undefined, sort, cursor }),
  );

  // 상세·글 수정에서 돌아오면 다시 불러옴 (첫 진입은 usePagedList 가 불러옴)
  const [focusedOnce, setFocusedOnce] = useState(false);
  const { reload } = list;
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce) reload();
      else setFocusedOnce(true);
    }, [focusedOnce, reload]),
  );

  const patches = usePostPatches();
  const items = useMemo(() => applyPatches(list.items, patches) as MyPostCard[], [list.items, patches]);
  const remaining = remainingOverride ?? list.first?.remainingBumpToday ?? BUMP_LIMIT;
  const total = list.first ? list.first.total - (list.items.length - items.length) : 0;

  const changeDirection = (d: Direction) => {
    setDirection(d);
    setFilter("all");
  };

  const openPost = (p: MyPostCard) => router.push({ pathname: "/posts/[id]", params: { id: String(p.id) } });
  const editPost = (p: MyPostCard) => router.push({ pathname: "/posts/write", params: { editId: String(p.id) } });

  const bump = async (p: MyPostCard) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await postsApi.bump(p.id);
      patchPost(p.id, { bumpedAt: res.bumpedAt });
      setRemainingOverride(res.remainingToday);
      toast.show(`끌올했어요 · 오늘 남은 끌올 ${res.remainingToday}/${BUMP_LIMIT}`);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : null;
      if (code === "BUMP_TOO_SOON") toast.show("이 글은 24시간 뒤에 다시 끌올할 수 있어요");
      else if (code === "BUMP_LIMIT_EXCEEDED") {
        setRemainingOverride(0);
        toast.show("오늘 끌올을 모두 썼어요");
      } else if (code === "INVALID_STATE") toast.show("거래가 끝난 글은 끌올할 수 없어요");
      else toast.show("끌올하지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setBusy(false);
    }
  };

  const openStatus = (p: MyPostCard) => {
    if (p.status === "RENTING") toast.show("대여 중인 글은 반납 확인 뒤에 바뀌어요");
    else if (p.status === "CLOSED") toast.show("마감된 글은 상태를 바꿀 수 없어요");
    else setStatusFor(p);
  };

  const changeStatus = async (next: PostStatus) => {
    const p = statusFor;
    if (!p) return;
    setBusy(true);
    try {
      await postsApi.changeStatus(p.id, next);
      patchPost(p.id, { status: next });
      setStatusFor(null);
      toast.show(`상태를 바꿨어요 · ${STATUS_LABEL[next]}`);
      // 칩으로 거른 목록이면 다른 칩으로 옮겨 가므로 다시 불러옴
      if (status) reload();
    } catch (e) {
      toast.show(
        e instanceof ApiError && e.code === "INVALID_STATE"
          ? "지금은 이 상태로 바꿀 수 없어요"
          : "상태를 바꾸지 못했어요. 잠시 후 다시 시도해 주세요",
      );
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const p = deleteFor;
    setDeleteFor(null);
    if (!p) return;
    setBusy(true);
    try {
      await postsApi.deletePost(p.id);
      patchPost(p.id, { deleted: true });
      toast.show("글을 삭제했어요");
    } catch {
      toast.show("삭제하지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setBusy(false);
    }
  };

  const menu: MenuItem[] = menuFor
    ? [
        { label: "끌올", value: `오늘 ${remaining}/${BUMP_LIMIT}`, onPress: () => bump(menuFor) },
        { label: "글 수정", onPress: () => editPost(menuFor) },
        { label: "상태 변경", onPress: () => openStatus(menuFor) },
        { label: "삭제", danger: true, onPress: () => setDeleteFor(menuFor) },
      ]
    : [];

  const header = (
    <View style={styles.header}>
      <TabRow tabs={TABS} value={direction} onChange={changeDirection} />
      <View style={styles.chips}>
        {FILTERS[direction].map((f) => (
          <Chip key={f.value} label={f.label} selected={filter === f.value} onPress={() => setFilter(f.value)} />
        ))}
      </View>
      <SearchBar value={q} onChangeText={setQ} placeholder="내 글 검색" returnKeyType="search" />
      <View style={styles.countRow}>
        <Text style={[typography.body214Bold, { color: c.text.secondary }]}>글 {total}개</Text>
        <Pressable
          role="button"
          accessibilityLabel={`정렬, 지금 ${SORTS.find((s) => s.value === sort)?.label}`}
          hitSlop={8}
          onPress={() => setSortOpen(true)}
          style={styles.sort}
        >
          <Text style={[typography.body214Medium, { color: c.text.secondary }]}>
            {SORTS.find((s) => s.value === sort)?.label}
          </Text>
          <DownIcon width={16} height={16} color={c.icon.secondary} />
        </Pressable>
      </View>
      {direction === "OFFER" ? (
        <View style={[styles.banner, { backgroundColor: c.bg.brandSubtle }]}>
          <InfoIcon width={20} height={20} color={c.icon.default} />
          <Text style={[typography.body312Medium, styles.flex, { color: c.text.primary }]}>
            {`오늘 남은 끌올 ${remaining}/${BUMP_LIMIT}\n같은 글은 24시간마다 끌올할 수 있어요`}
          </Text>
        </View>
      ) : null}
    </View>
  );

  let empty;
  if (list.status === "loading") {
    empty = (
      <View style={styles.skeletons}>
        {[0, 1, 2].map((i) => (
          <SkeletonCard key={i} height={115} />
        ))}
      </View>
    );
  } else if (list.status === "error") {
    empty = (
      <View style={styles.empty}>
        <EmptyState
          title="글을 불러오지 못했어요"
          description="잠시 후 다시 시도해 주세요"
          actionLabel="다시 시도"
          onActionPress={list.retry}
        />
      </View>
    );
  } else {
    const searching = keyword.length > 0 || filter !== "all";
    empty = (
      <View style={styles.empty}>
        <EmptyState
          icon={DocIcon}
          title={searching ? "조건에 맞는 글이 없어요" : "아직 쓴 글이 없어요"}
          description={searching ? "다른 조건으로 찾아보세요" : "안 쓰는 물건을 올려 보세요"}
          actionLabel={searching ? undefined : "글쓰기"}
          onActionPress={searching ? undefined : () => router.push("/posts/write")}
        />
      </View>
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={[styles.screen, { backgroundColor: c.bg.default }]}>
      <AppBar title="내 글 관리" />
      <FlatList
        data={list.status === "ready" ? items : []}
        keyExtractor={(p) => String(p.id)}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        renderItem={({ item }) => (
          <MyPostItem
            post={item}
            onPress={() => openPost(item)}
            onMorePress={() => setMenuFor(item)}
            onBump={() => bump(item)}
            onEdit={() => editPost(item)}
          />
        )}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        ListFooterComponent={list.loadingMore ? <View style={styles.more}><Spinner /></View> : undefined}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} />}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      />

      <OptionSheet
        visible={sortOpen}
        onClose={() => setSortOpen(false)}
        title="정렬"
        options={SORTS}
        value={sort}
        onChange={setSort}
      />
      <MenuSheet visible={!!menuFor} onClose={() => setMenuFor(null)} title={menuFor?.title} items={menu} />
      <StatusSheet
        visible={!!statusFor}
        onClose={() => setStatusFor(null)}
        options={statusFor ? statusOptions(statusFor) : []}
        current={statusFor?.status ?? "ON_SALE"}
        saving={busy}
        onSubmit={changeStatus}
      />
      <Dialog
        visible={!!deleteFor}
        title="글을 삭제할까요?"
        body={"삭제한 글은 되돌릴 수 없어요\n진행 중인 채팅은 그대로 남아요"}
        tone="danger"
        cancelLabel="취소"
        confirmLabel="삭제"
        onCancel={() => setDeleteFor(null)}
        onConfirm={remove}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  header: { gap: space.s16, paddingTop: space.s8, paddingBottom: space.s16 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.s8 },
  countRow: { flexDirection: "row", alignItems: "center", gap: space.s12 },
  sort: { flexDirection: "row", alignItems: "center", gap: space.s2 },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s8,
    paddingHorizontal: space.s14,
    paddingVertical: space.s12,
    borderRadius: radius.r12,
  },
  list: { flexGrow: 1, paddingHorizontal: space.s24, paddingBottom: space.s24 },
  gap: { height: space.s20 },
  skeletons: { gap: space.s20 },
  empty: { flex: 1, justifyContent: "center", paddingVertical: space.s48 },
  more: { alignItems: "center", paddingVertical: space.s16 },
});
