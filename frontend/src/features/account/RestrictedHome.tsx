import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import BellIcon from "@/assets/icons/bell.svg";
import LockIcon from "@/assets/icons/lock.svg";
import { EmptyState } from "@/components/ui";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// AU-01 · 이용 제한 중 홈 (Figma 1:1180). 재인증 기간이 지나 미인증(UNVERIFIED)이 된 계정
// 가운데 안내 + [재인증하기] 하나만. 알림 종은 그대로 (재인증 알림 확인용)
export function RestrictedHome() {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.screen, { backgroundColor: c.bg.default, paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <Text role="heading" style={[typography.title20Bold, styles.flex, { color: c.text.primary }]}>
          홈
        </Text>
        <Pressable role="button" accessibilityLabel="알림" hitSlop={10} onPress={() => router.push("/notifications")}>
          <BellIcon width={24} height={24} color={c.icon.default} />
        </Pressable>
      </View>
      <View style={styles.center}>
        <EmptyState
          icon={LockIcon}
          title="글쓰기·채팅·거래 제한 중"
          description={"재인증을 마치면 바로\n다시 쓸 수 있어요"}
          actionLabel="재인증하기"
          onActionPress={() => router.push("/reverify")}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s16,
    paddingHorizontal: space.s24,
    paddingVertical: space.s14,
  },
  flex: { flex: 1 },
  // 탭 바 높이만큼 올려서 화면 가운데에 보이게
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: space.s24, paddingBottom: 96 },
});
