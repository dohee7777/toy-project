import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import CheckIcon from "@/assets/icons/check.svg";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// Figma "Toast" (1:703). 하단 탭·버튼 위 16에 2초간 표시
// 배경 bg.inverse·좌우 16·위아래 12·모서리 8, 체크 아이콘 20 + Body2/14 Medium
// 글자·아이콘 색은 bg.inverse의 반대인 bg.default 사용
// (Figma는 text.onBrand(흰색)지만 다크 모드에서는 bg.inverse가 밝은색이라 흰 글씨가 보이지 않음)
type ToastOptions = {
  // 화면 아래(안전 영역 제외)에서 토스트 아래 끝까지 거리. 탭 바·하단 버튼이 있는 화면은 그 높이 + 16
  bottomOffset?: number;
};

type ToastState = { id: number; text: string; bottomOffset?: number };

const ToastContext = createContext<((text: string, options?: ToastOptions) => void) | null>(null);

const DURATION = 2000;

// 앱 최상단(src/app/_layout.tsx)에 한 번 두고, 화면에서는 useToast()로 표시
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const nextId = useRef(0);

  const show = useCallback((text: string, options?: ToastOptions) => {
    nextId.current += 1;
    setToast({ id: nextId.current, text, bottomOffset: options?.bottomOffset });
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast ? <ToastView key={toast.id} {...toast} onHide={() => setToast(null)} /> : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const show = useContext(ToastContext);
  if (!show) throw new Error("useToast는 ToastProvider 안에서만 사용 가능");
  return useMemo(() => ({ show }), [show]);
}

function ToastView({
  text,
  bottomOffset,
  onHide,
}: ToastState & { onHide: () => void }) {
  const insets = useSafeAreaInsets();
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const animation = Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 150, useNativeDriver: true }),
      Animated.delay(DURATION),
      Animated.timing(opacity, { toValue: 0, duration: 150, useNativeDriver: true }),
    ]);
    animation.start(({ finished }) => finished && onHide());
    return () => animation.stop();
  }, [opacity, onHide]);

  return (
    <View
      pointerEvents="none"
      style={[styles.wrapper, { bottom: insets.bottom + (bottomOffset ?? space.s16) }]}
    >
      <Animated.View style={{ opacity }}>
        <Toast text={text} />
      </Animated.View>
    </View>
  );
}

// 토스트 모양만 (직접 배치할 때)
export function Toast({ text }: { text: string }) {
  const c = useColors();

  return (
    <View role="alert" style={[styles.toast, { backgroundColor: c.bg.inverse }]}>
      <CheckIcon width={20} height={20} color={c.bg.default} />
      <Text style={[typography.body214Medium, styles.text, { color: c.bg.default }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { position: "absolute", left: space.s16, right: space.s16 },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s8,
    paddingHorizontal: space.s16,
    paddingVertical: space.s12,
    borderRadius: radius.r8,
  },
  text: { flex: 1 },
});
