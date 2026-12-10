import { StyleSheet, Text } from "react-native";

import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// 입력칸 아래 도움말·오류 문구. Input 의 helper 와 같은 모양(왼쪽 14 들여씀)
// Input 옆에 버튼이 있어 도움말을 줄 전체 폭으로 따로 둘 때 사용
type Props = { text?: string; error?: boolean };

export function FieldHelper({ text, error = false }: Props) {
  const c = useColors();
  if (!text) return null;
  return (
    <Text
      role={error ? "alert" : undefined}
      style={[
        error ? typography.body214Medium : typography.body214Regular,
        styles.inset,
        { color: error ? c.text.danger : c.text.tertiary },
      ]}
    >
      {text}
    </Text>
  );
}

// 입력칸 위 라벨 (Input 의 label 과 같은 모양)
export function FieldLabel({ text }: { text: string }) {
  const c = useColors();
  return <Text style={[typography.body214Medium, styles.inset, { color: c.text.secondary }]}>{text}</Text>;
}

const styles = StyleSheet.create({
  inset: { paddingLeft: space.s14 },
});
