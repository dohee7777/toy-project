import { forwardRef, useState, type ReactNode } from "react";
import { StyleSheet, Text, TextInput, View, type TextInputInstance, type TextInputProps } from "react-native";

import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// Figma "Input" (1:337). 한 줄 입력·선택
// 알약 높이 52·좌우 14·간격 8, 테두리 1(입력 중 1.5 보라, 오류 코랄), 비활성은 bg.subtle
// 라벨·도움말은 알약 안 글자 시작선(14)에 맞춰 들여씀
// 드롭다운처럼 쓸 때는 editable={false} + onPress 대신 rightIcon(down 아이콘)과 Pressable로 감싸서 사용
type Props = Omit<TextInputProps, "style"> & {
  label?: string;
  helper?: string;
  // 문자열이면 도움말 자리에 오류 문구로 표시, true면 테두리만 오류 색
  error?: string | boolean;
  disabled?: boolean;
  // 입력값 뒤에 붙는 고정 글자 (예: "@sungshin.ac.kr")
  suffix?: string;
  rightIcon?: ReactNode;
};

export const Input = forwardRef<TextInputInstance, Props>(function Input(
  { label, helper, error, disabled = false, suffix, rightIcon, onFocus, onBlur, ...inputProps },
  ref,
) {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  const hasError = Boolean(error);
  const helperText = typeof error === "string" ? error : helper;

  let borderColor: string = c.border.default;
  let borderWidth = 1;
  if (hasError) borderColor = c.border.danger;
  else if (focused) {
    borderColor = c.border.brand;
    borderWidth = 1.5;
  }

  return (
    <View style={styles.container}>
      {label ? (
        <Text style={[typography.body214Medium, styles.inset, { color: c.text.secondary }]}>
          {label}
        </Text>
      ) : null}
      <View
        style={[
          styles.box,
          {
            borderColor,
            borderWidth,
            paddingHorizontal: space.s14 - borderWidth,
            backgroundColor: disabled ? c.bg.subtle : c.bg.default,
          },
        ]}
      >
        <TextInput
          ref={ref}
          editable={!disabled}
          placeholderTextColor={c.text.disabled}
          selectionColor={c.action.primary}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, { color: disabled ? c.text.disabled : c.text.primary }]}
          {...inputProps}
        />
        {suffix ? (
          <Text style={[typography.body116Regular, { color: c.text.secondary }]}>{suffix}</Text>
        ) : null}
        {rightIcon}
      </View>
      {helperText ? (
        <Text
          style={[
            hasError ? typography.body214Medium : typography.body214Regular,
            styles.inset,
            { color: hasError ? c.text.danger : c.text.tertiary },
          ]}
        >
          {helperText}
        </Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: { gap: space.s8, alignSelf: "stretch" },
  inset: { paddingLeft: space.s14 },
  box: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: space.s8,
    borderRadius: radius.full,
  },
  // TextInput에 lineHeight를 주면 iOS에서 글자가 위로 치우쳐 크기만 지정
  input: {
    flex: 1,
    minWidth: 0,
    height: "100%",
    paddingVertical: 0,
    fontFamily: typography.body116Regular.fontFamily,
    fontSize: typography.body116Regular.fontSize,
  },
});
