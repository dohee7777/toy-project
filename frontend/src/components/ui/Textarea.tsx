import { forwardRef, useState } from "react";
import { StyleSheet, Text, TextInput, View, type TextInputInstance, type TextInputProps } from "react-native";

import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// Figma "Textarea" (1:383). 여러 줄 입력
// 상자 높이 120·좌우 14·위아래 12·모서리 12, 테두리는 Input과 같은 규칙
// 아래 줄: 도움말(왼쪽) + 글자 수(오른쪽, maxLength가 있을 때)
type Props = Omit<TextInputProps, "style" | "multiline"> & {
  label?: string;
  helper?: string;
  error?: string | boolean;
  height?: number;
};

export const Textarea = forwardRef<TextInputInstance, Props>(function Textarea(
  { label, helper, error, height = 120, maxLength, value, onFocus, onBlur, ...inputProps },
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

  const showFooter = Boolean(helperText) || maxLength !== undefined;

  return (
    <View style={styles.container}>
      {label ? (
        <Text style={[typography.body214Medium, { color: c.text.secondary }]}>{label}</Text>
      ) : null}
      <TextInput
        ref={ref}
        multiline
        textAlignVertical="top"
        value={value}
        maxLength={maxLength}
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
        style={[
          typography.body116Regular,
          styles.box,
          {
            height,
            borderColor,
            borderWidth,
            paddingHorizontal: space.s14 - borderWidth,
            paddingVertical: space.s12 - borderWidth,
            backgroundColor: c.bg.default,
            color: c.text.primary,
          },
        ]}
        {...inputProps}
      />
      {showFooter ? (
        <View style={styles.footer}>
          <Text
            style={[
              hasError ? typography.body214Medium : typography.body312Regular,
              styles.helper,
              { color: hasError ? c.text.danger : c.text.tertiary },
            ]}
          >
            {helperText ?? ""}
          </Text>
          {maxLength !== undefined ? (
            <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>
              {(value ?? "").length}/{maxLength}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: { gap: space.s8, alignSelf: "stretch" },
  box: { borderRadius: radius.r12 },
  footer: { flexDirection: "row", alignItems: "flex-start", gap: space.s8 },
  helper: { flex: 1 },
});
