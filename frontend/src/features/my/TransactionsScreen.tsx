import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ApiError } from "@/api/client";
import { myApi, type Transaction, type TransactionFilter, type TransactionsQuery } from "@/api/my";
import AlertIcon from "@/assets/icons/alert.svg";
import SwapIcon from "@/assets/icons/swap.svg";
import { useAuth } from "@/auth/AuthProvider";
import { AppBar, Chip, Dialog, EmptyState, SearchBar, Spinner, TabRow, useToast } from "@/components/ui";
import { reviewStore } from "@/features/extras/reviewStore";
import { SkeletonCard } from "@/features/posts/components/Skeleton";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { TransactionCard, type TransactionAction } from "./components/TransactionCard";
import { usePagedList } from "./usePagedList";

// MY-03 거래 내역 (Figma 1:6026 대여 탭, 구매 탭 1:6368, 내역 없음 1:6384, 이용 제한 중 1:6398)
// 구매·판매·대여·교환 탭 → 전체·진행 중·거래 완료 칩 → 물건 이름 검색 → 날짜별 테두리 카드
// 이용 제한(미인증) 계정도 거래 내역은 볼 수 있고, 위에 재인증 안내 띠를 보여 줌
export type TransactionTab = NonNullable<TransactionsQuery["type"]>;

const TABS = [
  { value: "BUY", label: "구매" },
  { value: "SELL", label: "판매" },
  { value: "RENT", label: "대여" },
  { value: "EXCHANGE", label: "교환" },
] as const;

const FILTERS: { value: TransactionFilter | "ALL"; label: string }[] = [
  { value: "ALL", label: "전체" },
  { value: "IN_PROGRESS", label: "진행 중" },
  { value: "COMPLETED", label: "거래 완료" },
];

export const isTransactionTab = (v: unknown): v is TransactionTab =>
  v === "BUY" || v === "SELL" || v === "RENT" || v === "EXCHANGE";

