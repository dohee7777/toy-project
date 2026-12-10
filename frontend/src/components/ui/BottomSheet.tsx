import { useEffect, useState, type ReactNode } from "react";
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { Dim } from "./Dim";

// Figma "Bottom sheet" + "Sheet header" (1:729). 화면 아래에서 올라오는 시트, 뒤에 Dim
// 위 모서리 20, 머리 높이 50(제목 Title/20 Bold, 좌우 24·위 24). 내용 좌우 24는 children 쪽에서
// 아래 여백 24(홈 인디케이터가 더 크면 그 높이)
// 바깥(Dim)·Android 뒤로가기로 onClose
type Props = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  // 시트 최대 높이(화면 높이 대비 비율). 내용이 길면 children 안의 ScrollView가 줄어듦
  maxHeightRatio?: number;
};

const DURATION = 220;

export function BottomSheet({ visible, onClose, title, children, maxHeightRatio = 0.85 }: Props) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const [progress] = useState(() => new Animated.Value(0));
  // 닫힐 때 내려가는 애니메이션이 끝날 때까지 Modal을 유지
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (!mounted) return;
    const animation = Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: DURATION,
      easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
    return () => animation.stop();
  }, [visible, mounted, progress]);

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [windowHeight, 0] });

  return (
    <Modal transparent visible={mounted} animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: progress }]}>
          <Dim onPress={onClose} />
        </Animated.View>
        <Animated.View
          role="dialog"
          aria-modal
          style={[
            styles.sheet,
            {
              backgroundColor: c.bg.default,
              maxHeight: windowHeight * maxHeightRatio,
              paddingBottom: Math.max(space.s24, insets.bottom),
              transform: [{ translateY }],
            },
          ]}
        >
          {title ? (
            <View style={styles.header}>
              <Text role="heading" style={[typography.title20Bold, { color: c.text.primary }]}>
                {title}
              </Text>
            </View>
          ) : null}
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    borderTopLeftRadius: radius.r20,
    borderTopRightRadius: radius.r20,
    overflow: "hidden",
  },
  header: { height: 50, justifyContent: "flex-end", paddingHorizontal: space.s24 },
});
