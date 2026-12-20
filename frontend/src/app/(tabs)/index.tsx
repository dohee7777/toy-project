import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { Campus } from "@/api/auth";
import { chatSocket } from "@/api/chatSocket";
import { postsApi } from "@/api/posts";
import BellIcon from "@/assets/icons/bell.svg";
import DownIcon from "@/assets/icons/down.svg";
import InfoIcon from "@/assets/icons/info.svg";
import { useAuth } from "@/auth/AuthProvider";
import { EmptyState, SectionHeader, Segmented, Spinner } from "@/components/ui";
import { RestrictedHome } from "@/features/account/RestrictedHome";
import { HomeSections } from "@/features/extras/HomeSections";
import { CompactPostRow } from "@/features/posts/components/CompactPostRow";
import { RecentPostCard } from "@/features/posts/components/RecentPostCard";
import { SkeletonCard, SkeletonRow } from "@/features/posts/components/Skeleton";
import { CAMPUS_NAME } from "@/features/posts/format";
import { usePostList } from "@/features/posts/usePostList";
import { OptionSheet } from "@/features/search/components/OptionSheet";
import { searchStore, useSearchState } from "@/features/search/searchStore";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// HM-01 홈 (Figma 1:2599, 불러오는 중 1:2723, 글 없음 1:2924, 재인증 기간 1:2959, 캠퍼스 선택 1:3085)
// [캠퍼스 ▾] + 알림 종(새 알림 빨간 점) → (재인증 배너) → 나눔·대여 3줄 → 최신 글 무한 스크롤
// 처분 임박 Top 5·키워드 알림(⭐)은 features/extras/HomeSections.tsx
type Share = "giveaway" | "rent";

const SHARE_TABS = [
  { value: "giveaway", label: "나눔" },
  { value: "rent", label: "대여" },
] as const;

const CAMPUS_OPTIONS: { value: Campus | null; label: string }[] = [
  { value: null, label: "전체 캠퍼스" },
  { value: "SUJEONG", label: "돈암수정 캠퍼스" },
  { value: "UNJEONG", label: "운정그린 캠퍼스" },
];

// 재인증 기간이 지난 미인증 계정은 이용 제한 홈(AU-01 · 이용 제한 중)
export default function HomeRoute() {
  const { user } = useAuth();
  if (user?.verifyStatus === "UNVERIFIED") return <RestrictedHome />;
  return <HomeScreen />;
}

