import { forwardRef } from "react";
import { Pressable, StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from "react-native";

import CloseIcon from "@/assets/icons/close.svg";
import SearchIcon from "@/assets/icons/search.svg";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// Figma "Search bar" (1:421). 높이 40·좌우 12·간격 8, bg.subtle, 모서리 full
// 왼쪽 검색 아이콘 20, 글자가 있으면 오른쪽에 지우기(close) 20. 아이콘 색 icon.muted
type Props = Omit<TextInputProps, "style" | "value" | "onChangeText"> & {
  value: string;
  onChangeText: (text: string) => void;
};

export const SearchBar = forwardRef<TextInputInstance, Props>(function SearchBar(
  { value, onChangeText, placeholder = "물건 이름, 강의명·교수명", ...inputProps },
  ref,
) {
  const c = useColors();

  return (
    <View style={[styles.bar, { backgroundColor: c.bg.subtle }]}>
      <SearchIcon width={20} height={20} color={c.icon.muted} />
      <TextInput
        ref={ref}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={c.text.disabled}
        selectionColor={c.action.primary}
        returnKeyType="search"
        style={[styles.input, { color: c.text.primary }]}
        {...inputProps}
      />
      {value.length > 0 ? (
        <Pressable
          role="button"
          accessibilityLabel="검색어 지우기"
          hitSlop={10}
          onPress={() => onChangeText("")}
        >
          <CloseIcon width={20} height={20} color={c.icon.muted} />
        </Pressable>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  bar: {
    height: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: space.s8,
    paddingHorizontal: space.s12,
    borderRadius: radius.full,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: "100%",
    paddingVertical: 0,
    fontFamily: typography.body214Regular.fontFamily,
    fontSize: typography.body214Regular.fontSize,
  },
});
