import { router, useLocalSearchParams } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppBar, BottomCta, EmptyState } from "@/components/ui";
import { authFlow } from "@/features/auth/flowStore";
import { findTerm } from "@/features/auth/terms";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// ON-09 약관 상세 (Figma 1:1272). 가입 화면에서 열면(from=signup) [동의하기]로 해당 약관 동의 후 돌아감
// 로그인 여부와 상관없이 열 수 있도록 루트에 둠 (마이 > 설정에서도 재사용)
export default function TermsScreen() {
  const c = useColors();
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const term = findTerm(id);

  return (
    <SafeAreaView edges={["top"]} style={[styles.screen, { backgroundColor: c.bg.default }]}>
      <AppBar title={term?.shortTitle ?? "약관"} />
      {term ? (
        <>
          <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
            <Text role="heading" style={[typography.headline22Bold, { color: c.text.primary }]}>
              {term.title}
            </Text>
            <Text style={[typography.body312Regular, styles.date, { color: c.text.tertiary }]}>
              {term.effectiveDate}
            </Text>
            {term.articles.map((a) => (
              <View key={a.heading} style={styles.article}>
                <Text style={[typography.body116Medium, { color: c.text.primary }]}>{a.heading}</Text>
                <Text style={[typography.body214Regular, { color: c.text.secondary }]}>{a.body}</Text>
              </View>
            ))}
          </ScrollView>
          {from === "signup" ? (
            <BottomCta
              primary={{
                label: "동의하기",
                onPress: () => {
                  authFlow.agree(term.id);
                  router.back();
                },
              }}
            />
          ) : null}
        </>
      ) : (
        <View style={styles.missing}>
          <EmptyState title="약관을 찾을 수 없어요" />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: space.s24, paddingTop: space.s8, paddingBottom: space.s24, gap: space.s16 },
  date: { marginTop: -space.s8 },
  article: { gap: space.s6 },
  missing: { flex: 1, justifyContent: "center" },
});
