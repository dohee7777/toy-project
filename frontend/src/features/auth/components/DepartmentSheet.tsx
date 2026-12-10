import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import type { Department } from "@/api/auth";
import { BottomSheet, RadioRow, SearchBar } from "@/components/ui";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// ON-08 학과 선택 (Figma 1:1191, 검색 결과 없음 1:1262)
// 단과대학별 목록, 이름 검색. 최대 3개까지 골라 두고 바깥을 눌러 닫음 (누른 순서 = 배지 순서)
export const MAX_DEPARTMENTS = 3;

type Props = {
  visible: boolean;
  onClose: () => void;
  departments: Department[];
  selected: string[];
  onChange: (codes: string[]) => void;
};

export function DepartmentSheet({ visible, onClose, departments, selected, onChange }: Props) {
  const c = useColors();
  const [query, setQuery] = useState("");
  const [limitHit, setLimitHit] = useState(false);

  const groups = useMemo(() => {
    const q = query.trim().replace(/\s/g, "");
    const filtered = q ? departments.filter((d) => d.name.replace(/\s/g, "").includes(q)) : departments;
    const byCollege = new Map<string, Department[]>();
    for (const d of filtered) byCollege.set(d.college, [...(byCollege.get(d.college) ?? []), d]);
    return [...byCollege.entries()];
  }, [departments, query]);

  const toggle = (code: string) => {
    if (selected.includes(code)) {
      setLimitHit(false);
      onChange(selected.filter((s) => s !== code));
    } else if (selected.length >= MAX_DEPARTMENTS) {
      setLimitHit(true);
    } else {
      onChange([...selected, code]);
    }
  };

  const close = () => {
    setQuery("");
    setLimitHit(false);
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={close} title="학과 선택" maxHeightRatio={0.7}>
      <View style={styles.search}>
        <SearchBar value={query} onChangeText={setQuery} placeholder="학과 이름 검색" />
        {limitHit ? (
          <Text role="alert" style={[typography.body312Medium, { color: c.text.danger }]}>
            학과는 최대 {MAX_DEPARTMENTS}개까지 고를 수 있어요
          </Text>
        ) : null}
      </View>
      {groups.length === 0 ? (
        <View style={styles.empty}>
          <Text style={[typography.title16Bold, { color: c.text.primary }]}>검색 결과가 없어요</Text>
          <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>
            학과 이름을 정확히 입력해 주세요
          </Text>
        </View>
      ) : (
        <ScrollView style={styles.list} contentContainerStyle={styles.listContent} keyboardShouldPersistTaps="handled">
          {groups.map(([college, items]) => (
            <View key={college}>
              <Text style={[typography.body312Medium, { color: c.text.tertiary }]}>{college}</Text>
              {items.map((d) => (
                <RadioRow
                  key={d.code}
                  label={d.name}
                  selected={selected.includes(d.code)}
                  onPress={() => toggle(d.code)}
                />
              ))}
            </View>
          ))}
        </ScrollView>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  search: { paddingHorizontal: space.s24, paddingTop: space.s12, paddingBottom: space.s16, gap: space.s8 },
  list: { flexShrink: 1 },
  listContent: { paddingHorizontal: space.s24, gap: space.s8 },
  empty: { alignItems: "center", gap: space.s8, paddingTop: space.s24, paddingBottom: space.s40 },
});
