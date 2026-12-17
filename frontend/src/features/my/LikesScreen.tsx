import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { myApi } from "@/api/my";
import type { PostCard } from "@/api/posts";
import ClockIcon from "@/assets/icons/clock.svg";
import HeartIcon from "@/assets/icons/heart.svg";
import { AppBar, AppBarAction, Dialog, EmptyState, Spinner } from "@/components/ui";
import TrashIcon from "@/assets/icons/trash.svg";
import { PostListItem } from "@/features/posts/components/PostListItem";
import { SkeletonCard } from "@/features/posts/components/Skeleton";
import { applyPatches, usePostPatches } from "@/features/posts/postStore";
import { useOtherPostMenu } from "@/features/posts/useOtherPostMenu";
import { MenuSheet } from "@/features/posts/components/MenuSheet";
import { space } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { clearRecentViews, useRecentViews } from "./recentViews";
import { usePagedList } from "./usePagedList";

// MY-01 구매 탭의 찜한 글(GET /users/me/likes)·최근 본 글(기기 저장)
// Figma에 따로 화면이 없어서 검색 결과(HM-03)와 같은 글 카드 목록으로 보여 줌
// 찜한 글에서 찜을 끄면 다시 들어올 때 목록에서 빠짐
export function LikesScreen() {
  const router = useRouter();
  const list = usePagedList<PostCard>("likes", (cursor) => myApi.getLikes(cursor));
  const patches = usePostPatches();
  const items = useMemo(() => applyPatches(list.items, patches), [list.items, patches]);

  const [focusedOnce, setFocusedOnce] = useState(false);
  const { reload } = list;
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce) reload();
      else setFocusedOnce(true);
    }, [focusedOnce, reload]),
  );

  return (
    <PostListLayout
      title="찜한 글"
      items={items}
      status={list.status}
      empty={<EmptyState icon={HeartIcon} title="찜한 글이 없어요" description="마음에 드는 글에 하트를 눌러 보세요" />}
      onRetry={list.retry}
      refreshing={list.refreshing}
      onRefresh={list.refresh}
      loadingMore={list.loadingMore}
      onEndReached={list.loadMore}
      onOpen={(id) => router.push({ pathname: "/posts/[id]", params: { id: String(id) } })}
    />
  );
}

export function RecentScreen() {
  const router = useRouter();
  const { items: saved, ready } = useRecentViews();
  const patches = usePostPatches();
  const items = useMemo(() => applyPatches(saved, patches), [saved, patches]);
  const [clearOpen, setClearOpen] = useState(false);

  return (
    <>
      <PostListLayout
        title="최근 본 글"
        actions={
          items.length > 0 ? (
            <AppBarAction icon={TrashIcon} accessibilityLabel="최근 본 글 모두 지우기" onPress={() => setClearOpen(true)} />
          ) : undefined
        }
        items={items}
        status={ready ? "ready" : "loading"}
        empty={<EmptyState icon={ClockIcon} title="최근 본 글이 없어요" description="글을 열어 보면 여기에 모여요" />}
        onOpen={(id) => router.push({ pathname: "/posts/[id]", params: { id: String(id) } })}
      />
      <Dialog
        visible={clearOpen}
        title="최근 본 글을 모두 지울까요?"
        tone="danger"
        cancelLabel="취소"
        confirmLabel="지우기"
        onCancel={() => setClearOpen(false)}
        onConfirm={() => {
          setClearOpen(false);
          clearRecentViews();
        }}
      />
    </>
  );
}

type LayoutProps = {
  title: string;
  actions?: React.ReactNode;
  items: PostCard[];
  status: "loading" | "error" | "ready";
  empty: React.ReactElement;
  onRetry?: () => void;
  refreshing?: boolean;
  onRefresh?: () => void;
  loadingMore?: boolean;
  onEndReached?: () => void;
  onOpen: (id: number) => void;
};

function PostListLayout({
  title,
  actions,
  items,
  status,
  empty,
  onRetry,
  refreshing = false,
  onRefresh,
  loadingMore,
  onEndReached,
  onOpen,
}: LayoutProps) {
  const c = useColors();
  const otherMenu = useOtherPostMenu();

  let placeholder;
  if (status === "loading") {
    placeholder = (
      <View style={styles.skeletons}>
        {[0, 1, 2].map((i) => (
          <SkeletonCard key={i} />
        ))}
      </View>
    );
  } else if (status === "error") {
    placeholder = (
      <View style={styles.empty}>
        <EmptyState
          title="글을 불러오지 못했어요"
          description="잠시 후 다시 시도해 주세요"
          actionLabel="다시 시도"
          onActionPress={onRetry}
        />
      </View>
    );
  } else {
    placeholder = <View style={styles.empty}>{empty}</View>;
  }

  return (
    <SafeAreaView edges={["top"]} style={[styles.screen, { backgroundColor: c.bg.default }]}>
      <AppBar title={title} actions={actions} />
      <FlatList
        data={status === "ready" ? items : []}
        keyExtractor={(p) => String(p.id)}
        ListEmptyComponent={placeholder}
        renderItem={({ item }) => (
          <PostListItem post={item} onPress={() => onOpen(item.id)} onMorePress={() => otherMenu.open(item)} />
        )}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.more}>
              <Spinner />
            </View>
          ) : undefined
        }
        onEndReached={onEndReached}
        onEndReachedThreshold={0.5}
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} /> : undefined}
        contentContainerStyle={styles.list}
      />
      <MenuSheet {...otherMenu.sheetProps} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  list: { flexGrow: 1, paddingHorizontal: space.s24, paddingTop: space.s8, paddingBottom: space.s24 },
  gap: { height: space.s20 },
  skeletons: { gap: space.s20 },
  empty: { flex: 1, justifyContent: "center", paddingVertical: space.s48 },
  more: { alignItems: "center", paddingVertical: space.s16 },
});
