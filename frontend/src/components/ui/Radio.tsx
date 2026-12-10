import { StyleSheet, View } from "react-native";

import { useColors } from "@/theme/useColors";

// Figma "Radio" (1:307). 20×20
// 선택 안 됨: 흰 원 + 테두리 1.5(border.default) / 선택됨: 보라 테두리 6 + 가운데 흰 원
// 누르는 동작은 RadioRow 등 감싸는 쪽에서 처리
type Props = {
  selected?: boolean;
  disabled?: boolean;
};

export function Radio({ selected = false, disabled = false }: Props) {
  const c = useColors();

  return (
    <View
      style={[
        styles.radio,
        selected
          ? { borderWidth: 6, borderColor: c.action.primary, backgroundColor: c.text.onBrand }
          : { borderWidth: 1.5, borderColor: c.border.default, backgroundColor: c.bg.default },
        disabled && styles.disabled,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  radio: { width: 20, height: 20, borderRadius: 10 },
  disabled: { opacity: 0.4 },
});
