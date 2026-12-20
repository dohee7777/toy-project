import { Pressable, StyleSheet, Text, View } from "react-native";

import CalendarIcon from "@/assets/icons/calendar.svg";
import ChatIcon from "@/assets/icons/chat.svg";
import HeartFilledIcon from "@/assets/icons/heart-filled.svg";
import HeartIcon from "@/assets/icons/heart.svg";
import MoreIcon from "@/assets/icons/more.svg";
import type { PostCard } from "@/api/posts";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { useLike } from "../postStore";
import { campusLabel, deadlineLabel, postedAgo, priceLabel, rentPeriodLabel, STATUS_LABEL } from "../format";
import { Thumbnail } from "./Thumbnail";

// HM-03 검색 결과 글 카드 (Figma "Product card" 검색 1:853)
// 사진 91(모서리 8) + 제목(Body1/16 Medium) → 학과 배지·캠퍼스·시간 → 가격(Title/16 Bold) → 대여 기간
// 오른쪽 위 ⋮(20) 더보기, 오른쪽 아래 찜·채팅 수. 하트를 누르면 찜 켜기·끄기
// 찜한 상태 하트는 Figma에 없어서 채운 하트 + icon.danger 색으로 표시
type Props = { post: PostCard; onPress: () => void; onMorePress?: () => void };

export function PostListItem({ post, onPress, onMorePress }: Props) {
  const c = useColors();
  const like = useLike(post.id, post);
  const Heart = like.isLiked ? HeartFilledIcon : HeartIcon;
  const rent = rentPeriodLabel(post);
  const isRentOffer = post.direction === "OFFER" && post.methods.includes("RENT");
  const deadline = post.status === "ON_SALE" || post.status === "AVAILABLE" ? deadlineLabel(post.deadline) : null;

  // 웹에서 버튼 안에 버튼을 둘 수 없어서 카드 본문·⋮·찜을 서로 형제로 둠
  return (
    <View style={styles.card}>
      <Pressable
        role="button"
        accessibilityLabel={`${post.title}, ${priceLabel(post)}`}
        onPress={onPress}
        style={({ pressed }) => [styles.main, pressed && { opacity: 0.6 }]}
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
          <View style={styles.priceRow}>
            <Text style={[typography.title16Bold, { color: c.text.primary }]}>{priceLabel(post)}</Text>
            {deadline ? (
              <Text style={[typography.body312Bold, { color: c.text.danger }]}>처분 {deadline}</Text>
            ) : null}
          </View>
          {isRentOffer && rent ? (
            <View style={styles.rent}>
              <CalendarIcon width={16} height={16} color={c.icon.brand} />
              <Text style={[typography.body312Medium, { color: c.text.onSecondary }]}>
                {rent} · {STATUS_LABEL[post.status]}
              </Text>
            </View>
          ) : null}
        </View>
      </Pressable>
      {onMorePress ? (
        <Pressable role="button" accessibilityLabel="더보기" hitSlop={12} onPress={onMorePress}>
          <MoreIcon width={20} height={20} color={c.icon.secondary} />
        </Pressable>
      ) : null}
      <View style={styles.counts}>
        <Pressable
          role="button"
          accessibilityLabel={like.isLiked ? "찜 끄기" : "찜하기"}
          accessibilityState={{ selected: like.isLiked }}
          hitSlop={10}
          onPress={like.toggle}
          style={styles.count}
        >
          <Heart width={16} height={16} color={like.isLiked ? c.icon.danger : c.icon.secondary} />
          <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>{like.likeCount}</Text>
        </Pressable>
        <View style={styles.count}>
          <ChatIcon width={16} height={16} color={c.icon.secondary} />
          <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>{post.chatCount}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space.s12,
    minHeight: 91,
  },
  main: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space.s12,
  },
  info: { flex: 1, minWidth: 0, gap: space.s4, paddingBottom: space.s20 },
  seller: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.s6,
  },
  dept: {
    paddingHorizontal: space.s6,
    paddingVertical: 1,
    borderRadius: radius.full,
    maxWidth: 120,
  },
  priceRow: { flexDirection: "row", alignItems: "center", gap: space.s6 },
  rent: { flexDirection: "row", alignItems: "center", gap: space.s4 },
  counts: {
    position: "absolute",
    right: 0,
    bottom: 0,
    flexDirection: "row",
    gap: space.s8,
  },
  count: { flexDirection: "row", alignItems: "center", gap: space.s2 },
});
