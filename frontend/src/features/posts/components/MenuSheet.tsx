import { Pressable, StyleSheet, Text, View } from "react-native";
import type { SvgProps } from "react-native-svg";

import { BottomSheet } from "@/components/ui";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// 더보기 바텀시트 (Figma PO-01 · 더보기 메뉴 1:2154, MY-02 · 더보기 메뉴 1:6264)
// 줄: Body1/16 Regular, 위험한 항목(신고·삭제)은 text.danger, 오른쪽 보조 값은 Body2/14 tertiary
// 누르면 시트를 닫고 동작 실행. icon 이 있으면 왼쪽에 24 아이콘 (MY-01 · 프로필 사진 변경 1:6843)
export type MenuItem = {
  label: string;
  value?: string;
  danger?: boolean;
  icon?: React.FC<SvgProps>;
  onPress: () => void;
};

type Props = { visible: boolean; onClose: () => void; title?: string; items: MenuItem[] };

export function MenuSheet({ visible, onClose, title, items }: Props) {
  const c = useColors();
  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      <View style={styles.list}>
        {items.map((item) => (
          <Pressable
            key={item.label}
            role="button"
            onPress={() => {
              onClose();
              setTimeout(item.onPress, 400);
            }}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.bg.subtle }]}
          >
            {item.icon ? (
              <item.icon width={24} height={24} color={item.danger ? c.icon.danger : c.icon.default} />
            ) : null}
            <Text style={[typography.body116Regular, styles.label, { color: item.danger ? c.text.danger : c.text.primary }]}>
              {item.label}
            </Text>
            {item.value ? (
              <Text style={[typography.body214Regular, { color: c.text.tertiary }]}>{item.value}</Text>
            ) : null}
          </Pressable>
        ))}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: { paddingTop: space.s12 },
  row: { flexDirection: "row", alignItems: "center", gap: space.s12, minHeight: 50, paddingHorizontal: space.s24 },
  label: { flex: 1 },
});
