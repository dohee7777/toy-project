import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import CloseIcon from "@/assets/icons/close.svg";
import { Input } from "@/components/ui";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { cleanTag, TAG_MAX_COUNT } from "../form";

// 태그·교환 희망 물품 칸 (Figma 「개발 메모 · 글쓰기」)
// 입력한 값은 칸 위 한 줄에 칩(높이 36, 14px, 간격 6, × 로 삭제)으로 쌓이고 칸은 다시 비워짐
// 칩 줄은 줄바꿈 없이 옆으로 스크롤, 넘치면 오른쪽 끝 40px 을 투명→흰색으로 흐리게. 칩 줄과 칸 사이 8
// 엔터 또는 쉼표로 추가
type Props = {
  values: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  // 칩 앞에 # 를 붙여 보여 줄지 (태그만)
  hash?: boolean;
  rightIcon?: ReactNode;
  onLimit?: () => void;
};

const FADE = 40;

export function ChipInput({ values, onChange, placeholder, hash, rightIcon, onLimit }: Props) {
  const c = useColors();
  const [text, setText] = useState("");
  const [overflow, setOverflow] = useState(false);
  const [rowWidth, setRowWidth] = useState(0);

  const add = (raw: string) => {
    const tag = cleanTag(raw);
    setText("");
    if (!tag || values.includes(tag)) return;
    if (values.length >= TAG_MAX_COUNT) {
      onLimit?.();
      return;
    }
    onChange([...values, tag]);
  };

  const onChangeText = (next: string) => {
    if (next.includes(",")) {
      const parts = next.split(",");
      const last = parts.pop() ?? "";
      parts.forEach(add);
      setText(last);
      return;
    }
    setText(next);
  };

  return (
    <View style={styles.container}>
      {values.length > 0 ? (
        <View onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
            onContentSizeChange={(w) => setOverflow(w > rowWidth)}
          >
            {values.map((v) => (
              <View key={v} style={[styles.chip, { backgroundColor: c.bg.brandSubtle }]}>
                <Text numberOfLines={1} style={[typography.body214Medium, { color: c.text.onSecondary }]}>
                  {hash ? `#${v}` : v}
                </Text>
                <Pressable
                  role="button"
                  accessibilityLabel={`${v} 삭제`}
                  hitSlop={8}
                  onPress={() => onChange(values.filter((x) => x !== v))}
                >
                  <CloseIcon width={16} height={16} color={c.text.onSecondary} />
                </Pressable>
              </View>
            ))}
          </ScrollView>
          {overflow ? (
            <Svg width={FADE} height={36} style={styles.fade} pointerEvents="none">
              <Defs>
                <LinearGradient id="fade" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor={c.bg.default} stopOpacity={0} />
                  <Stop offset="1" stopColor={c.bg.default} stopOpacity={1} />
                </LinearGradient>
              </Defs>
              <Rect width={FADE} height={36} fill="url(#fade)" />
            </Svg>
          ) : null}
        </View>
      ) : null}
      <Input
        value={text}
        onChangeText={onChangeText}
        onSubmitEditing={() => add(text)}
        onBlur={() => text.trim() && add(text)}
        submitBehavior="submit"
        returnKeyType="done"
        placeholder={placeholder}
        maxLength={40}
        rightIcon={rightIcon}
      />
    </View>
  );
}

// AI 추천 칩 (Figma: 카테고리·태그 칸 아래, Body3/12 + bg.subtle, 태그는 "#태그 +")
export function SuggestChip({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      role="button"
      accessibilityLabel={`추천 ${label} 추가`}
      onPress={onPress}
      style={({ pressed }) => [styles.suggest, { backgroundColor: pressed ? c.bg.brandSubtle : c.bg.subtle }]}
    >
      <Text style={[typography.body312Medium, { color: c.text.secondary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { gap: space.s8, alignSelf: "stretch" },
  chips: { gap: space.s6 },
  chip: {
    height: 36,
    flexDirection: "row",
    alignItems: "center",
    gap: space.s6,
    paddingHorizontal: space.s12,
    borderRadius: radius.full,
  },
  fade: { position: "absolute", right: 0, top: 0 },
  suggest: { paddingHorizontal: space.s10, paddingVertical: space.s4, borderRadius: radius.full },
});
