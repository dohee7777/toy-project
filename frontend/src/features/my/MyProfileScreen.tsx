import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { myApi, type UserProfile } from "@/api/my";
import type { Direction, PostCard, PostSort } from "@/api/posts";
import DocIcon from "@/assets/icons/doc.svg";
import DownIcon from "@/assets/icons/down.svg";
import EditIcon from "@/assets/icons/edit.svg";
import { useAuth } from "@/auth/AuthProvider";
import { AppBar, Avatar, EmptyState, SearchBar, Spinner, TabRow } from "@/components/ui";
import { Thumbnail } from "@/features/posts/components/Thumbnail";
import { CAMPUS_NAME, priceLabel, STATUS_LABEL, statusTone, timeAgo } from "@/features/posts/format";
import { applyPatches, usePostPatches } from "@/features/posts/postStore";
import { OptionSheet } from "@/features/search/components/OptionSheet";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { usePagedList } from "./usePagedList";
import { departmentName, useDepartments } from "./useDepartments";

// MY-01 · 내 프로필 (피드) (Figma 1:6949). 마이 맨 위 프로필 알약을 누르면 열림
// 사진 64 + 닉네임·학과 배지 + "캠퍼스 · 마지막 접속" + 수정(연필) → 거래 완료·받은 후기·약속 취소 → 한 줄 소개
// → 판매|구해요 탭 → 검색 → "글 n개" + 정렬 → 3칸 사진 격자(상태 배지, 가격·제목)
// 처분 임박(⭐ deadline)·받은 후기 탭(⭐ 후기)·필터 칩은 서버 API가 열리면 추가
// 다른 사람 프로필(PF-01)도 같은 API(GET /users/{id}, /users/{id}/posts)라 나중에 이 화면을 나눠 쓸 수 있음
const TABS = [
  { value: "OFFER", label: "판매" },
  { value: "REQUEST", label: "구해요" },
] as const;

const SORTS = [
  { value: "latest", label: "최신순" },
  { value: "price", label: "낮은 가격순" },
] as const;

const COLUMNS = 3;
const GRID_GAP = 2;

