import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { Review, ReviewPage } from "@/api/extras";
import CheckIcon from "@/assets/icons/check.svg";
import ClockIcon from "@/assets/icons/clock.svg";
import DownIcon from "@/assets/icons/down.svg";
import HeartIcon from "@/assets/icons/heart.svg";
import StarFilledIcon from "@/assets/icons/star-filled.svg";
import UpIcon from "@/assets/icons/up.svg";
import { timeAgo } from "@/features/posts/format";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { Stars } from "./components";

// 받은 후기 공통 (Figma MY-06 1:6887 · PF-01 받은 후기 탭 1:2227)
// 요약 카드(평균 별점 | 만족 후기 %) → 좋았던 점 개수(3개, 펼치면 전부) → "전체 후기" 목록
const KEYWORD_ICON: Record<string, typeof ClockIcon> = { ON_TIME: ClockIcon, AS_DESCRIBED: CheckIcon, KIND: HeartIcon };

export function ReviewSummary({ data }: { data: ReviewPage }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const keywords = open ? data.keywordCounts : data.keywordCounts.slice(0, 3);
  return (
    <View style={styles.summary}>
      <Text role="heading" style={[typography.title18Bold, { color: c.text.primary }]}>
        받은 후기 {data.reviewCount}
      </Text>
      <View style={[styles.scoreCard, { borderColor: c.border.default }]}>
        <View style={styles.score}>
          <Text style={[typography.title20Bold, { color: c.text.primary }]}>
            {data.rating != null ? data.rating.toFixed(1) : "-"}
          </Text>
          <Stars value={data.rating ?? 0} />
        </View>
        <View style={[styles.divider, { backgroundColor: c.border.divider }]} />
        <View style={styles.score}>
          <Text style={[typography.title20Bold, { color: c.text.primary }]}>
            {data.satisfactionRate != null ? `${data.satisfactionRate}%` : "-"}
          </Text>
          <Text style={[typography.body312Regular, { color: c.text.secondary }]}>만족 후기</Text>
        </View>
      </View>
      {keywords.map((k) => {
        const Icon = KEYWORD_ICON[k.code] ?? HeartIcon;
        return (
          <View key={k.code} style={[styles.keyword, { backgroundColor: c.bg.subtle }]}>
            <Icon width={18} height={18} color={c.icon.secondary} />
            <Text style={[typography.body214Medium, styles.flex, { color: c.text.primary }]}>{k.label}</Text>
            <Text style={[typography.body214Bold, { color: c.text.primary }]}>{k.count}</Text>
          </View>
        );
      })}
      {data.keywordCounts.length > 3 ? (
        <Pressable
          role="button"
          accessibilityLabel={open ? "좋았던 점 접기" : "좋았던 점 더 보기"}
          onPress={() => setOpen(!open)}
          style={styles.more}
        >
          {open ? (
            <UpIcon width={20} height={20} color={c.icon.secondary} />
          ) : (
            <DownIcon width={20} height={20} color={c.icon.secondary} />
          )}
        </Pressable>
      ) : null}
      <View style={[styles.thick, { backgroundColor: c.bg.subtle }]} />
      <Text role="heading" style={[typography.title18Bold, { color: c.text.primary }]}>
        전체 후기
      </Text>
    </View>
  );
}

export function ReviewItem({ review, onOpenPost }: { review: Review; onOpenPost?: (id: number) => void }) {
  const c = useColors();
  return (
    <View style={styles.item}>
      <View style={styles.ratingRow}>
        <StarFilledIcon width={16} height={16} color={c.text.onSecondary} />
        <Text style={[typography.body116Medium, { color: c.text.primary }]}>{review.rating.toFixed(1)}</Text>
      </View>
      {review.keywords.length ? (
        <View style={styles.tags}>
          {review.keywords.map((k) => (
            <View key={k} style={[styles.tag, { backgroundColor: c.bg.subtle }]}>
              <Text style={[typography.body312Regular, { color: c.text.secondary }]}>{k}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {review.comment ? (
        <Text style={[typography.body214Regular, { color: c.text.primary }]}>{review.comment}</Text>
      ) : null}
      <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>
        {review.author?.nickname ?? "탈퇴한 사용자"} · {timeAgo(review.date)}
      </Text>
      {review.post ? (
        <Pressable
          role="button"
          disabled={!onOpenPost}
          onPress={() => onOpenPost?.(review.post!.id)}
          style={({ pressed }) => [styles.post, { borderColor: c.border.default }, pressed && styles.pressed]}
        >
          <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>거래 물건</Text>
          <Text numberOfLines={1} style={[typography.body312Medium, styles.flex, { color: c.text.primary }]}>
            {review.post.title}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.6 },
  summary: { gap: space.s12 },
  scoreCard: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: radius.r12, paddingVertical: space.s16 },
  score: { flex: 1, alignItems: "center", gap: space.s4 },
  divider: { width: 1, height: 40 },
  keyword: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s10,
    paddingHorizontal: space.s16,
    height: 48,
    borderRadius: radius.r10,
  },
  more: { alignItems: "center", paddingVertical: space.s4 },
  thick: { height: 8, marginHorizontal: -space.s24, marginVertical: space.s8 },
  item: { gap: space.s8, paddingVertical: space.s16 },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: space.s4 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: space.s6 },
  tag: { paddingHorizontal: space.s8, paddingVertical: space.s4, borderRadius: radius.r6 },
  post: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s8,
    borderWidth: 1,
    borderRadius: radius.r8,
    paddingHorizontal: space.s12,
    paddingVertical: space.s10,
  },
});
