import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppBar, BottomCta } from "@/components/ui";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// 가입·로그인 입력 화면 공통 틀: 앱 바 + 스크롤 내용 + 하단 버튼(키보드 위로 올라옴)
// headline 이 있으면 Figma ON-02·ON-03·LG-01·PW 화면처럼 가운데 큰 제목(앱 바 아래 150) 뒤에 내용
type Props = {
  appBarTitle?: string;
  headline?: string;
  children: ReactNode;
  cta: { label: string; onPress: () => void; disabled?: boolean };
  onBack?: () => void;
};

export function AuthFormLayout({ appBarTitle, headline, children, cta, onBack }: Props) {
  const c = useColors();

  return (
    <SafeAreaView edges={["top"]} style={[styles.screen, { backgroundColor: c.bg.default }]}>
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <AppBar title={appBarTitle} onLeadingPress={onBack} />
        <ScrollView
          style={styles.screen}
          contentContainerStyle={[styles.content, headline ? styles.centered : styles.form]}
          keyboardShouldPersistTaps="handled"
        >
          {headline ? (
            <Text role="heading" style={[typography.headline22Bold, styles.headline, { color: c.text.primary }]}>
              {headline}
            </Text>
          ) : null}
          <View style={styles.body}>{children}</View>
        </ScrollView>
        <BottomCta primary={cta} />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: space.s24, paddingBottom: space.s24 },
  centered: { paddingTop: 150 },
  form: { paddingTop: space.s8 },
  headline: { textAlign: "center", marginBottom: space.s16 },
  body: { gap: space.s16 },
});
