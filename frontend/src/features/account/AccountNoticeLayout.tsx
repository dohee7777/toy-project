import type { ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { SvgProps } from "react-native-svg";

import { BottomCta } from "@/components/ui";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// AU-02 이용 정지 · AU-03 졸업 계정 공통 틀 (앱 바 없음)
// 아이콘 원 72(bg.subtle) + 아이콘 32(icon.muted), 제목 Title/18 Bold, 설명 Body2/14 text.secondary, 하단 버튼
type Action = { label: string; onPress: () => void; disabled?: boolean };

type Props = {
  icon: React.FC<SvgProps>;
  title: string;
  description: string;
  // 아이콘 위 여백 (Figma AU-02 120, AU-03 200)
  topOffset: number;
  children?: ReactNode;
  primary: Action;
  secondary?: Action;
};

export function AccountNoticeLayout({ icon: Icon, title, description, topOffset, children, primary, secondary }: Props) {
  const c = useColors();

  return (
    <SafeAreaView edges={["top"]} style={[styles.screen, { backgroundColor: c.bg.default }]}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: topOffset }]}>
        <View style={styles.head}>
          <View style={[styles.iconWrap, { backgroundColor: c.bg.subtle }]}>
            <Icon width={32} height={32} color={c.icon.muted} />
          </View>
          <Text role="heading" style={[typography.title18Bold, styles.center, { color: c.text.primary }]}>
            {title}
          </Text>
          <Text style={[typography.body214Regular, styles.center, { color: c.text.secondary }]}>{description}</Text>
        </View>
        {children}
      </ScrollView>
      <BottomCta primary={primary} secondary={secondary} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: space.s24, paddingBottom: space.s24, gap: space.s32 },
  head: { alignItems: "center", gap: space.s10 },
  iconWrap: { width: 72, height: 72, borderRadius: radius.full, alignItems: "center", justifyContent: "center" },
  center: { textAlign: "center" },
});
