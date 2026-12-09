import { StyleSheet, View } from "react-native";

import CheckIcon from "@/assets/icons/check.svg";
import { radius } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// Figma "Checkbox" (1:316). 20×20, 모서리 4
// 꺼짐: 흰 배경 + 테두리 1 / 켜짐: 보라 배경 + 흰 체크(16). 비활성은 40% 투명
// 누르는 동작은 CheckRow 등 감싸는 쪽에서 처리
type Props = {
  checked?: boolean;
  disabled?: boolean;
};

export function Checkbox({ checked = false, disabled = false }: Props) {
  const c = useColors();

  return (
    <View
      style={[
        styles.box,
        checked
          ? { backgroundColor: c.action.primary }
          : { backgroundColor: c.bg.default, borderWidth: 1, borderColor: c.border.default },
        disabled && styles.disabled,
      ]}
    >
      {checked && <CheckIcon width={16} height={16} color={c.icon.onBrand} />}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    width: 20,
    height: 20,
    borderRadius: radius.r4,
    alignItems: "center",
    justifyContent: "center",
  },
  disabled: { opacity: 0.4 },
});
