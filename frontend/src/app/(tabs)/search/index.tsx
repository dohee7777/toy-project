import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Chip } from "@/components/ui";
import { FilterSheet } from "@/features/search/components/FilterSheet";
import { SearchHeader } from "@/features/search/components/SearchHeader";
import { addRecentSearch, useRecentSearches } from "@/features/search/recentSearches";
import { isFiltered, searchStore, useSearchState } from "@/features/search/searchStore";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// SR-01 검색 탭 (Figma 1:3240, 필터 1:3252)
// 검색창 + 필터 버튼 → 최근 검색어(기기 저장, 전체 삭제). 검색하면 HM-03 결과로
export default function SearchScreen() {
  const c = useColors();
  const router = useRouter();
  const { filters } = useSearchState();
  const recent = useRecentSearches();
  const [query, setQuery] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);

  // 결과 화면에서 돌아오면 최근 검색어 다시 읽기
  useFocusEffect(recent.reload);

  const search = useCallback(
    async (keyword: string) => {
      const q = keyword.trim();
      if (!q) return;
      await addRecentSearch(q);
      router.push({ pathname: "/search/results", params: { q } });
    },
    [router],
  );

  return (
    <View style={[styles.screen, { backgroundColor: c.bg.default }]}>
      <SearchHeader
        value={query}
        onChangeText={setQuery}
        onSubmit={() => search(query)}
        onFilterPress={() => setFilterOpen(true)}
        filtered={isFiltered(filters)}
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {recent.list.length > 0 ? (
          <>
            <View style={styles.titleRow}>
              <Text role="heading" style={[typography.title18Bold, styles.title, { color: c.text.primary }]}>
                최근 검색어
              </Text>
              <Pressable role="button" hitSlop={10} onPress={recent.clear}>
                <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>전체 삭제</Text>
              </Pressable>
            </View>
            <View style={styles.chips}>
              {recent.list.map((k) => (
                <Chip key={k} label={k} onPress={() => search(k)} />
              ))}
            </View>
          </>
        ) : (
          <Text style={[typography.body214Regular, { color: c.text.tertiary }]}>
            물건 이름이나 강의명·교수명으로 찾아보세요
          </Text>
        )}
      </ScrollView>

      <FilterSheet
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        value={filters}
        onApply={(f) => {
          searchStore.setFilters(f);
          setFilterOpen(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: space.s24, paddingTop: space.s16, gap: space.s12 },
  titleRow: { flexDirection: "row", alignItems: "center" },
  title: { flex: 1 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.s8 },
});
