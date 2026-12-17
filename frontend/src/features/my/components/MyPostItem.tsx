import { Pressable, StyleSheet, Text, View } from "react-native";

import type { MyPostCard } from "@/api/my";
import MoreIcon from "@/assets/icons/more.svg";
import { Thumbnail } from "@/features/posts/components/Thumbnail";
import { isFinished, postedAgo, priceLabel, STATUS_LABEL } from "@/features/posts/format";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// MY-02 내 글 카드 (Figma "Product card" 내 글 관리 1:838)
// 사진 115(모서리 8) + 제목(Body1/16 Medium) → "끌올 1시간 전" + 상태 상자(bg.subtle, 모서리 4) → 가격(Title/16 Bold)
// → [끌올하기] [가격 수정] 작은 버튼(테두리, 모서리 8). 오른쪽 위 ⋮(20) 더보기
// 판매 완료·마감 글은 관리 버튼을 숨김
type Props = {
  post: MyPostCard;
  onPress: () => void;
  onMorePress: () => void;
  onBump: () => void;
  onEdit: () => void;
};

export function MyPostItem({ post, onPress, onMorePress, onBump, onEdit }: Props) {
  const c = useColors();
  const finished = isFinished(post.status);

  return (
    <View style={styles.card}>
      <Pressable
        role="button"
        accessibilityLabel={`${post.title}, ${STATUS_LABEL[post.status]}, ${priceLabel(post)}`}
        onPress={onPress}
        style={({ pressed }) => [styles.thumb, pressed && styles.pressed]}
      >
        <Thumbnail uri={post.thumbnailUrl} size={115} radius={radius.r8} />
      </Pressable>
      <View style={styles.info}>
        <Pressable role="button" onPress={onPress} style={({ pressed }) => [styles.texts, pressed && styles.pressed]}>
          <Text numberOfLines={2} style={[typography.body116Medium, { color: c.text.primary }]}>
            {post.title}
          </Text>
          <View style={styles.meta}>
            <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>{postedAgo(post)}</Text>
            <View style={[styles.status, { backgroundColor: c.bg.subtle }]}>
              <Text style={[typography.body312Medium, { color: c.text.secondary }]}>{STATUS_LABEL[post.status]}</Text>
            </View>
          </View>
          <Text style={[typography.title16Bold, { color: c.text.primary }]}>{priceLabel(post)}</Text>
        </Pressable>
        {!finished ? (
          <View style={styles.actions}>
            <SmallButton label="끌올하기" onPress={onBump} />
            <SmallButton label={post.price == null ? "글 수정" : "가격 수정"} onPress={onEdit} />
          </View>
        ) : null}
      </View>
      <Pressable role="button" accessibilityLabel="더보기" hitSlop={12} onPress={onMorePress} style={styles.more}>
        <MoreIcon width={20} height={20} color={c.icon.secondary} />
      </Pressable>
    </View>
  );
}

function SmallButton({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      role="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.small,
        { borderColor: c.border.default },
        pressed && { backgroundColor: c.action.secondaryPressed },
      ]}
    >
      <Text style={[typography.button14Medium, { color: c.text.primary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "flex-start", gap: space.s12 },
  thumb: { borderRadius: radius.r8 },
  pressed: { opacity: 0.6 },
  info: { flex: 1, minWidth: 0, gap: space.s4, paddingRight: space.s24 },
  texts: { gap: space.s4 },
  meta: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space.s6, rowGap: space.s4 },
  status: { paddingHorizontal: space.s6, paddingVertical: space.s2, borderRadius: radius.r4 },
  actions: { flexDirection: "row", gap: space.s6, paddingTop: space.s4 },
  small: {
    paddingHorizontal: space.s12 - 1,
    paddingVertical: space.s6 - 1,
    borderWidth: 1,
    borderRadius: radius.r8,
  },
  more: { position: "absolute", top: 0, right: 0 },
});
