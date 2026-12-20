import { Image } from "expo-image";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import type { Campus } from "@/api/auth";
import { extrasApi, type KeywordMatch } from "@/api/extras";
import { postsApi, type PostCard } from "@/api/posts";
import ChatIcon from "@/assets/icons/chat.svg";
import ClockIcon from "@/assets/icons/clock.svg";
import HeartFilledIcon from "@/assets/icons/heart-filled.svg";
import HeartIcon from "@/assets/icons/heart.svg";
import { SectionHeader } from "@/components/ui";
import { Thumbnail } from "@/features/posts/components/Thumbnail";
import { CAMPUS_NAME, deadlineLabel, monthDay, priceLabel } from "@/features/posts/format";
import { useLike } from "@/features/posts/postStore";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// HM-01 ⭐ 처분 임박 Top 5 · 키워드 알림 (Figma 1:2599)
// - 처분 임박: GET /posts?sort=deadline&deadlineWithin=10&size=5. 큰 사진 카드 가로 넘김 + 아래 점
// - 키워드 알림: GET /keywords/matches?size=10. 작은 사진 카드 가로 줄, [전체 보기] → MY-04 키워드 관리
// 글이 없으면 섹션을 숨김. 실패해도 홈은 그대로
type Props = { campus: Campus | null; refreshKey: number; onOpen: (id: number) => void; onKeywords: () => void };

