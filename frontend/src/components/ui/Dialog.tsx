import { Modal, StyleSheet, Text, View } from "react-native";

import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { Button } from "./Button";
import { Dim } from "./Dim";

// Figma "Dialog" (1:706). 가운데 팝업, 뒤에 Dim
// 폭 296·모서리 20·좌우 20·위 24·아래 20, 제목 Title/18 Bold, 설명 Body2/14 text.secondary
// 버튼 높이 48. cancelLabel이 있으면 버튼 2개(왼쪽 Secondary)
// tone="danger": 삭제·탈퇴 등 되돌릴 수 없는 작업 (확인 버튼이 Danger)
type Props = {
  visible: boolean;
  title: string;
  body?: string;
  tone?: "default" | "danger";
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  // 취소 버튼, 바깥(Dim) 누름, Android 뒤로가기
  onCancel?: () => void;
  // 왼쪽 버튼이 닫기가 아닌 다른 동작일 때 (예: 재인증 실패 창의 [졸업 처리]). 바깥 누름은 그대로 onCancel
  onSecondaryPress?: () => void;
};

export function Dialog({
  visible,
  title,
  body,
  tone = "default",
  confirmLabel = "확인",
  cancelLabel,
  onConfirm,
  onCancel,
  onSecondaryPress,
}: Props) {
  const c = useColors();
  const dismiss = onCancel ?? onConfirm;

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={dismiss}>
      <View style={styles.center}>
        <Dim onPress={dismiss} />
        <View role="alert" style={[styles.card, { backgroundColor: c.bg.default }]}>
          <Text style={[typography.title18Bold, { color: c.text.primary }]}>{title}</Text>
          {body ? (
            <Text style={[typography.body214Regular, { color: c.text.secondary }]}>{body}</Text>
          ) : null}
          <View style={styles.actions}>
            {cancelLabel ? (
              <Button
                variant="secondary"
                label={cancelLabel}
                onPress={onSecondaryPress ?? dismiss}
                style={styles.button}
              />
            ) : null}
            <Button
              variant={tone === "danger" ? "danger" : "primary"}
              label={confirmLabel}
              onPress={onConfirm}
              style={styles.button}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.s32 },
  card: {
    width: 296,
    maxWidth: "100%",
    gap: space.s8,
    paddingTop: space.s24,
    paddingBottom: space.s20,
    paddingHorizontal: space.s20,
    borderRadius: radius.r20,
  },
  actions: { flexDirection: "row", gap: space.s8, paddingTop: space.s12 },
  button: { flex: 1, height: 48 },
});