export function TransactionsScreen({ initialTab = "BUY" }: { initialTab?: TransactionTab }) {
  const c = useColors();
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const [tab, setTab] = useState<TransactionTab>(initialTab);
  const [filter, setFilter] = useState<TransactionFilter | "ALL">("ALL");
  const [q, setQ] = useState("");
  const [returning, setReturning] = useState<Transaction | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const keyword = q.trim();
  const status = filter === "ALL" ? undefined : filter;
  const key = JSON.stringify({ tab, status, keyword });
  const list = usePagedList<Transaction>(key, (cursor) =>
    myApi.getTransactions({ type: tab, status, q: keyword || undefined, cursor }),
  );

  const limited = user?.verifyStatus === "UNVERIFIED";
  // 졸업 계정(AU-03)은 글 상세로 가지 않음. 반납 확인·후기 쓰기는 가능 (BE 답변 12/18)
  const graduated = user?.verifyStatus === "GRADUATED";

  // 후기를 쓰고 돌아오면 그 거래의 [후기 쓰기]를 숨김
  const { update } = list;
  useFocusEffect(
    useCallback(() => {
      update((items) => items.map((x) => (reviewStore.isWritten(x.id) ? { ...x, reviewWritten: true } : x)));
    }, [update]),
  );

  const onAction = (t: Transaction, action: TransactionAction) => {
    if (action === "return") setReturning(t);
    else
      router.push({
        pathname: "/reviews/write",
        params: { transactionId: String(t.id), partner: t.partner?.nickname ?? "", title: t.post.title },
      });
  };

  const confirmReturn = async () => {
    const t = returning;
    setReturning(null);
    if (!t) return;
    setBusyId(t.id);
    try {
      await myApi.confirmReturn(t.id);
      list.update((items) =>
        items.map((x) => (x.id === t.id ? { ...x, status: "RETURNED", returnedAt: new Date().toISOString(), dDay: null } : x)),
      );
      toast.show("반납을 확인했어요");
    } catch (e) {
      const code = e instanceof ApiError ? e.code : null;
      if (code === "INVALID_STATE") toast.show("이미 반납이 끝난 거래예요");
      else if (code === "FORBIDDEN") toast.show("빌려준 사람만 반납을 확인할 수 있어요");
      else toast.show("반납을 확인하지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setBusyId(null);
    }
  };

  const header = (
    <View style={styles.header}>
      <TabRow tabs={TABS} value={tab} onChange={setTab} />
      <View style={styles.chips}>
        {FILTERS.map((f) => (
          <Chip key={f.value} label={f.label} selected={filter === f.value} onPress={() => setFilter(f.value)} />
        ))}
      </View>
      <SearchBar value={q} onChangeText={setQ} placeholder="물건 이름으로 검색" returnKeyType="search" />
      {limited ? (
        <View style={[styles.limit, { backgroundColor: c.bg.dangerSubtle }]}>
          <AlertIcon width={20} height={20} color={c.icon.danger} />
          <Text style={[typography.body312Medium, styles.flex, { color: c.text.danger }]}>
            재인증 전이라 거래 내역만 볼 수 있어요
          </Text>
          <Pressable role="button" hitSlop={8} onPress={() => router.push("/reverify")}>
            <Text style={[typography.body312Bold, { color: c.text.danger }]}>재인증</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  let empty;
  if (list.status === "loading") {
    empty = (
      <View style={styles.skeletons}>
        {[0, 1].map((i) => (
          <SkeletonCard key={i} height={200} />
        ))}
      </View>
    );
  } else if (list.status === "error") {
    empty = (
      <View style={styles.empty}>
        <EmptyState
          title="거래 내역을 불러오지 못했어요"
          description="잠시 후 다시 시도해 주세요"
          actionLabel="다시 시도"
          onActionPress={list.retry}
        />
      </View>
    );
  } else {
    const searching = keyword.length > 0 || filter !== "ALL";
    empty = (
      <View style={styles.empty}>
        <EmptyState
          icon={SwapIcon}
          title={searching ? "조건에 맞는 거래가 없어요" : "아직 거래 내역이 없어요"}
          description={searching ? "다른 조건으로 찾아보세요" : "거래를 마치면 여기에 모여요"}
        />
      </View>
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={[styles.screen, { backgroundColor: c.bg.default }]}>
      <AppBar title="거래 내역" />
      <FlatList
        data={list.status === "ready" ? list.items : []}
        keyExtractor={(t) => String(t.id)}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        renderItem={({ item }) => (
          <TransactionCard
            item={item}
            busy={busyId === item.id}
            onOpen={
              item.post.id != null && !graduated
                ? () => router.push({ pathname: "/posts/[id]", params: { id: String(item.post.id) } })
                : undefined
            }
            onAction={(a) => onAction(item, a)}
          />
        )}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        ListFooterComponent={
          list.loadingMore ? (
            <View style={styles.more}>
              <Spinner />
            </View>
          ) : undefined
        }
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} />}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      />
      <Dialog
        visible={!!returning}
        title="반납을 확인할까요?"
        body={"물건을 돌려받았을 때만 눌러 주세요\n확인하면 글이 다시 대여 가능으로 바뀌어요"}
        cancelLabel="취소"
        confirmLabel="반납 확인"
        onCancel={() => setReturning(null)}
        onConfirm={confirmReturn}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  header: { gap: space.s16, paddingTop: space.s8, paddingBottom: space.s16 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.s8 },
  limit: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s8,
    paddingHorizontal: space.s14,
    paddingVertical: space.s12,
    borderRadius: radius.r12,
  },
  list: { flexGrow: 1, paddingHorizontal: space.s24, paddingBottom: space.s24 },
  gap: { height: space.s16 },
  skeletons: { gap: space.s16 },
  empty: { flex: 1, justifyContent: "center", paddingVertical: space.s48 },
  more: { alignItems: "center", paddingVertical: space.s16 },
});
