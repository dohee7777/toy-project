import { Pressable, StyleSheet, Text, View } from "react-native";

import type { PostCard } from "@/api/posts";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { campusLabel, postedAgo, won } from "../format";
import { Thumbnail } from "./Thumbnail";

// HM-01 나눔·대여 줄 (Figma "Row" 1:2675)
// 사진 44(모서리 8) + 제목(Body1/16 Medium)·캠퍼스·시간 + 오른쪽 가격 배지(무료 / 하루 n원)
type Props = { post: PostCard; onPress: () => void };

const badgeLabel = (p: PostCard) => (!p.price ? "무료" : `하루 ${won(p.price)}`);

export function CompactPostRow({ post, onPress }: Props) {
  const c = useColors();

  return (
    <Pressable
      role="button"
      accessibilityLabel={`${post.title}, ${badgeLabel(post)}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
    >
      <Thumbnail uri={post.thumbnailUrl} size={44} radius={radius.r8} />
      <View style={styles.info}>
        <Text numberOfLines={1} style={[typography.body116Medium, { color: c.text.primary }]}>
          {post.title}
        </Text>
        <Text numberOfLines={1} style={[typography.body312Regular, { color: c.text.tertiary }]}>
          {campusLabel(post)} · {postedAgo(post)}
        </Text>
      </View>
      <View style={[styles.badge, { backgroundColor: c.bg.brandSubtle }]}>
        <Text style={[typography.body312Bold, { color: c.text.onSecondary }]}>{badgeLabel(post)}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.s12 },
  info: { flex: 1, minWidth: 0, gap: space.s2 },
  badge: { paddingHorizontal: space.s8, paddingVertical: space.s2, borderRadius: radius.full },
});
