import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ApiError } from "@/api/client";
import { extrasApi, type Review, type ReviewPage } from "@/api/extras";
import { myApi, type UserProfile } from "@/api/my";
import type { Direction, PostCard, PostSort } from "@/api/posts";
import AlertIcon from "@/assets/icons/alert.svg";
import DocIcon from "@/assets/icons/doc.svg";
import DownIcon from "@/assets/icons/down.svg";
import EditIcon from "@/assets/icons/edit.svg";
import LockIcon from "@/assets/icons/lock.svg";
import MoreIcon from "@/assets/icons/more.svg";
import SendIcon from "@/assets/icons/send.svg";
import StarIcon from "@/assets/icons/star.svg";
import { useAuth } from "@/auth/AuthProvider";
import {
  AppBar,
  AppBarAction,
  Avatar,
  Dialog,
  EmptyState,
  SearchBar,
  Spinner,
  TabRow,
  useToast,
} from "@/components/ui";
import { ReviewItem, ReviewSummary } from "@/features/extras/ReviewParts";
import { MenuSheet } from "@/features/posts/components/MenuSheet";
import { Thumbnail } from "@/features/posts/components/Thumbnail";
import {
  CAMPUS_NAME,
  deadlineDays,
  priceLabel,
  STATUS_LABEL,
  statusTone,
  timeAgo,
} from "@/features/posts/format";
import { applyPatches, usePostPatches } from "@/features/posts/postStore";
import { OptionSheet } from "@/features/search/components/OptionSheet";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { usePagedList } from "./usePagedList";
import { departmentName, useDepartments } from "./useDepartments";

// MY-01 · 내 프로필 (피드) (Figma 1:6949). 마이 맨 위 프로필 알약을 누르면 열림
// 사진 64 + 닉네임·학과 배지 + "캠퍼스 · 마지막 접속" + 수정(연필) → 거래 완료·받은 후기·약속 취소 → 한 줄 소개
// → 판매|구해요 탭 → 검색 → "글 n개" + 정렬 → 3칸 사진 격자(상태 배지, 가격·제목)
// PF-01 상대 프로필 (Figma 1:1541 · 받은 후기 탭 1:2227 · 더보기 1:3399 · 차단 확인 1:2338)도 이 화면을 같이 씀 (/users/[id])
// 처분 임박: 기한이 남은 판매 글(가까운 순 5개) 동그라미. 받은 후기 탭: MY-06 과 같은 요약·목록
// 상대 프로필 더보기: 프로필 공유 · 신고하기 · 차단하기(확인 후). 필터 칩은 시안에만 있어서 뺌
type ProfileTab = Direction | "REVIEW";

const DEADLINE_DAYS = 10;
const DEADLINE_MAX = 5;

const SORTS = [
  { value: "latest", label: "최신순" },
  { value: "price", label: "낮은 가격순" },
] as const;

const COLUMNS = 3;
const GRID_GAP = 2;

export function MyProfileScreen() {
  return <ProfileScreen />;
}

