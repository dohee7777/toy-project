import { StyleSheet, Text, useColorScheme, View } from "react-native";

import { colors, typography } from "@/theme/theme";

// 탭 화면을 만들기 전까지 쓰는 임시 화면
export function PlaceholderScreen({ title }: { title: string }) {
  const c = useColorScheme() === "dark" ? colors.dark : colors.light;

  return (
    <View style={[styles.container, { backgroundColor: c.bg.default }]}>
      <Text style={[typography.title18Bold, { color: c.text.primary }]}>{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center" },
});
