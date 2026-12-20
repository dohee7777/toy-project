import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { extrasApi, type Review, type ReviewPage } from "@/api/extras";
import StarIcon from "@/assets/icons/star.svg";
import { AppBar, EmptyState, Spinner } from "@/components/ui";
import { space } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { ReviewItem, ReviewSummary } from "./ReviewParts";

// MY-06 받은 후기 (Figma 1:6887). 마이·내 프로필의 [받은 후기], 후기 받음 알림에서 들어옴
export function ReceivedReviewsScreen() {
  const c = useColors();
  const [data, setData] = useState<ReviewPage | null | "error">(null);
  const [more, setMore] = useState(false);

  // 처음 불러오기는 effect 에서, 다시 시도는 비우고 다시 불러옴
  const fetchData = useCallback(() => {
    extrasApi
      .getUserReviews("me")
      .then(setData)
      .catch(() => setData("error"));
  }, []);
  useEffect(fetchData, [fetchData]);
  const load = () => {
    setData(null);
    fetchData();
  };

  const loadMore = async () => {
    if (!data || data === "error" || !data.nextCursor || more) return;
    setMore(true);
    try {
      const next = await extrasApi.getUserReviews("me", data.nextCursor);
      setData({ ...data, items: [...data.items, ...next.items], nextCursor: next.nextCursor });
    } catch {
      // 다음에 끝에 닿으면 다시 시도
    }
    setMore(false);
  };

  const openPost = (id: number) => router.push({ pathname: "/posts/[id]", params: { id: String(id) } });

  return (
    <SafeAreaView edges={["top"]} style={[styles.screen, { backgroundColor: c.bg.default }]}>
      <AppBar title="받은 후기" />
      {data === null ? (
        <View style={styles.center}>
          <Spinner />
        </View>
      ) : data === "error" ? (
        <View style={styles.center}>
          <EmptyState title="후기를 불러오지 못했어요" actionLabel="다시 시도" onActionPress={load} />
        </View>
      ) : data.reviewCount === 0 ? (
        <View style={styles.center}>
          <EmptyState icon={StarIcon} title="아직 받은 후기가 없어요" description="거래를 마치면 상대가 후기를 남길 수 있어요" />
        </View>
      ) : (
        <FlatList<Review>
          data={data.items}
          keyExtractor={(r) => String(r.id)}
          ListHeaderComponent={<ReviewSummary data={data} />}
          renderItem={({ item }) => <ReviewItem review={item} onOpenPost={openPost} />}
          ItemSeparatorComponent={() => <View style={[styles.sep, { backgroundColor: c.border.divider }]} />}
          ListFooterComponent={more ? <Spinner /> : undefined}
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          contentContainerStyle={styles.list}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.s24 },
  list: { paddingHorizontal: space.s24, paddingTop: space.s8, paddingBottom: space.s32 },
  sep: { height: 1 },
});
