import { Linking, Pressable, StyleSheet, Text, View } from "react-native";

import RightIcon from "@/assets/icons/right.svg";
import { BottomSheet, Button } from "@/components/ui";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// ON-02 성신G메일 신청 방법 안내 (Figma 1:1012). 앱 고정 문구
// 매뉴얼 주소가 정해지지 않아 비워 둠. 주소를 넣으면 [자세한 방법은 매뉴얼 바로 가기]가 보임
const MANUAL_URL = "";

const STEPS = [
  "1. 성신포탈 시스템에 접속해요",
  "2. 하단 [관련사이트바로가기] > [G메일신청]을 눌러요",
  "3. 클라우드 계정관리시스템에서 신청해요",
];

export function GmailGuideSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const c = useColors();
  return (
    <BottomSheet visible={visible} onClose={onClose} title="성신G메일 신청 방법">
      <View style={styles.content}>
        <View style={styles.steps}>
          {STEPS.map((step) => (
            <Text key={step} style={[typography.body214Regular, { color: c.text.primary }]}>
              {step}
            </Text>
          ))}
        </View>
        <Text style={[typography.body312Regular, styles.note, { color: c.text.tertiary }]}>
          ※ 재학생·휴학생만 신청할 수 있어요. 졸업생은 쓸 수 없어요
        </Text>
        {MANUAL_URL ? (
          <Pressable role="link" onPress={() => Linking.openURL(MANUAL_URL)} style={styles.link}>
            <Text style={[typography.body214Medium, styles.underline, { color: c.text.brand }]}>
              자세한 방법은 매뉴얼 바로 가기
            </Text>
            <RightIcon width={16} height={16} color={c.icon.brand} />
          </Pressable>
        ) : null}
        <Button label="확인" fullWidth onPress={onClose} style={styles.button} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.s24, paddingTop: space.s12 },
  steps: { gap: space.s8 },
  note: { marginTop: space.s16 },
  link: { flexDirection: "row", alignItems: "center", gap: space.s4, marginTop: space.s16 },
  underline: { textDecorationLine: "underline" },
  button: { marginTop: space.s16 },
});
