import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { ApiError } from "@/api/client";
import { extrasApi } from "@/api/extras";
import type { Direction, PostSort } from "@/api/posts";
import { useAuth } from "@/auth/AuthProvider";
import BellIcon from "@/assets/icons/bell.svg";
import DownIcon from "@/assets/icons/down.svg";
import SearchIcon from "@/assets/icons/search.svg";
import { EmptyState, Spinner, TabRow, useToast } from "@/components/ui";
import { PostListItem } from "@/features/posts/components/PostListItem";
import { SkeletonCard } from "@/features/posts/components/Skeleton";
import { useOtherPostMenu } from "@/features/posts/useOtherPostMenu";
import { usePostList } from "@/features/posts/usePostList";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { FilterSheet } from "./components/FilterSheet";
import { OptionSheet } from "./components/OptionSheet";
import { SearchHeader } from "./components/SearchHeader";
import { addRecentSearch } from "./recentSearches";
import {
  isFiltered,
  searchStore,
  toPostQuery,
  useSearchState,
  type Filters,
} from "./searchStore";

// HM-03 검색 결과 (Figma 1:1460, 정렬 1:3216, 결과 없음 1:1722)
// 내놓아요/구해요 탭 + 글 카드 목록(무한 스크롤). 결과가 없으면 [구해요 글 올리기]
// 파라미터: q(검색어), preset(홈 [전체 보기]: giveaway=나눔만, rent=대여만)
// 라우트: 검색 탭 안 /search/results (검색어로 들어옴), 탭 밖 /browse (홈 [전체 보기]로 들어옴, 뒤로 가면 홈)
type Preset = "giveaway" | "rent";

const TABS = [
  { value: "OFFER", label: "내놓아요" },
  { value: "REQUEST", label: "구해요" },
] as const;

// 명세 sort 값: latest·price(낮은 순)·deadline(⭐ 처분 기한 임박순, 기한 없는 글은 뒤)
const SORTS = [
  { value: "latest", label: "최신순" },
  { value: "price", label: "가격 낮은 순" },
  { value: "deadline", label: "처분 기한 임박순" },
] as const;

function applyPreset(f: Filters, preset?: Preset): Filters {
  if (preset === "giveaway") return { ...f, giveawayOnly: true };
  if (preset === "rent") return { ...f, methods: ["RENT"] };
  return f;
}

