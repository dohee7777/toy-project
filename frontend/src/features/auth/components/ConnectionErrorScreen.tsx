import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import WifiOffIcon from "@/assets/icons/wifi.svg";
import { EmptyState } from "@/components/ui";
import { useColors } from "@/theme/useColors";

// LD-01 연결 실패 (Figma 1:984). 서버에 닿지 못했을 때 [다시 시도]
export function ConnectionErrorScreen({ onRetry }: { onRetry: () => void }) {
  const c = useColors();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: c.bg.default }]}>
      <View style={styles.center}>
        <EmptyState
          icon={WifiOffIcon}
          title="인터넷에 연결되지 않았어요"
          description={"연결 상태를 확인한 뒤\n다시 시도해 주세요"}
          actionLabel="다시 시도"
          onActionPress={onRetry}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { position: "absolute", top: 236, left: 0, right: 0, alignItems: "center" },
});
