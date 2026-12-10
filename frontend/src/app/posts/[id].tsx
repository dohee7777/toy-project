import { useLocalSearchParams, useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppBar } from "@/components/ui";
import { typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// PO-01 글 상세 자리. 화면은 fe/post-detail 에서 만듦 (홈·검색 카드에서 여기로 이동)
export default function PostDetailScreen() {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <View style={[styles.screen, { backgroundColor: c.bg.default, paddingTop: insets.top }]}>
      <AppBar onLeadingPress={() => router.back()} />
      <View style={styles.center}>
        <Text style={[typography.title18Bold, { color: c.text.primary }]}>글 상세</Text>
        <Text style={[typography.body214Regular, { color: c.text.tertiary }]}>글 번호 {id} · 준비 중</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 4 },
});
