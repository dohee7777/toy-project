import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BrandMark } from "@/features/auth/components/BrandMark";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// ON-01 시작 (Figma 1:901). 보라 배경 + [가입하기](흰 버튼) · [로그인](흰 테두리 버튼)
export default function WelcomeScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.screen, { backgroundColor: c.action.primary }]}>
      <View style={styles.brand}>
        <BrandMark />
      </View>
      <View style={[styles.actions, { paddingBottom: Math.max(space.s24, insets.bottom) }]}>
        <Pressable
          role="button"
          accessibilityLabel="가입하기"
          onPress={() => router.push("/signup-email")}
          style={({ pressed }) => [styles.button, { backgroundColor: c.bg.default, opacity: pressed ? 0.85 : 1 }]}
        >
          <Text style={[typography.button16Medium, { color: c.text.brand }]}>가입하기</Text>
        </Pressable>
        <Pressable
          role="button"
          accessibilityLabel="로그인"
          onPress={() => router.push("/login")}
          style={({ pressed }) => [
            styles.button,
            styles.outline,
            { borderColor: c.text.onBrand, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Text style={[typography.button16Medium, { color: c.text.onBrand }]}>로그인</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: "center" },
  brand: { position: "absolute", top: 216 },
  actions: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: space.s24,
    gap: space.s8,
  },
  button: {
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.full,
  },
  outline: { borderWidth: 1 },
});
