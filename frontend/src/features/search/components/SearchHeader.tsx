import { forwardRef } from "react";
import { Pressable, StyleSheet, View, type TextInputInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import BackIcon from "@/assets/icons/back.svg";
import FilterIcon from "@/assets/icons/filter.svg";
import { SearchBar } from "@/components/ui";
import { radius, space } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// 검색 탭(SR-01)·검색 결과(HM-03) 위쪽 줄 (Figma "Search header")
// [뒤로](결과 화면만) + 검색창 + 필터 버튼(40 원, bg.subtle). 필터가 걸려 있으면 버튼에 보라 점
type Props = {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit: () => void;
  onFilterPress: () => void;
  filtered?: boolean;
  onBack?: () => void;
  autoFocus?: boolean;
};

export const SearchHeader = forwardRef<TextInputInstance, Props>(function SearchHeader(
  { value, onChangeText, onSubmit, onFilterPress, filtered = false, onBack, autoFocus },
  ref,
) {
  const c = useColors();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.row, { paddingTop: insets.top + space.s8 }]}>
      {onBack ? (
        <Pressable role="button" accessibilityLabel="뒤로 가기" hitSlop={10} onPress={onBack}>
          <BackIcon width={24} height={24} color={c.icon.default} />
        </Pressable>
      ) : null}
      <View style={styles.bar}>
        <SearchBar
          ref={ref}
          value={value}
          onChangeText={onChangeText}
          onSubmitEditing={onSubmit}
          autoFocus={autoFocus}
        />
      </View>
      <Pressable
        role="button"
        accessibilityLabel={filtered ? "필터 (적용 중)" : "필터"}
        onPress={onFilterPress}
        style={({ pressed }) => [
          styles.filter,
          { backgroundColor: pressed ? c.action.secondaryPressed : c.bg.subtle },
        ]}
      >
        <FilterIcon width={24} height={24} color={c.icon.default} />
        {filtered ? <View style={[styles.dot, { backgroundColor: c.action.primary }]} /> : null}
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s8,
    paddingHorizontal: space.s16,
    paddingBottom: space.s8,
  },
  bar: { flex: 1 },
  filter: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: { position: "absolute", top: 8, right: 8, width: 6, height: 6, borderRadius: 3 },
});