function HomeScreen() {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { campus } = useSearchState();
  const [share, setShare] = useState<Share>("giveaway");
  const [campusOpen, setCampusOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);

  const campusQuery = campus ?? undefined;
  const giveaway = usePostList({ campus: campusQuery, giveawayOnly: true, hideDone: true, size: 3 });
  const rent = usePostList({ campus: campusQuery, methods: ["RENT"], direction: "OFFER", hideDone: true, size: 3 });
  const latest = usePostList({ campus: campusQuery });
  const shareList = share === "giveaway" ? giveaway : rent;

  // 새 알림이 오면 종 빨간 점을 바로 켬
  useEffect(() => chatSocket.subscribe((e) => e.type === "NOTIFICATION" && setUnread((n) => n + 1)), []);

  useFocusEffect(
    useCallback(() => {
      postsApi
        .getUnreadNotificationCount()
        .then(({ count }) => setUnread(count))
        .catch(() => {});
    }, []),
  );

  const reverify = user?.verifyStatus === "REVERIFY_REQUIRED" || user?.isReverifyPeriod;
  const campusTitle = campus ? `${CAMPUS_NAME[campus]} 캠퍼스` : "전체 캠퍼스";
  const openPost = (id: number) => router.push({ pathname: "/posts/[id]", params: { id: String(id) } });

  const refresh = () => {
    giveaway.refresh();
    rent.refresh();
    latest.refresh();
    setRefreshKey((k) => k + 1);
  };

  const header = (
    <View style={[styles.header, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <Pressable
          role="button"
          accessibilityLabel={`캠퍼스 선택, 지금 ${campusTitle}`}
          onPress={() => setCampusOpen(true)}
          style={styles.campus}
        >
          <Text style={[typography.title20Bold, { color: c.text.primary }]}>{campusTitle}</Text>
          <DownIcon width={20} height={20} color={c.icon.default} />
        </Pressable>
        <Pressable
          role="button"
          accessibilityLabel={unread > 0 ? "알림, 새 알림 있음" : "알림"}
          hitSlop={10}
          onPress={() => router.push("/notifications")}
        >
          <BellIcon width={24} height={24} color={c.icon.default} />
          {unread > 0 ? <View style={[styles.dot, { backgroundColor: c.icon.danger }]} /> : null}
        </Pressable>
      </View>

      {reverify ? (
        <Pressable
          role="button"
          onPress={() => router.push("/reverify")}
          style={[styles.banner, { backgroundColor: c.bg.brandSubtle }]}
        >
          <InfoIcon width={20} height={20} color={c.icon.default} />
          <Text style={[typography.body312Medium, styles.bannerText, { color: c.text.primary }]}>
            재인증 기간이에요
          </Text>
          <Text style={[typography.body312Bold, { color: c.text.onSecondary }]}>인증하기</Text>
        </Pressable>
      ) : null}

      <HomeSections
        campus={campus}
        refreshKey={refreshKey}
        onOpen={openPost}
        onKeywords={() => router.push("/my/keywords")}
      />

      <View style={styles.section}>
        <SectionHeader
          title="나눔·대여"
          onActionPress={() =>
            router.push({ pathname: "/browse", params: { preset: share } })
          }
        />
        <Segmented options={SHARE_TABS} value={share} onChange={setShare} />
        {shareList.status === "loading" ? (
          [0, 1, 2].map((i) => <SkeletonRow key={i} />)
        ) : shareList.items.length === 0 ? (
          <Text style={[typography.body214Regular, styles.shareEmpty, { color: c.text.tertiary }]}>
            {share === "giveaway" ? "지금 나눔 중인 글이 없어요" : "지금 대여 중인 글이 없어요"}
          </Text>
        ) : (
          shareList.items.map((p) => (
            <CompactPostRow key={p.id} post={p} onPress={() => openPost(p.id)} />
          ))
        )}
      </View>

      <Text role="heading" style={[typography.title18Bold, styles.recentTitle, { color: c.text.primary }]}>
        최신 글
      </Text>
      {latest.status === "loading" ? (
        <View style={styles.cards}>
          {[0, 1, 2].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </View>
      ) : null}
    </View>
  );

  const allEmpty =
    latest.status === "ready" && latest.items.length === 0 && giveaway.items.length === 0 && rent.items.length === 0;

  if (allEmpty) {
    return (
      <View style={[styles.screen, { backgroundColor: c.bg.default, paddingTop: insets.top }]}>
        <View style={styles.topBar}>
          <Pressable role="button" onPress={() => setCampusOpen(true)} style={styles.campus}>
            <Text style={[typography.title20Bold, { color: c.text.primary }]}>{campusTitle}</Text>
            <DownIcon width={20} height={20} color={c.icon.default} />
          </Pressable>
        </View>
        <View style={styles.center}>
          <EmptyState
            title="아직 올라온 글이 없어요"
            description="첫 글을 올려 보세요"
            actionLabel="글쓰기"
            onActionPress={() => router.navigate("/write")}
          />
        </View>
        <CampusSheet visible={campusOpen} onClose={() => setCampusOpen(false)} value={campus} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: c.bg.default }]}>
      <FlatList
        data={latest.status === "ready" ? latest.items : []}
        keyExtractor={(p) => String(p.id)}
        renderItem={({ item }) => <RecentPostCard post={item} onPress={() => openPost(item.id)} />}
        ListHeaderComponent={header}
        ItemSeparatorComponent={() => <View style={styles.cardGap} />}
        contentContainerStyle={styles.listContent}
        onEndReached={latest.loadMore}
        onEndReachedThreshold={0.5}
        refreshing={latest.refreshing}
        onRefresh={refresh}
        ListFooterComponent={
          latest.loadingMore ? (
            <View style={styles.footer}>
              <Spinner />
            </View>
          ) : latest.status === "error" ? (
            <EmptyState
              title="목록을 불러오지 못했어요"
              actionLabel="다시 시도"
              onActionPress={latest.retry}
            />
          ) : undefined
        }
      />
      <CampusSheet visible={campusOpen} onClose={() => setCampusOpen(false)} value={campus} />
    </View>
  );
}

function CampusSheet({ visible, onClose, value }: { visible: boolean; onClose: () => void; value: Campus | null }) {
  return (
    <OptionSheet<Campus | null>
      visible={visible}
      onClose={onClose}
      title="캠퍼스"
      options={CAMPUS_OPTIONS}
      value={value}
      onChange={searchStore.setCampus}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { marginHorizontal: -space.s24 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s16,
    paddingHorizontal: space.s24,
    paddingVertical: space.s14,
  },
  campus: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.s2 },
  dot: { position: "absolute", top: 1, right: 2, width: 6, height: 6, borderRadius: 3 },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s8,
    marginHorizontal: space.s24,
    marginBottom: space.s12,
    paddingHorizontal: space.s14,
    paddingVertical: space.s12,
    borderRadius: radius.r12,
  },
  bannerText: { flex: 1 },
  section: { gap: space.s12, paddingHorizontal: space.s24, paddingTop: space.s16, paddingBottom: 28 },
  shareEmpty: { paddingVertical: space.s12, textAlign: "center" },
  recentTitle: { paddingHorizontal: space.s24, paddingBottom: space.s12 },
  cards: { gap: space.s12, paddingHorizontal: space.s24 },
  listContent: { paddingHorizontal: space.s24, paddingBottom: space.s24 },
  cardGap: { height: space.s12 },
  center: { flex: 1, justifyContent: "center", paddingBottom: space.s48 },
  footer: { paddingVertical: space.s16, alignItems: "center" },
});
