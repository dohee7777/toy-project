import { Pressable, StyleSheet, Text, View } from "react-native";

import type { PostCard } from "@/api/posts";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { CAMPUS_NAME, postedAgo, priceLabel } from "../format";
import { StatusBadge } from "./StatusBadge";
import { Thumbnail } from "./Thumbnail";

// HM-01 최신 글 카드 (Figma "Recent card" 1:2698)
// bg.subtle 카드, 안쪽 14·모서리 16, 사진 64(모서리 12) + 제목·캠퍼스·시간·가격 + 오른쪽 상태 배지
type Props = { post: PostCard; onPress: () => void };

export function RecentPostCard({ post, onPress }: Props) {
  const c = useColors();
  const place = post.isOnline ? "온라인" : `${CAMPUS_NAME[post.campus]} 캠퍼스`;

  return (
    <Pressable
      role="button"
      accessibilityLabel={`${post.title}, ${priceLabel(post)}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: pressed ? c.action.secondaryPressed : c.bg.subtle },
      ]}
    >
      <Thumbnail uri={post.thumbnailUrl} size={64} radius={radius.r12} />
      <View style={styles.info}>
        <Text numberOfLines={1} style={[typography.body214Medium, { color: c.text.primary }]}>
          {post.title}
        </Text>
        <Text numberOfLines={1} style={[typography.body312Regular, { color: c.text.tertiary }]}>
          {place} · {postedAgo(post)}
        </Text>
        <Text numberOfLines={1} style={[typography.body214Bold, { color: c.text.primary }]}>
          {priceLabel(post)}
        </Text>
      </View>
      <StatusBadge status={post.status} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s12,
    padding: space.s14,
    borderRadius: radius.r16,
  },
  info: { flex: 1, minWidth: 0, gap: space.s2 },
});
