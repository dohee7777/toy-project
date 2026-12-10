import { StyleSheet, View } from "react-native";

import { BottomSheet, RadioRow } from "@/components/ui";
import { space } from "@/theme/theme";

// 하나만 고르는 바텀시트. HM-01 캠퍼스 선택(1:3085), HM-03 정렬(1:3216)
// 고르면 바로 닫힘
type Props<T> = {
  visible: boolean;
  onClose: () => void;
  title: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

export function OptionSheet<T>({ visible, onClose, title, options, value, onChange }: Props<T>) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      <View style={styles.list}>
        {options.map((o) => (
          <RadioRow
            key={String(o.value)}
            label={o.label}
            selected={o.value === value}
            onPress={() => {
              onChange(o.value);
              onClose();
            }}
          />
        ))}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: space.s24, paddingTop: space.s8 },
});
