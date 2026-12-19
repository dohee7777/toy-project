import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import type { DurationUnit } from "@/api/posts";
import { BottomSheet, Button, Chip, Segmented } from "@/components/ui";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import type { RentPeriodValue } from "../form";

// WR-01A · 대여 기간 선택 (바텀시트) 1:4774, 시간 단위 1:4791
// 날짜 단위 / 시간 단위 중 고르고, "최대 빌려줄 수 있는 기간"을 칩으로 하나 고름 (최소는 1)
// 구해요 글은 기간이 선택이라 [기간 없음] 버튼을 같이 둠
const OPTIONS: Record<DurationUnit, number[]> = { DAY: [1, 2, 3, 7, 14], HOUR: [1, 2, 3, 6] };

type Props = {
  visible: boolean;
  value: RentPeriodValue | null;
  optional?: boolean;
  onClose: () => void;
  onSelect: (value: RentPeriodValue | null) => void;
};

export function RentPeriodSheet({ visible, value, optional, onClose, onSelect }: Props) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title="대여 기간">
      {/* 열 때마다 지금 값으로 다시 시작 */}
      <Body key={String(visible)} value={value} optional={optional} onClose={onClose} onSelect={onSelect} />
    </BottomSheet>
  );
}

function Body({ value, optional, onClose, onSelect }: Omit<Props, "visible">) {
  const c = useColors();
  const [unit, setUnit] = useState<DurationUnit>(value?.unit ?? "DAY");
  const [max, setMax] = useState<number | null>(value?.max ?? null);
  const u = unit === "HOUR" ? "시간" : "일";

  return (
    <View style={styles.body}>
      <Segmented
        options={[
          { value: "DAY", label: "날짜 단위" },
          { value: "HOUR", label: "시간 단위" },
        ]}
        value={unit}
        onChange={(next) => {
          setUnit(next);
          setMax(null);
        }}
      />
      <Text style={[typography.body214Regular, { color: c.text.secondary }]}>
        {unit === "HOUR" ? "최대 빌려줄 수 있는 시간" : "최대 빌려줄 수 있는 기간"}
      </Text>
      <View style={styles.chips}>
        {OPTIONS[unit].map((n) => (
          <Chip key={n} label={`${n}${u}`} selected={max === n} onPress={() => setMax(n)} />
        ))}
      </View>
      {unit === "DAY" ? (
        <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>
          시간 단위를 고르면 1시간 · 3시간 · 6시간처럼 고를 수 있어요
        </Text>
      ) : null}
      <View style={styles.actions}>
        {optional ? (
          <Button
            variant="secondary"
            label="기간 없음"
            style={styles.secondary}
            onPress={() => {
              onSelect(null);
              onClose();
            }}
          />
        ) : null}
        <Button
          label="선택"
          disabled={max == null}
          style={styles.primary}
          onPress={() => {
            if (max == null) return;
            onSelect({ max, unit });
            onClose();
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.s24, paddingTop: space.s16, gap: space.s12 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.s8 },
  actions: { flexDirection: "row", gap: space.s8, paddingTop: space.s12 },
  secondary: { minWidth: 96 },
  primary: { flex: 1 },
});
