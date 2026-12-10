import { Pressable, StyleSheet, Text, View } from "react-native";

import CloseIcon from "@/assets/icons/close.svg";
import DownIcon from "@/assets/icons/down.svg";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// ON-08 학과 입력칸 (Figma 1:1134). 누르면 학과 선택 시트, 고른 학과는 태그(× 로 빼기)
// 버튼 안에 버튼(×)을 넣지 않도록 칸 전체를 덮는 누름 영역을 뒤에 깔고 태그를 위에 올림
type Props = {
  labels: { code: string; name: string }[];
  onPress: () => void;
  onRemove: (code: string) => void;
};

export function DepartmentField({ labels, onPress, onRemove }: Props) {
  const c = useColors();
  return (
    <View style={[styles.box, { borderColor: c.border.default, backgroundColor: c.bg.default }]}>
      <Pressable role="button" accessibilityLabel="학과 선택" onPress={onPress} style={StyleSheet.absoluteFill} />
      <View style={styles.tags}>
        {labels.length === 0 ? (
          <Text style={[typography.body116Regular, styles.passThrough, { color: c.text.disabled }]}>학과 선택</Text>
        ) : (
          labels.map(({ code, name }) => (
            <View key={code} style={[styles.tag, { backgroundColor: c.bg.brandSubtle }]}>
              <Text numberOfLines={1} style={[typography.body312Medium, { color: c.text.onSecondary }]}>
                {name}
              </Text>
              <Pressable
                role="button"
                accessibilityLabel={`${name} 빼기`}
                hitSlop={8}
                onPress={() => onRemove(code)}
              >
                <CloseIcon width={16} height={16} color={c.text.onSecondary} />
              </Pressable>
            </View>
          ))
        )}
      </View>
      <View style={styles.passThrough}>
        <DownIcon width={24} height={24} color={c.icon.default} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: space.s8,
    paddingHorizontal: space.s14,
    paddingVertical: space.s12,
    borderWidth: 1,
    borderRadius: radius.full,
  },
  passThrough: { pointerEvents: "none" },
  tags: { pointerEvents: "box-none", flex: 1, flexDirection: "row", flexWrap: "wrap", gap: space.s6 },
  tag: {
    pointerEvents: "box-none",
    flexDirection: "row",
    alignItems: "center",
    gap: space.s2,
    height: 24,
    paddingLeft: space.s10,
    paddingRight: space.s6,
    borderRadius: radius.full,
  },
});
