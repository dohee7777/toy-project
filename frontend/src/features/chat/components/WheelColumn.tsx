import { useEffect, useRef, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from "react-native";

import { typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// 돌려서 고르는 세로 목록 한 줄 (Figma CH-03 · 약속 시간 선택 1:5557 "직접 고르기")
// 한 칸 44, 5칸 보임. 가운데 칸이 선택값 (가운데 배경 띠는 부모가 그림)
// 웹은 스냅·관성 끝 이벤트가 일정하지 않아 스크롤이 멈추면(120ms) 가장 가까운 칸으로 맞춤
export const WHEEL_ITEM = 44;
export const WHEEL_VISIBLE = 5;
const SETTLE_MS = 120;

type Props = {
  items: string[];
  index: number;
  onChange: (index: number) => void;
  width: number;
  accessibilityLabel: string;
};

export function WheelColumn({ items, index, onChange, width, accessibilityLabel }: Props) {
  const c = useColors();
  const ref = useRef<ScrollViewInstance>(null);
  const [center, setCenter] = useState(index);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastY = useRef(index * WHEEL_ITEM);

  // 밖에서 값이 바뀌면(공강 칩 선택 등) 그 칸으로 이동
  useEffect(() => {
    if (Math.round(lastY.current / WHEEL_ITEM) === index) return;
    lastY.current = index * WHEEL_ITEM;
    setCenter(index);
    ref.current?.scrollTo({ y: index * WHEEL_ITEM, animated: true });
  }, [index]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const clamp = (i: number) => Math.max(0, Math.min(items.length - 1, i));

  const settle = () => {
    const i = clamp(Math.round(lastY.current / WHEEL_ITEM));
    if (Math.abs(lastY.current - i * WHEEL_ITEM) > 1) ref.current?.scrollTo({ y: i * WHEEL_ITEM, animated: true });
    lastY.current = i * WHEEL_ITEM;
    if (i !== index) onChange(i);
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    lastY.current = e.nativeEvent.contentOffset.y;
    setCenter(clamp(Math.round(lastY.current / WHEEL_ITEM)));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(settle, SETTLE_MS);
  };

  return (
    <View style={{ width, height: WHEEL_ITEM * WHEEL_VISIBLE }} accessibilityLabel={accessibilityLabel}>
      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        snapToInterval={WHEEL_ITEM}
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScroll={onScroll}
        contentOffset={{ x: 0, y: index * WHEEL_ITEM }}
        // Android·웹은 contentOffset 을 무시해서 처음 그릴 때 직접 이동
        onLayout={() => ref.current?.scrollTo({ y: lastY.current, animated: false })}
        contentContainerStyle={styles.content}
        nestedScrollEnabled
      >
        {items.map((label, i) => {
          const distance = Math.abs(i - center);
          return (
            <View key={label} style={styles.item}>
              <Text
                style={[
                  distance === 0 ? typography.title18Bold : typography.body116Regular,
                  { color: distance === 0 ? c.text.primary : distance === 1 ? c.text.secondary : c.text.disabled },
                ]}
              >
                {label}
              </Text>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: WHEEL_ITEM * 2 },
  item: { height: WHEEL_ITEM, alignItems: "center", justifyContent: "center" },
});