export function SearchResultsScreen() {
  const c = useColors();
  const router = useRouter();
  const params = useLocalSearchParams<{ q?: string; preset?: Preset }>();
  const q = params.q ?? "";
  const { campus, filters: savedFilters, sort } = useSearchState();

  const [input, setInput] = useState(q);
  const [direction, setDirection] = useState<Direction>("OFFER");
  // 홈 [전체 보기]로 들어온 조건은 이 화면에서만 쓰고 검색 탭 필터에는 저장하지 않음
  const [filters, setFilters] = useState(() => applyPreset(savedFilters, params.preset));
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);

  const list = usePostList(toPostQuery(filters, { direction, campus, sort, q }));
  const menu = useOtherPostMenu();
  const { user } = useAuth();
  const toast = useToast();

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/search"));

  const submit = async () => {
    const next = input.trim();
    if (!next) return;
    await addRecentSearch(next);
    router.setParams({ q: next });
  };

  const writeRequest = () =>
    router.push({ pathname: "/posts/write", params: { direction: "REQUEST", tags: q } });

  // ⭐ 이 키워드 알림 받기 (POST /keywords). 이미 있거나 10개가 넘으면 안내
  const [keywordAdded, setKeywordAdded] = useState<string | null>(null);
  const addKeyword = async () => {
    const k = q.trim();
    if (!k || keywordAdded === k) return;
    try {
      await extrasApi.addKeyword(k);
      setKeywordAdded(k);
      toast.show(`'${k}' 키워드 알림을 켰어요`);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : null;
      if (code === "ALREADY_EXISTS") {
        setKeywordAdded(k);
        toast.show("이미 알림 받는 키워드예요");
      } else if (code === "INVALID_STATE") toast.show("키워드는 10개까지 등록할 수 있어요");
      else toast.show("키워드를 등록하지 못했어요. 잠시 후 다시 시도해 주세요");
    }
  };

  const header = (
    <View style={styles.sortRow}>
      {q.trim() ? (
        <Pressable
          role="button"
          accessibilityLabel="이 키워드 알림 받기"
          hitSlop={8}
          disabled={keywordAdded === q.trim()}
          onPress={addKeyword}
          style={[styles.sortButton, styles.keyword]}
        >
          <BellIcon width={16} height={16} color={c.icon.brand} />
          <Text numberOfLines={1} style={[typography.body312Bold, styles.shrink, { color: c.text.onSecondary }]}>
            {keywordAdded === q.trim() ? "키워드 알림 받는 중" : "이 키워드 알림 받기"}
          </Text>
        </Pressable>
      ) : null}
      <Pressable
        role="button"
        accessibilityLabel={`정렬: ${SORTS.find((s) => s.value === sort)?.label}`}
        hitSlop={8}
        onPress={() => setSortOpen(true)}
        style={styles.sortButton}
      >
        <Text style={[typography.body312Medium, { color: c.text.secondary }]}>
          {SORTS.find((s) => s.value === sort)?.label}
        </Text>
        <DownIcon width={16} height={16} color={c.icon.secondary} />
      </Pressable>
    </View>
  );

  let body;
  if (list.status === "loading") {
    body = (
      <View style={styles.skeletons}>
        {[0, 1, 2].map((i) => (
          <SkeletonCard key={i} height={91} />
        ))}
      </View>
    );
  } else if (list.status === "error") {
    body = (
      <View style={styles.center}>
        <EmptyState
          title="목록을 불러오지 못했어요"
          description="잠시 후 다시 시도해 주세요"
          actionLabel="다시 시도"
          onActionPress={list.retry}
        />
      </View>
    );
  } else {
    body = (
      <FlatList
        data={list.items}
        keyExtractor={(p) => String(p.id)}
        renderItem={({ item }) => (
          <PostListItem
            post={item}
            onPress={() => router.push({ pathname: "/posts/[id]", params: { id: String(item.id) } })}
            // 내 글 관리 메뉴는 MY-02(fe/my)에서. 검색 결과에서는 남의 글만 ⋮ 표시
            onMorePress={item.author.id === user?.id ? undefined : () => menu.open(item)}
          />
        )}
        ListHeaderComponent={header}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        contentContainerStyle={styles.listContent}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        refreshing={list.refreshing}
        onRefresh={list.refresh}
        keyboardDismissMode="on-drag"
        ListFooterComponent={
          list.loadingMore ? (
            <View style={styles.footer}>
              <Spinner />
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <EmptyState
              icon={SearchIcon}
              title="찾는 물건이 없어요"
              description={q ? "구해요 글을 올려 보세요" : "필터를 바꿔 보세요"}
              actionLabel={q ? "구해요 글 올리기" : undefined}
              onActionPress={q ? writeRequest : undefined}
            />
          </View>
        }
      />
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: c.bg.default }]}>
      <SearchHeader
        value={input}
        onChangeText={setInput}
        onSubmit={submit}
        onFilterPress={() => setFilterOpen(true)}
        filtered={isFiltered(filters)}
        onBack={goBack}
      />
      <View style={styles.tabs}>
        <TabRow tabs={TABS} value={direction} onChange={setDirection} />
      </View>
      {body}

      <FilterSheet
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        value={filters}
        onApply={(f) => {
          setFilters(f);
          if (!params.preset) searchStore.setFilters(f);
          setFilterOpen(false);
        }}
      />
      <OptionSheet<PostSort>
        visible={sortOpen}
        onClose={() => setSortOpen(false)}
        title="정렬"
        options={SORTS}
        value={sort}
        onChange={searchStore.setSort}
      />
      {menu.element}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  tabs: { paddingHorizontal: space.s24, paddingTop: space.s8 },
  sortRow: { flexDirection: "row", justifyContent: "flex-end", alignItems: "center", paddingBottom: space.s12 },
  keyword: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  sortButton: { flexDirection: "row", alignItems: "center", gap: space.s2 },
  listContent: { flexGrow: 1, paddingHorizontal: space.s24, paddingTop: space.s12, paddingBottom: space.s24 },
  gap: { height: space.s20 },
  skeletons: { paddingHorizontal: space.s24, paddingTop: space.s40, gap: space.s20 },
  center: { flex: 1, justifyContent: "center", paddingBottom: space.s48 },
  empty: { paddingTop: space.s48 },
  footer: { paddingVertical: space.s16, alignItems: "center" },
});
