import { Pressable, StyleSheet, Text, View } from "react-native";

import CalendarIcon from "@/assets/icons/calendar.svg";
import ChatIcon from "@/assets/icons/chat.svg";
import HeartIcon from "@/assets/icons/heart.svg";
import type { PostCard } from "@/api/posts";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { campusLabel, postedAgo, priceLabel, rentPeriodLabel, STATUS_LABEL } from "../format";
import { Thumbnail } from "./Thumbnail";

// HM-03 검색 결과 글 카드 (Figma "Product card" 검색 1:853)
// 사진 91(모서리 8) + 제목(Body1/16 Medium) → 학과 배지·캠퍼스·시간 → 가격(Title/16 Bold) → 대여 기간
// 오른쪽 아래 찜·채팅 수. ⋮ 메뉴(신고·차단)는 fe/post-detail 에서 추가
type Props = { post: PostCard; onPress: () => void };

export function PostListItem({ post, onPress }: Props) {
  const c = useColors();
  const rent = rentPeriodLabel(post);
  const isRentOffer = post.direction === "OFFER" && post.methods.includes("RENT");

  return (
    <Pressable
      role="button"
      accessibilityLabel={`${post.title}, ${priceLabel(post)}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.6 }]}
    >
      <Thumbnail uri={post.thumbnailUrl} size={91} radius={radius.r8} />
      <View style={styles.info}>
        <Text numberOfLines={2} style={[typography.body116Medium, { color: c.text.primary }]}>
          {post.title}
        </Text>
        <View style={styles.seller}>
          <View style={[styles.dept, { backgroundColor: c.bg.brandSubtle }]}>
            <Text numberOfLines={1} style={[typography.body410Medium, { color: c.text.onSecondary }]}>
              {post.author.departmentBadge}
            </Text>
          </View>
          <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>
            {campusLabel(post)} · {postedAgo(post)}
          </Text>
        </View>
        <Text style={[typography.title16Bold, { color: c.text.primary }]}>{priceLabel(post)}</Text>
        {isRentOffer && rent ? (
          <View style={styles.rent}>
            <CalendarIcon width={16} height={16} color={c.icon.brand} />
            <Text style={[typography.body312Medium, { color: c.text.onSecondary }]}>
              {rent} · {STATUS_LABEL[post.status]}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.counts}>
        <View style={styles.count}>
          <HeartIcon width={16} height={16} color={c.icon.secondary} />
          <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>{post.likeCount}</Text>
        </View>
        <View style={styles.count}>
          <ChatIcon width={16} height={16} color={c.icon.secondary} />
          <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>{post.chatCount}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "flex-start", gap: space.s12, minHeight: 91 },
  info: { flex: 1, minWidth: 0, gap: space.s4, paddingBottom: space.s20 },
  seller: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.s6 },
  dept: { paddingHorizontal: space.s6, paddingVertical: 1, borderRadius: radius.full, maxWidth: 120 },
  rent: { flexDirection: "row", alignItems: "center", gap: space.s4 },
  counts: { position: "absolute", right: 0, bottom: 0, flexDirection: "row", gap: space.s8 },
  count: { flexDirection: "row", alignItems: "center", gap: space.s2 },
});