export function HomeSections({ campus, refreshKey, onOpen, onKeywords }: Props) {
  const [deadline, setDeadline] = useState<PostCard[]>([]);
  const [matches, setMatches] = useState<KeywordMatch[]>([]);

  const load = useCallback(() => {
    postsApi
      .getPosts({ sort: "deadline", deadlineWithin: 10, size: 5, campus: campus ?? undefined })
      .then((p) => setDeadline(p.items.slice(0, 5)))
      .catch(() => setDeadline([]));
    extrasApi
      .getKeywordMatches(10)
      .then((r) => setMatches(r.items))
      .catch(() => setMatches([]));
  }, [campus]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  return (
    <>
      {deadline.length > 0 ? <DeadlineTop posts={deadline} onOpen={onOpen} /> : null}
      {matches.length > 0 ? (
        <View style={styles.section}>
          <View style={styles.pad}>
            <SectionHeader title="키워드 알림" onActionPress={onKeywords} />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {matches.map((p) => (
              <MatchCard key={p.id} post={p} onPress={() => onOpen(p.id)} />
            ))}
          </ScrollView>
        </View>
      ) : null}
    </>
  );
}

function DeadlineTop({ posts, onOpen }: { posts: PostCard[]; onOpen: (id: number) => void }) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(width, 480) - space.s24 * 2 - 40;
  const step = cardWidth + space.s12;
  const [page, setPage] = useState(0);

  return (
    <View style={styles.section}>
      <Text role="heading" style={[typography.title18Bold, styles.pad, { color: c.text.primary }]}>
        처분 임박 Top 5
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={step}
        decelerationRate="fast"
        contentContainerStyle={styles.row}
        onScroll={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / step))}
        scrollEventThrottle={32}
      >
        {posts.map((p) => (
          <DeadlineCard key={p.id} post={p} width={cardWidth} onPress={() => onOpen(p.id)} />
        ))}
      </ScrollView>
      {posts.length > 1 ? (
        <View style={styles.dots}>
          {posts.map((p, i) => (
            <View
              key={p.id}
              style={[
                styles.dot,
                { backgroundColor: i === page ? c.action.primary : c.border.default },
                i === page && styles.dotActive,
              ]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function DeadlineCard({ post, width, onPress }: { post: PostCard; width: number; onPress: () => void }) {
  const c = useColors();
  const like = useLike(post.id, post);
  const Heart = like.isLiked ? HeartFilledIcon : HeartIcon;
  const place = post.isOnline ? "온라인" : CAMPUS_NAME[post.campus];

  return (
    <View style={[styles.big, { width, height: width, backgroundColor: c.bg.placeholder }]}>
      {post.thumbnailUrl ? (
        <Image source={{ uri: post.thumbnailUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      ) : null}
      <View style={[StyleSheet.absoluteFill, styles.shade]} />
      <Pressable
        role="button"
        accessibilityLabel={`${post.title}, ${priceLabel(post)}`}
        onPress={onPress}
        style={[StyleSheet.absoluteFill, styles.bigInner]}
      >
        <View style={[styles.dBadge, { backgroundColor: c.action.danger }]}>
          <Text style={[typography.body312Bold, { color: c.text.onBrand }]}>{deadlineLabel(post.deadline) ?? ""}</Text>
        </View>
        <View style={styles.flex} />
        <Text numberOfLines={1} style={[typography.body312Medium, styles.white80]}>
          {[post.author.departmentBadge, place].filter(Boolean).join(" · ")}
        </Text>
        <Text numberOfLines={2} style={[typography.title20Bold, styles.white]}>
          {post.title}
        </Text>
        <Text style={[typography.title16Bold, styles.white]}>{priceLabel(post)}</Text>
        <View style={styles.bigFoot}>
          {post.deadline ? (
            <View style={styles.inline}>
              <ClockIcon width={14} height={14} color="#FFFFFF" />
              <Text style={[typography.body312Regular, styles.white80]}>{monthDay(post.deadline)}까지</Text>
            </View>
          ) : null}
          <View style={styles.flex} />
          <View style={styles.inline}>
            <HeartIcon width={14} height={14} color="#FFFFFF" />
            <Text style={[typography.body312Regular, styles.white80]}>{like.likeCount}</Text>
          </View>
          <View style={styles.inline}>
            <ChatIcon width={14} height={14} color="#FFFFFF" />
            <Text style={[typography.body312Regular, styles.white80]}>{post.chatCount}</Text>
          </View>
        </View>
      </Pressable>
      <Pressable
        role="button"
        accessibilityLabel={like.isLiked ? "찜 끄기" : "찜하기"}
        hitSlop={10}
        onPress={like.toggle}
        style={styles.heart}
      >
        <Heart width={24} height={24} color={like.isLiked ? c.icon.danger : "#FFFFFF"} />
      </Pressable>
    </View>
  );
}

function MatchCard({ post, onPress }: { post: KeywordMatch; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      role="button"
      accessibilityLabel={`${post.title}, ${priceLabel(post)}, 키워드 ${post.matchedKeyword}`}
      onPress={onPress}
      style={({ pressed }) => [styles.small, pressed && { opacity: 0.6 }]}
    >
      <Thumbnail uri={post.thumbnailUrl} size={128} radius={radius.r12} />
      <Text numberOfLines={1} style={[typography.body214Regular, { color: c.text.primary }]}>
        {post.title}
      </Text>
      <Text style={[typography.body214Bold, { color: c.text.primary }]}>{priceLabel(post)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.s12, paddingTop: space.s16, paddingBottom: space.s12 },
  pad: { paddingHorizontal: space.s24 },
  row: { paddingHorizontal: space.s24, gap: space.s12 },
  flex: { flex: 1 },
  big: { borderRadius: radius.r16, overflow: "hidden" },
  shade: { backgroundColor: "rgba(21, 18, 31, 0.35)" },
  bigInner: { padding: space.s16, gap: space.s4 },
  dBadge: { alignSelf: "flex-start", paddingHorizontal: space.s8, paddingVertical: 2, borderRadius: radius.full },
  heart: { position: "absolute", top: space.s16, right: space.s16 },
  white: { color: "#FFFFFF" },
  white80: { color: "rgba(255, 255, 255, 0.85)" },
  bigFoot: { flexDirection: "row", alignItems: "center", gap: space.s8, paddingTop: space.s4 },
  inline: { flexDirection: "row", alignItems: "center", gap: space.s2 },
  dots: { flexDirection: "row", justifyContent: "center", gap: space.s4 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  dotActive: { width: 16 },
  small: { width: 128, gap: space.s4 },
});
