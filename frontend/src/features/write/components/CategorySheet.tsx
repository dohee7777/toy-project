import { StyleSheet, View } from "react-native";

import type { CategoryCode } from "@/api/posts";
import { BottomSheet, RadioRow } from "@/components/ui";
import { space } from "@/theme/theme";

import { CATEGORY_NAME } from "../../posts/format";

// WR-01A · 카테고리 선택 (바텀시트) 1:4632. 고르면 바로 닫힘
const CODES = Object.keys(CATEGORY_NAME) as CategoryCode[];

type Props = {
  visible: boolean;
  value: CategoryCode | null;
  onClose: () => void;
  onSelect: (code: CategoryCode) => void;
};

export function CategorySheet({ visible, value, onClose, onSelect }: Props) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title="카테고리">
      <View style={styles.list}>
        {CODES.map((code) => (
          <RadioRow
            key={code}
            label={CATEGORY_NAME[code]}
            selected={value === code}
            onPress={() => {
              onSelect(code);
              onClose();
            }}
          />
        ))}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: space.s24, paddingTop: space.s12 },
});
