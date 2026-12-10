import { StyleSheet, View } from "react-native";

import { useAuth } from "@/auth/AuthProvider";
import { PlaceholderScreen } from "@/components/PlaceholderScreen";
import { Button } from "@/components/ui";

export default function MyScreen() {
  const { signOut } = useAuth();
  return (
    <View style={styles.screen}>
      <PlaceholderScreen title="마이" />
      {/* 로그인 흐름 확인용 임시 버튼 (개발 빌드에서만). MY-05 설정 화면이 생기면 삭제 */}
      {__DEV__ ? (
        <View style={styles.dev}>
          <Button label="로그아웃 (개발용)" size="S" variant="secondary" onPress={signOut} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  dev: { position: "absolute", top: 120, alignSelf: "center" },
});
