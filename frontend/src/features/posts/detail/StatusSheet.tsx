import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import type { PostStatus } from "@/api/posts";
import { BottomSheet, Button, RadioRow } from "@/components/ui";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { STATUS_LABEL } from "../format";

// 거래 상태 변경 바텀시트 (Figma MY-02 · 상태 변경 1:6289)
// 고를 수 있는 상태만 보여 주고 [변경하기]로 저장. 아래 안내: 대여 중·반납 완료는 자동으로 바뀜
type Props = {
  visible: boolean;
  onClose: () => void;
  options: PostStatus[];
  current: PostStatus;
  saving: boolean;
  onSubmit: (status: PostStatus) => void;
};

export function StatusSheet({ visible, onClose, options, current, saving, onSubmit }: Props) {
  const c = useColors();
  const [picked, setPicked] = useState(current);
  // 시트를 다시 열 때마다 지금 상태로 맞춤
  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) setPicked(current);
  }

  return (
    <BottomSheet visible={visible} onClose={onClose} title="거래 상태 변경">
      <View style={styles.body}>
        <View style={styles.list}>
          {options.map((s) => (
            <RadioRow key={s} label={STATUS_LABEL[s]} selected={picked === s} onPress={() => setPicked(s)} />
          ))}
        </View>
        <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>
          대여 글은 대여 중 → 반납 완료로 바뀌어요
        </Text>
        <Button
          label="변경하기"
          fullWidth
          disabled={saving || picked === current}
          onPress={() => onSubmit(picked)}
          style={styles.submit}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.s24, paddingTop: space.s8 },
  list: { paddingBottom: space.s8 },
  submit: { marginTop: space.s24 },
});