export function MyProfileScreen() {
  const c = useColors();
  const router = useRouter();
  const { user } = useAuth();
  const departments = useDepartments();
  const { width } = useWindowDimensions();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileFailed, setProfileFailed] = useState(false);
  const [direction, setDirection] = useState<Direction>("OFFER");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<PostSort>("latest");
  const [sortOpen, setSortOpen] = useState(false);

  const myId = user?.id ?? 0;
  const keyword = q.trim();
  const key = JSON.stringify({ myId, direction, keyword, sort });
  const list = usePagedList<PostCard>(key, (cursor) =>
    myApi.getUserPosts(myId, { direction, q: keyword || undefined, sort, cursor, size: 30 }),
  );
  const patches = usePostPatches();
  const items = useMemo(() => applyPatches(list.items, patches), [list.items, patches]);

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
  const badge = profile ? departmentName(departments, profile.departments[0]) : "";

  const header = profile ? (
    <View style={styles.header}>
      <View style={styles.top}>
        <Avatar size={64} uri={profile.profileImageUrl} />
        <View style={styles.flex}>
          <View style={styles.nameRow}>
            <Text numberOfLines={1} style={[typography.title20Bold, styles.shrink, { color: c.text.primary }]}>
              {profile.nickname}
            </Text>
            {badge ? (
              <View style={[styles.dept, { backgroundColor: c.bg.brandSubtle }]}>
                <Text numberOfLines={1} style={[typography.body312Medium, { color: c.text.onSecondary }]}>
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
        <Pressable
          role="button"
          accessibilityLabel="프로필 수정"
          onPress={() => router.push("/my/edit")}
          style={({ pressed }) => [styles.edit, { backgroundColor: c.bg.subtle }, pressed && styles.pressed]}
        >
          <EditIcon width={24} height={24} color={c.icon.default} />
        </Pressable>
      </View>

      <View style={[styles.stats, { backgroundColor: c.bg.subtle }]}>
        <Stat label="거래 완료" value={profile.completedCount} />
        <Stat label="받은 후기" value={profile.reviewCount ?? 0} />
        <Stat label="약속 취소" value={profile.cancelCount} />
      </View>

      {profile.bio ? (
        <Text style={[typography.body214Regular, { color: c.text.primary }]}>{profile.bio}</Text>
      ) : (
        <Pressable role="button" onPress={() => router.push("/my/edit")}>
          <Text style={[typography.body214Regular, { color: c.text.tertiary }]}>한 줄 소개를 적어 보세요</Text>
        </Pressable>
      )}

      <TabRow tabs={TABS} value={direction} onChange={setDirection} />
      <SearchBar value={q} onChangeText={setQ} placeholder="이 사람의 글 검색" returnKeyType="search" />
      <View style={styles.countRow}>
        <Text style={[typography.body214Bold, styles.flex, { color: c.text.primary }]}>
          글 {items.length}
          {list.hasMore ? "+" : ""}개
        </Text>
        <Pressable role="button" hitSlop={8} onPress={() => setSortOpen(true)} style={styles.sort}>
          <Text style={[typography.body214Medium, { color: c.text.secondary }]}>
            {SORTS.find((s) => s.value === sort)?.label}
          </Text>
          <DownIcon width={16} height={16} color={c.icon.secondary} />
        </Pressable>
      </View>
    </View>
  ) : undefined;

  let empty;
  if (list.status === "loading") {
    empty = (
      <View style={styles.empty}>
        <Spinner />
      </View>
    );
  } else if (list.status === "error") {
    empty = (
      <View style={styles.empty}>
        <EmptyState title="글을 불러오지 못했어요" actionLabel="다시 시도" onActionPress={list.retry} />
      </View>
    );
  } else {
    empty = (
      <View style={styles.empty}>
        <EmptyState
          icon={DocIcon}
          title={keyword ? "조건에 맞는 글이 없어요" : direction === "OFFER" ? "판매 글이 없어요" : "구해요 글이 없어요"}
        />
      </View>
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={[styles.screen, { backgroundColor: c.bg.default }]}>
      <AppBar title="프로필" />
      {!profile ? (
        <View style={styles.center}>
          {profileFailed ? (
            <EmptyState
              title="프로필을 불러오지 못했어요"
              description="잠시 후 다시 시도해 주세요"
              actionLabel="다시 시도"
              onActionPress={() => {
                setProfileFailed(false);
                myApi.getUser(myId).then(setProfile).catch(() => setProfileFailed(true));
              }}
            />
          ) : (
            <Spinner />
          )}
        </View>
      ) : (
        <FlatList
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
              onPress={() => router.push({ pathname: "/posts/[id]", params: { id: String(item.id) } })}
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

function Stat({ label, value }: { label: string; value: number }) {
  const c = useColors();
  return (
    <View style={styles.stat} accessibilityLabel={`${label} ${value}`}>
      <Text style={[typography.title18Bold, { color: c.text.primary }]}>{value}</Text>
      <Text style={[typography.body312Regular, { color: c.text.secondary }]}>{label}</Text>
    </View>
  );
}

// 3칸 격자 사진. 왼쪽 위 상태 배지(판매 중은 숨김), 아래 어두운 띠에 가격·제목
function GridTile({ post, size, onPress }: { post: PostCard; size: number; onPress: () => void }) {
  const c = useColors();
  const showStatus = statusTone(post.status) !== "active";
  return (
    <Pressable
      role="button"
      accessibilityLabel={`${post.title}, ${priceLabel(post)}, ${STATUS_LABEL[post.status]}`}
      onPress={onPress}
      style={({ pressed }) => [{ width: size, height: size }, pressed && styles.pressed]}
    >
      <Thumbnail uri={post.thumbnailUrl} size={size} radius={0} />
      {showStatus ? (
        <View style={[styles.tileStatus, { backgroundColor: c.bg.inverse }]}>
          <Text style={[typography.body410Medium, { color: c.text.onBrand }]}>{STATUS_LABEL[post.status]}</Text>
        </View>
      ) : null}
      <View style={styles.tileShade}>
        <Text numberOfLines={1} style={[typography.title16Bold, { color: c.text.onBrand }]}>
          {priceLabel(post)}
        </Text>
        <Text numberOfLines={1} style={[typography.body312Regular, { color: c.text.onBrand }]}>
          {post.title}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.s24 },
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  pressed: { opacity: 0.6 },
  header: { gap: space.s16, paddingHorizontal: space.s24, paddingTop: space.s8, paddingBottom: space.s12 },
  top: { flexDirection: "row", alignItems: "center", gap: space.s16 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: space.s6 },
  dept: { flexShrink: 1, paddingHorizontal: space.s6, paddingVertical: space.s2, borderRadius: radius.full },
  edit: { width: 48, height: 48, borderRadius: radius.r12, alignItems: "center", justifyContent: "center" },
  stats: { flexDirection: "row", paddingVertical: space.s12, borderRadius: radius.r12 },
  stat: { flex: 1, alignItems: "center", gap: space.s2 },
  countRow: { flexDirection: "row", alignItems: "center" },
  sort: { flexDirection: "row", alignItems: "center", gap: space.s2 },
  list: { flexGrow: 1, paddingBottom: space.s24 },
  gridRow: { gap: GRID_GAP, marginBottom: GRID_GAP },
  empty: { flex: 1, justifyContent: "center", paddingVertical: space.s48 },
  more: { alignItems: "center", paddingVertical: space.s16 },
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
