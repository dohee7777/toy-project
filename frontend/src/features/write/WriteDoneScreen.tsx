import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { postsApi, type Direction, type PostCard, type PostDetail } from "@/api/posts";
import CheckIcon from "@/assets/icons/check.svg";
import { AppBar, BottomCta, Spinner } from "@/components/ui";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { PostListItem } from "../posts/components/PostListItem";

// WR-02 등록 완료·매칭 추천 1:3643 · 매칭 없음 1:4611 · 연결 글 2개 등록 1:4620
// - 판매·교환 + 대여를 같이 올렸으면 두 글을 보여 줌
// - 아니면 매칭 목록(GET /posts/{id}/matches). 아직 API가 없거나 실패하면 "매칭 없음" 모양
// - 카드는 ⋮ 없이 카드 전체를 누르면 글 상세로
type Props = { postId: number; linkedPostId: number | null; direction: Direction };

type State =
  | { status: "loading" }
  | { status: "ready"; subtitle: string; items: PostCard[] };

export function WriteDoneScreen({ postId, linkedPostId, direction }: Props) {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let alive = true;
    load(postId, linkedPostId, direction).then((s) => alive && setState(s));
    return () => {
      alive = false;
    };
  }, [postId, linkedPostId, direction]);

  const goHome = () => router.dismissTo("/");
  const openPost = (id: number) => router.push({ pathname: "/posts/[id]", params: { id: String(id) } });

  return (
    <View style={[styles.screen, { backgroundColor: c.bg.default, paddingTop: insets.top }]}>
      <AppBar variant="close" onLeadingPress={goHome} />
      {state.status === "loading" ? (
        <View style={styles.center}>
          <Spinner />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.content, state.items.length === 0 && styles.contentEmpty]}
        >
          <View style={styles.head}>
            <View style={[styles.check, { backgroundColor: c.action.primary }]}>
              <CheckIcon width={32} height={32} color={c.icon.onBrand} />
            </View>
            <Text role="heading" style={[typography.title20Bold, { color: c.text.primary }]}>
              글을 등록했어요
            </Text>
            <Text style={[typography.body214Regular, styles.subtitle, { color: c.text.secondary }]}>{state.subtitle}</Text>
          </View>
          {state.items.length > 0 ? (
            <View style={styles.list}>
              {state.items.map((p) => (
                <PostListItem key={p.id} post={p} onPress={() => openPost(p.id)} />
              ))}
            </View>
          ) : null}
        </ScrollView>
      )}
      <BottomCta
        secondary={{ label: "내 글 보기", onPress: () => router.replace({ pathname: "/posts/[id]", params: { id: String(postId) } }) }}
        primary={{ label: "홈으로", onPress: goHome }}
      />
    </View>
  );
}

async function load(postId: number, linkedPostId: number | null, direction: Direction): Promise<State> {
  if (linkedPostId != null) {
    try {
      const [a, b] = await Promise.all([postsApi.getPost(postId), postsApi.getPost(linkedPostId)]);
      return { status: "ready", subtitle: "판매·교환 글과 대여 글을 함께 올렸어요", items: [toCard(a), toCard(b)] };
    } catch {
      return { status: "ready", subtitle: "판매·교환 글과 대여 글을 함께 올렸어요", items: [] };
    }
  }
  const empty = direction === "OFFER" ? "비슷한 구해요 글이 올라오면 알려 드릴게요" : "비슷한 글이 올라오면 알려 드릴게요";
  try {
    const res = await postsApi.getMatches(postId);
    if (res.items.length === 0) return { status: "ready", subtitle: empty, items: [] };
    const subtitle =
      direction === "OFFER"
        ? `이 물건을 찾는 구해요 글 ${res.notifiedCount ?? res.items.length}개에 알림을 보냈어요`
        : "찾는 물건과 비슷한 글이에요";
    return { status: "ready", subtitle, items: res.items };
  } catch {
    return { status: "ready", subtitle: empty, items: [] };
  }
}

// 방금 올린 글의 상세 → 글 카드 모양
function toCard(d: PostDetail): PostCard {
  const hasPeriod = d.rent?.minDuration != null && d.rent.maxDuration != null && d.rent.durationUnit != null;
  return {
    id: d.id,
    direction: d.direction,
    methods: d.methods,
    title: d.title,
    thumbnailUrl: d.imageUrls[0] ?? null,
    price: d.price,
    isGiveaway: d.isGiveaway,
    isFreeRental: d.direction === "OFFER" && d.rent?.price === 0,
    rentPeriod: hasPeriod ? { min: d.rent!.minDuration!, max: d.rent!.maxDuration!, unit: d.rent!.durationUnit! } : null,
    status: d.status,
    campus: d.campus,
    isOnline: d.isOnline,
    tags: d.tags,
    likeCount: d.likeCount,
    chatCount: d.chatCount,
    isLiked: d.isLiked,
    author: d.author ?? { id: 0, nickname: "", departmentBadge: "" },
    bumpedAt: d.bumpedAt,
    createdAt: d.createdAt,
  };
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  content: { paddingHorizontal: space.s24, paddingTop: space.s40, paddingBottom: space.s24, gap: space.s24 },
  contentEmpty: { flexGrow: 1, justifyContent: "center", paddingTop: 0 },
  head: { alignItems: "center", gap: space.s8 },
  check: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: space.s8,
  },
  subtitle: { textAlign: "center" },
  list: { gap: space.s16 },
});