export function ProfileScreen({ userId }: { userId?: number }) {
  const c = useColors();
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const departments = useDepartments();
  const { width } = useWindowDimensions();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileFailed, setProfileFailed] = useState(false);
  const [tab, setTab] = useState<ProfileTab>("OFFER");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<PostSort>("latest");
  const [sortOpen, setSortOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [deadlinePosts, setDeadlinePosts] = useState<PostCard[]>([]);
  const [reviews, setReviews] = useState<ReviewPage | null | "error">(null);

  const mine = userId == null || userId === user?.id;
  const myId = mine ? (user?.id ?? 0) : userId!;
  const direction: Direction = tab === "REQUEST" ? "REQUEST" : "OFFER";
  const keyword = q.trim();
  const key = JSON.stringify({ myId, direction, keyword, sort });
  const list = usePagedList<PostCard>(key, (cursor) =>
    myApi.getUserPosts(myId, {
      direction,
      q: keyword || undefined,
      sort,
      cursor,
      size: 30,
    }),
  );

  // 처분 임박: 판매 글 중 기한이 오늘~10일 안, 거래 중·끝난 글 제외, 가까운 순 5개
  useEffect(() => {
    if (!myId) return;
    myApi
      .getUserPosts(myId, { direction: "OFFER", size: 50 })
      .then((p) =>
        setDeadlinePosts(
          p.items
            .filter((x) => {
              const d = deadlineDays(x.deadline);
              return (
                d != null &&
                d <= DEADLINE_DAYS &&
                (x.status === "ON_SALE" || x.status === "AVAILABLE")
              );
            })
            .sort((a, b) => (a.deadline! < b.deadline! ? -1 : 1))
            .slice(0, DEADLINE_MAX),
        ),
      )
      .catch(() => {});
  }, [myId]);

  // 받은 후기 탭을 처음 열 때 불러옴
  const [reviewAttempt, setReviewAttempt] = useState(0);
  const wantReviews = tab === "REVIEW";
  useEffect(() => {
    if (!wantReviews || !myId) return;
    let alive = true;
    extrasApi
      .getUserReviews(mine ? "me" : myId)
      .then((r) => alive && setReviews(r))
      .catch(() => alive && setReviews("error"));
    return () => {
      alive = false;
    };
  }, [wantReviews, myId, mine, reviewAttempt]);
  const loadReviews = () => {
    setReviews(null);
    setReviewAttempt((a) => a + 1);
  };

  const block = async () => {
    setBlockOpen(false);
    if (!profile) return;
    try {
      await extrasApi.block(profile.id);
      toast.show(`${profile.nickname}님을 차단했어요`);
      if (router.canGoBack()) router.back();
    } catch (e) {
      toast.show(
        e instanceof ApiError && e.code === "ALREADY_EXISTS"
          ? "이미 차단한 사용자예요"
          : "차단하지 못했어요. 잠시 후 다시 시도해 주세요",
      );
    }
  };

  const menuItems = profile
    ? [
        {
          label: "프로필 공유",
          icon: SendIcon,
          onPress: () => {
            Share.share({
              message: `[수정마켓] ${profile.nickname}님의 프로필`,
            }).catch(() => {});
          },
        },
        {
          label: "신고하기",
          icon: AlertIcon,
          danger: true,
          onPress: () =>
            router.push({
              pathname: "/report",
              params: { type: "USER", id: String(profile.id) },
            }),
        },
        {
          label: "차단하기",
          icon: LockIcon,
          danger: true,
          onPress: () => setBlockOpen(true),
        },
      ]
    : [];
  const patches = usePostPatches();
  const items = useMemo(
    () => applyPatches(list.items, patches),
    [list.items, patches],
  );

  // 프로필 수정에서 돌아오면 다시 불러옴
  const { reload } = list;
  const [focusedOnce, setFocusedOnce] = useState(false);
  useFocusEffect(
    useCallback(() => {
      if (!myId) return;
      myApi
        .getUser(myId)
        .then((p) => {
          setProfile(p);
          setProfileFailed(false);
        })
        .catch(() => setProfileFailed(true));
      if (focusedOnce) reload();
      else setFocusedOnce(true);
    }, [myId, focusedOnce, reload]),
  );

  const tile = (width - GRID_GAP * (COLUMNS - 1)) / COLUMNS;
  const badge = profile
    ? departmentName(departments, profile.departments[0])
    : "";

  const header = profile ? (
    <View style={styles.header}>
      <View style={styles.top}>
        <Avatar size={64} uri={profile.profileImageUrl} />
        <View style={styles.flex}>
          <View style={styles.nameRow}>
            <Text
              numberOfLines={1}
              style={[
                typography.title20Bold,
                styles.shrink,
                { color: c.text.primary },
              ]}
            >
              {profile.nickname}
            </Text>
            {badge ? (
              <View
                style={[styles.dept, { backgroundColor: c.bg.brandSubtle }]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    typography.body312Medium,
                    { color: c.text.onSecondary },
                  ]}
                >
                  {badge}
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>
            {CAMPUS_NAME[profile.campus]} 캠퍼스
            {profile.lastSeenAt ? ` · ${timeAgo(profile.lastSeenAt)} 접속` : ""}
          </Text>
        </View>
        {mine ? (
          <Pressable
            role="button"
            accessibilityLabel="프로필 수정"
            onPress={() => router.push("/my/edit")}
            style={({ pressed }) => [
              styles.edit,
              { backgroundColor: c.bg.subtle },
              pressed && styles.pressed,
            ]}
          >
            <EditIcon width={24} height={24} color={c.icon.default} />
          </Pressable>
        ) : null}
      </View>

      <View style={[styles.stats, { backgroundColor: c.bg.subtle }]}>
        <Stat label="거래 완료" value={profile.completedCount} />
        <Stat
          label="받은 후기"
          value={profile.reviewCount ?? 0}
          onPress={() => setTab("REVIEW")}
        />
        <Stat label="약속 취소" value={profile.cancelCount} />
      </View>

      {profile.bio ? (
        <Text style={[typography.body214Regular, { color: c.text.primary }]}>
          {profile.bio}
        </Text>
      ) : mine ? (
        <Pressable role="button" onPress={() => router.push("/my/edit")}>
          <Text style={[typography.body214Regular, { color: c.text.tertiary }]}>
            한 줄 소개를 적어 보세요
          </Text>
        </Pressable>
      ) : null}

      {deadlinePosts.length > 0 ? (
        <View style={styles.deadline}>
          <Text style={[typography.title16Bold, { color: c.text.primary }]}>
            처분 임박
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.stories}
          >
            {deadlinePosts.map((p) => (
              <DeadlineStory
                key={p.id}
                post={p}
                onPress={() =>
                  router.push({
                    pathname: "/posts/[id]",
                    params: { id: String(p.id) },
                  })
                }
              />
            ))}
          </ScrollView>
        </View>
      ) : null}

      <TabRow
        tabs={[
          { value: "OFFER", label: "판매" },
          { value: "REQUEST", label: "구해요" },
          { value: "REVIEW", label: `후기 ${profile.reviewCount ?? 0}` },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "REVIEW" ? (
        reviews && reviews !== "error" && reviews.reviewCount > 0 ? (
          <ReviewSummary data={reviews} />
        ) : null
      ) : (
        <>
          <SearchBar
            value={q}
            onChangeText={setQ}
            placeholder="이 사람의 글 검색"
            returnKeyType="search"
          />
          <View style={styles.countRow}>
            <Text
              style={[
                typography.body214Bold,
                styles.flex,
                { color: c.text.primary },
              ]}
            >
              글 {items.length}
              {list.hasMore ? "+" : ""}개
            </Text>
            <Pressable
              role="button"
              hitSlop={8}
              onPress={() => setSortOpen(true)}
              style={styles.sort}
            >
              <Text
                style={[typography.body214Medium, { color: c.text.secondary }]}
              >
                {SORTS.find((s) => s.value === sort)?.label}
              </Text>
              <DownIcon width={16} height={16} color={c.icon.secondary} />
            </Pressable>
          </View>
        </>
      )}
    </View>
  ) : undefined;

  let empty;
  if (tab === "REVIEW") {
    empty = (
      <View style={styles.empty}>
        {reviews === null ? (
          <Spinner />
        ) : reviews === "error" ? (
          <EmptyState
            title="후기를 불러오지 못했어요"
            actionLabel="다시 시도"
            onActionPress={loadReviews}
          />
        ) : (
          <EmptyState icon={StarIcon} title="아직 받은 후기가 없어요" />
        )}
      </View>
    );
  } else if (list.status === "loading") {
    empty = (
      <View style={styles.empty}>
        <Spinner />
      </View>
    );
  } else if (list.status === "error") {
    empty = (
      <View style={styles.empty}>
        <EmptyState
          title="글을 불러오지 못했어요"
          actionLabel="다시 시도"
          onActionPress={list.retry}
        />
      </View>
    );
  } else {
    empty = (
      <View style={styles.empty}>
        <EmptyState
          icon={DocIcon}
          title={
            keyword
              ? "조건에 맞는 글이 없어요"
              : tab === "OFFER"
                ? "판매 글이 없어요"
                : "구해요 글이 없어요"
          }
        />
      </View>
    );
  }

  return (
    <SafeAreaView
      edges={["top"]}
      style={[styles.screen, { backgroundColor: c.bg.default }]}
    >
      <AppBar
        title="프로필"
        actions={
          !mine && profile ? (
            <AppBarAction
              icon={MoreIcon}
              accessibilityLabel="더보기"
              onPress={() => setMenuOpen(true)}
            />
          ) : undefined
        }
      />
      {!profile ? (
        <View style={styles.center}>
          {profileFailed ? (
            <EmptyState
              title="프로필을 불러오지 못했어요"
              description="잠시 후 다시 시도해 주세요"
              actionLabel="다시 시도"
              onActionPress={() => {
                setProfileFailed(false);
                myApi
                  .getUser(myId)
                  .then(setProfile)
                  .catch(() => setProfileFailed(true));
              }}
            />
          ) : (
            <Spinner />
          )}
        </View>
      ) : tab === "REVIEW" ? (
        <FlatList<Review>
          key="reviews"
          data={reviews && reviews !== "error" ? reviews.items : []}
          keyExtractor={(r) => String(r.id)}
          ListHeaderComponent={header}
          ListEmptyComponent={empty}
          renderItem={({ item }) => (
            <View style={styles.reviewItem}>
              <ReviewItem
                review={item}
                onOpenPost={(id) =>
                  router.push({
                    pathname: "/posts/[id]",
                    params: { id: String(id) },
                  })
                }
              />
            </View>
          )}
          contentContainerStyle={styles.list}
        />
      ) : (
        <FlatList
          key="posts"
          data={list.status === "ready" ? items : []}
          keyExtractor={(p) => String(p.id)}
          numColumns={COLUMNS}
          ListHeaderComponent={header}
          ListEmptyComponent={empty}
          columnWrapperStyle={styles.gridRow}
          renderItem={({ item }) => (
            <GridTile
              post={item}
              size={tile}
              onPress={() =>
                router.push({
                  pathname: "/posts/[id]",
                  params: { id: String(item.id) },
                })
              }
            />
          )}
          ListFooterComponent={
            list.loadingMore ? (
              <View style={styles.more}>
                <Spinner />
              </View>
            ) : undefined
          }
          onEndReached={list.loadMore}
          onEndReachedThreshold={0.5}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        />
      )}
      <MenuSheet
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        items={menuItems}
      />
      <Dialog
        visible={blockOpen}
        title={`${profile?.nickname ?? ""}님을 차단할까요?`}
        body={"차단하면 서로의 글이 보이지 않고\n채팅도 할 수 없어요"}
        tone="danger"
        cancelLabel="취소"
        confirmLabel="차단"
        onCancel={() => setBlockOpen(false)}
        onConfirm={block}
      />
      <OptionSheet
        visible={sortOpen}
        onClose={() => setSortOpen(false)}
        title="정렬"
        options={SORTS}
        value={sort}
        onChange={setSort}
      />
    </SafeAreaView>
  );
}

function Stat({
  label,
  value,
  onPress,
}: {
  label: string;
  value: number;
  onPress?: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      role={onPress ? "button" : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={styles.stat}
      accessibilityLabel={`${label} ${value}`}
    >
      <Text style={[typography.title18Bold, { color: c.text.primary }]}>
        {value}
      </Text>
      <Text style={[typography.body312Regular, { color: c.text.secondary }]}>
        {label}
      </Text>
    </Pressable>
  );
}

// 처분 임박 동그라미: 사진 64 + 빨간 테두리, 아래 D-n(빨강)·제목
function DeadlineStory({
  post,
  onPress,
}: {
  post: PostCard;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      role="button"
      accessibilityLabel={`${post.title}, 처분 기한 ${deadlineLabelOf(post)}`}
      onPress={onPress}
      style={({ pressed }) => [styles.story, pressed && styles.pressed]}
    >
      <View style={[styles.storyRing, { borderColor: c.action.danger }]}>
        <Thumbnail uri={post.thumbnailUrl} size={60} radius={30} />
      </View>
      <Text style={[typography.body312Bold, { color: c.text.danger }]}>
        {deadlineLabelOf(post)}
      </Text>
      <Text
        numberOfLines={1}
        style={[
          typography.body410Regular,
          styles.storyTitle,
          { color: c.text.secondary },
        ]}
      >
        {post.title}
      </Text>
    </Pressable>
  );
}

function deadlineLabelOf(p: PostCard) {
  const n = deadlineDays(p.deadline);
  return n == null ? "" : n === 0 ? "D-Day" : `D-${n}`;
}

// 3칸 격자 사진. 왼쪽 위 상태 배지(판매 중은 숨김), 아래 어두운 띠에 가격·제목
function GridTile({
  post,
  size,
  onPress,
}: {
  post: PostCard;
  size: number;
  onPress: () => void;
}) {
  const c = useColors();
  const showStatus = statusTone(post.status) !== "active";
  return (
    <Pressable
      role="button"
      accessibilityLabel={`${post.title}, ${priceLabel(post)}, ${STATUS_LABEL[post.status]}`}
      onPress={onPress}
      style={({ pressed }) => [
        { width: size, height: size },
        pressed && styles.pressed,
      ]}
    >
      <Thumbnail uri={post.thumbnailUrl} size={size} radius={0} />
      {showStatus ? (
        <View style={[styles.tileStatus, { backgroundColor: c.bg.inverse }]}>
          <Text style={[typography.body410Medium, { color: c.text.onBrand }]}>
            {STATUS_LABEL[post.status]}
          </Text>
        </View>
      ) : null}
      <View style={styles.tileShade}>
        <Text
          numberOfLines={1}
          style={[typography.title16Bold, { color: c.text.onBrand }]}
        >
          {priceLabel(post)}
        </Text>
        <Text
          numberOfLines={1}
          style={[typography.body312Regular, { color: c.text.onBrand }]}
        >
          {post.title}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: space.s24,
  },
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  pressed: { opacity: 0.6 },
  header: {
    gap: space.s16,
    paddingHorizontal: space.s24,
    paddingTop: space.s8,
    paddingBottom: space.s12,
  },
  top: { flexDirection: "row", alignItems: "center", gap: space.s16 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: space.s6 },
  dept: {
    flexShrink: 1,
    paddingHorizontal: space.s6,
    paddingVertical: space.s2,
    borderRadius: radius.full,
  },
  edit: {
    width: 48,
    height: 48,
    borderRadius: radius.r12,
    alignItems: "center",
    justifyContent: "center",
  },
  stats: {
    flexDirection: "row",
    paddingVertical: space.s12,
    borderRadius: radius.r12,
  },
  stat: { flex: 1, alignItems: "center", gap: space.s2 },
  countRow: { flexDirection: "row", alignItems: "center" },
  sort: { flexDirection: "row", alignItems: "center", gap: space.s2 },
  list: { flexGrow: 1, paddingBottom: space.s24 },
  gridRow: { gap: GRID_GAP, marginBottom: GRID_GAP },
  empty: { flex: 1, justifyContent: "center", paddingVertical: space.s48 },
  more: { alignItems: "center", paddingVertical: space.s16 },
  reviewItem: { paddingHorizontal: space.s24 },
  deadline: { gap: space.s12 },
  stories: { gap: space.s12 },
  story: { width: 76, alignItems: "center", gap: space.s4 },
  storyRing: { padding: 2, borderWidth: 2, borderRadius: 34 },
  storyTitle: { maxWidth: 76, textAlign: "center" },
  tileStatus: {
    position: "absolute",
    top: space.s6,
    left: space.s6,
    paddingHorizontal: space.s6,
    paddingVertical: space.s2,
    borderRadius: radius.r4,
  },
  tileShade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: space.s8,
    paddingTop: space.s6,
    paddingBottom: space.s6,
    backgroundColor: "rgba(21, 18, 31, 0.45)",
  },
});
