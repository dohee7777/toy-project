import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import CheckIcon from "@/assets/icons/check.svg";
import StarFilledIcon from "@/assets/icons/star-filled.svg";
import StarIcon from "@/assets/icons/star.svg";
import { AppBar, BottomCta } from "@/components/ui";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// 단계 화면 공통 (Figma RV-01 후기 작성 · RP-01 신고)
// 앱 바(첫 단계는 닫기, 다음 단계부터 뒤로) + 진행 막대 + "n / 전체" + 제목·설명 + 내용 + 하단 버튼
type StepProps = {
  title: string;
  step: number;
  total: number;
  headline: string;
  description?: string;
  children: ReactNode;
  cta: { label: string; onPress: () => void; disabled?: boolean };
  onBack: () => void;
};

export function StepLayout({ title, step, total, headline, description, children, cta, onBack }: StepProps) {
  const c = useColors();
  return (
    <SafeAreaView edges={["top"]} style={[styles.screen, { backgroundColor: c.bg.default }]}>
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <AppBar variant={step === 1 ? "close" : "back"} title={title} onLeadingPress={onBack} />
        <View style={[styles.track, { backgroundColor: c.border.divider }]}>
          <View style={[styles.bar, { width: `${(step / total) * 100}%`, backgroundColor: c.action.primary }]} />
        </View>
        <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.intro}>
            <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>
              {step} / {total}
            </Text>
            <Text role="heading" style={[typography.headline22Bold, { color: c.text.primary }]}>
              {headline}
            </Text>
            {description ? (
              <Text style={[typography.body214Regular, { color: c.text.secondary }]}>{description}</Text>
            ) : null}
          </View>
          {children}
        </ScrollView>
        <BottomCta primary={cta} />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// 중복 선택 줄 (RV-01 2/3 좋았던 점 · RP-01 1/2 사유). 고르면 소프트 블루 배경 + 파란 글씨·체크
export function OptionRow({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      role="checkbox"
      aria-checked={selected}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.option,
        { backgroundColor: selected ? c.bg.brandSubtle : c.bg.subtle },
        pressed && styles.pressed,
      ]}
    >
      <Text style={[typography.body116Medium, styles.flex, { color: selected ? c.text.onSecondary : c.text.primary }]}>
        {label}
      </Text>
      <CheckIcon width={18} height={18} color={selected ? c.text.onSecondary : c.icon.muted} />
    </Pressable>
  );
}

// 별점 표시 (읽기 전용)
export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  const c = useColors();
  const full = Math.round(value);
  return (
    <View style={styles.stars} accessibilityLabel={`별점 ${value}점`}>
      {[1, 2, 3, 4, 5].map((n) =>
        n <= full ? (
          <StarFilledIcon key={n} width={size} height={size} color={c.text.onSecondary} />
        ) : (
          <StarIcon key={n} width={size} height={size} color={c.icon.muted} />
        ),
      )}
    </View>
  );
}

// 별 눌러 점수 고르기 (RV-01 1/3)
export function StarPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const c = useColors();
  return (
    <View style={styles.picker}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} role="button" accessibilityLabel={`${n}점`} hitSlop={4} onPress={() => onChange(n)}>
          {n <= value ? (
            <StarFilledIcon width={40} height={40} color={c.text.onSecondary} />
          ) : (
            <StarIcon width={40} height={40} color={c.icon.muted} />
          )}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.7 },
  track: { height: 3 },
  bar: { height: 3 },
  content: { paddingHorizontal: space.s24, paddingTop: space.s24, paddingBottom: space.s24, gap: space.s24 },
  intro: { gap: space.s4 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s12,
    paddingHorizontal: space.s20,
    height: 60,
    borderRadius: radius.r12,
  },
  stars: { flexDirection: "row", gap: space.s2 },
  picker: { flexDirection: "row", justifyContent: "center", gap: space.s8 },
});
