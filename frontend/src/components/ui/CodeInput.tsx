import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputInstance } from "react-native";

import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// Figma "Code cell" (1:412). 인증 코드 한 칸 높이 52·모서리 12, 숫자 Title/20 Bold
// 화면(ON-03)처럼 칸들이 가로 폭을 간격 8로 나눠 채움. 칸 여러 개를 나란히 두고, 실제 입력은 보이지 않는 TextInput 하나가 받음
// 입력 중인 칸은 보라 테두리 1.5, error면 모든 칸 코랄 테두리
type Props = {
  value: string;
  onChangeText: (code: string) => void;
  length?: number;
  error?: boolean;
  autoFocus?: boolean;
  onComplete?: (code: string) => void;
};

export function CodeInput({
  value,
  onChangeText,
  length = 6,
  error = false,
  autoFocus = false,
  onComplete,
}: Props) {
  const c = useColors();
  const inputRef = useRef<TextInputInstance>(null);
  const [focused, setFocused] = useState(false);
  const activeIndex = Math.min(value.length, length - 1);

  const handleChange = (text: string) => {
    const digits = text.replace(/[^0-9]/g, "").slice(0, length);
    onChangeText(digits);
    if (digits.length === length) onComplete?.(digits);
  };

  return (
    <Pressable
      accessibilityLabel={`인증 코드 ${length}자리`}
      onPress={() => inputRef.current?.focus()}
      style={styles.row}
    >
      {Array.from({ length }, (_, i) => {
        const active = focused && i === activeIndex && !error;
        const borderColor = error ? c.border.danger : active ? c.border.brand : c.border.default;
        return (
          <View
            key={i}
            style={[
              styles.cell,
              { borderColor, borderWidth: active ? 1.5 : 1, backgroundColor: c.bg.default },
            ]}
          >
            <Text style={[typography.title20Bold, { color: c.text.primary }]}>{value[i] ?? ""}</Text>
          </View>
        );
      })}
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={handleChange}
        maxLength={length}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        autoFocus={autoFocus}
        caretHidden
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={styles.hiddenInput}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignSelf: "stretch", gap: space.s8 },
  cell: {
    flex: 1,
    minWidth: 44,
    height: 52,
    borderRadius: radius.r12,
    alignItems: "center",
    justifyContent: "center",
  },
  hiddenInput: { position: "absolute", width: 1, height: 1, opacity: 0 },
});
