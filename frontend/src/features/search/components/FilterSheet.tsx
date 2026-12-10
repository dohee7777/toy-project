import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { authApi, type Department } from "@/api/auth";
import { postsApi, type BookCondition, type Category, type CategoryCode } from "@/api/posts";
import SearchIcon from "@/assets/icons/search.svg";
import { useAuth } from "@/auth/AuthProvider";
import { BottomSheet, Button, Chip, Input, Toggle } from "@/components/ui";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { DEFAULT_FILTERS, type Filters, type MethodChip } from "../searchStore";

// HM-02 필터 (Figma 1:1403, 교재·도서 선택 시 책 상태 1:1658)
// 물품 카테고리(여러 개) · 학과(하나, 내 학과 칩 + 다른 학과 검색) · 가격대 · 거래 방식(여러 개)
// · 나눔만 보기 · 거래 완료 숨기기 · 예약 중 숨기기. [적용]을 눌러야 반영, [초기화]는 기본값으로
type Props = {
  visible: boolean;
  onClose: () => void;
  value: Filters;
  onApply: (filters: Filters) => void;
};

const BOOK_CONDITIONS: { code: BookCondition; label: string }[] = [
  { code: "NO_UNDERLINE", label: "밑줄 없음" },
  { code: "NO_NOTES", label: "필기 없음" },
  { code: "NO_NAME", label: "이름 없음" },
  { code: "CLEAN_COVER", label: "겉표지 깨끗" },
  { code: "NO_DAMAGE", label: "파손 없음" },
];

const METHODS: { code: MethodChip; label: string }[] = [
  { code: "SELL", label: "판매" },
  { code: "RENT", label: "대여" },
  { code: "EXCHANGE", label: "교환" },
];

// 카테고리·학과 목록은 앱이 켜져 있는 동안 한 번만 받아 둠
let categoryCache: Category[] | null = null;
let departmentCache: Department[] | null = null;

function toggle<T>(list: T[], item: T) {
  return list.includes(item) ? list.filter((v) => v !== item) : [...list, item];
}

export function FilterSheet({ visible, onClose, value, onApply }: Props) {
  const c = useColors();
  const { user } = useAuth();
  const [draft, setDraft] = useState(value);
  const [categories, setCategories] = useState(categoryCache ?? []);
  const [departments, setDepartments] = useState(departmentCache ?? []);
  const [deptQuery, setDeptQuery] = useState("");

  // 열 때마다 지금 적용된 값에서 시작
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setDraft(value);
      setDeptQuery("");
    }
  }

  useEffect(() => {
    if (!visible) return;
    if (!categoryCache) {
      postsApi
        .getCategories()
        .then(({ items }) => {
          categoryCache = items;
          setCategories(items);
        })
        .catch(() => {});
    }
    if (!departmentCache) {
      authApi
        .getDepartments()
        .then(({ items }) => {
          departmentCache = items;
          setDepartments(items);
        })
        .catch(() => {});
    }
  }, [visible]);

  const set = (patch: Partial<Filters>) => setDraft((d) => ({ ...d, ...patch }));

  // 내 학과(복수전공 포함)를 먼저 칩으로. /users/me 학과는 이름 또는 code 라 둘 다 맞춰 봄
  const myDepartments = useMemo(
    () =>
      (user?.departments ?? [])
        .map((v) => departments.find((d) => d.code === v || d.name === v))
        .filter((d): d is Department => !!d),
    [user, departments],
  );
  const deptChips = useMemo(() => {
    const picked = departments.find((d) => d.code === draft.department);
    return picked && !myDepartments.includes(picked) ? [...myDepartments, picked] : myDepartments;
  }, [departments, draft.department, myDepartments]);

  const deptResults = useMemo(() => {
    const q = deptQuery.trim().replace(/\s/g, "");
    if (!q) return [];
    return departments.filter((d) => d.name.replace(/\s/g, "").includes(q)).slice(0, 6);
  }, [departments, deptQuery]);

  const pickDepartment = (code: string) => {
    set({ department: draft.department === code ? null : code });
    setDeptQuery("");
  };

  const label = (text: string) => (
    <Text style={[typography.body214Medium, { color: c.text.secondary }]}>{text}</Text>
  );
  const heading = (text: string) => (
    <Text role="heading" style={[typography.title16Bold, { color: c.text.primary }]}>
      {text}
    </Text>
  );

  return (
    <BottomSheet visible={visible} onClose={onClose} title="필터" maxHeightRatio={0.9}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.section}>
          {label("물품 카테고리")}
          <View style={styles.chips}>
            {categories.map((cat) => (
              <Chip
                key={cat.code}
                label={cat.name}
                selected={draft.categories.includes(cat.code)}
                onPress={() => set({ categories: toggle<CategoryCode>(draft.categories, cat.code) })}
              />
            ))}
          </View>
          {draft.categories.includes("BOOK") ? (
            <View style={[styles.bookBox, { backgroundColor: c.bg.subtle }]}>
              {BOOK_CONDITIONS.map((b) => (
                <Chip
                  key={b.code}
                  label={b.label}
                  selected={draft.bookCondition.includes(b.code)}
                  onPress={() => set({ bookCondition: toggle(draft.bookCondition, b.code) })}
                />
              ))}
            </View>
          ) : null}
        </View>

        <View style={styles.section}>
          {heading("학과")}
          {deptChips.length > 0 ? (
            <View style={styles.chips}>
              {deptChips.map((d) => (
                <Chip
                  key={d.code}
                  label={d.name}
                  selected={draft.department === d.code}
                  onPress={() => pickDepartment(d.code)}
                />
              ))}
            </View>
          ) : null}
          <Input
            value={deptQuery}
            onChangeText={setDeptQuery}
            placeholder="다른 학과 검색"
            returnKeyType="search"
            rightIcon={<SearchIcon width={24} height={24} color={c.icon.default} />}
          />
          {deptQuery.trim() ? (
            deptResults.length > 0 ? (
              <View style={styles.chips}>
                {deptResults.map((d) => (
                  <Chip
                    key={d.code}
                    label={d.name}
                    selected={draft.department === d.code}
                    onPress={() => pickDepartment(d.code)}
                  />
                ))}
              </View>
            ) : (
              <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>
                찾는 학과가 없어요
              </Text>
            )
          ) : null}
        </View>

        <View style={styles.section}>
          {label("가격대")}
          <View style={styles.priceRow}>
            <View style={styles.priceField}>
              <Input
                value={draft.minPrice}
                onChangeText={(t) => set({ minPrice: t.replace(/[^\d]/g, "") })}
                placeholder="최소"
                keyboardType="number-pad"
                suffix="원"
                accessibilityLabel="최소 가격"
              />
            </View>
            <Text style={[typography.body214Regular, { color: c.text.tertiary }]}>~</Text>
            <View style={styles.priceField}>
              <Input
                value={draft.maxPrice}
                onChangeText={(t) => set({ maxPrice: t.replace(/[^\d]/g, "") })}
                placeholder="최대"
                keyboardType="number-pad"
                suffix="원"
                accessibilityLabel="최대 가격"
              />
            </View>
          </View>
        </View>

        <View style={styles.section}>
          {label("거래 방식")}
          <View style={styles.chips}>
            {METHODS.map((m) => (
              <Chip
                key={m.code}
                label={m.label}
                selected={draft.methods.includes(m.code)}
                onPress={() => set({ methods: toggle(draft.methods, m.code) })}
              />
            ))}
          </View>
        </View>

        <View>
          {(
            [
              ["giveawayOnly", "나눔(0원)만 보기"],
              ["hideDone", "거래 완료 숨기기"],
              ["hideReserved", "예약 중 숨기기"],
            ] as const
          ).map(([key, text]) => (
            <View key={key} style={[styles.toggleRow, { borderBottomColor: c.border.divider }]}>
              <Text style={[typography.body116Regular, styles.toggleLabel, { color: c.text.primary }]}>
                {text}
              </Text>
              <Toggle
                value={draft[key]}
                onValueChange={(v) => set({ [key]: v })}
                accessibilityLabel={text}
              />
            </View>
          ))}
        </View>
      </ScrollView>

      <View style={styles.actions}>
        <Button
          label="초기화"
          variant="secondary"
          onPress={() => setDraft(DEFAULT_FILTERS)}
          style={styles.reset}
        />
        <Button label="적용" onPress={() => onApply(draft)} style={styles.apply} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  scroll: { flexShrink: 1 },
  content: { paddingHorizontal: space.s24, paddingTop: space.s12, gap: space.s20 },
  section: { gap: space.s12 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.s8 },
  bookBox: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.s8,
    padding: space.s14,
    borderRadius: radius.r12,
  },
  priceRow: { flexDirection: "row", alignItems: "center", gap: space.s8 },
  priceField: { flex: 1 },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: space.s12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  toggleLabel: { flex: 1 },
  actions: { flexDirection: "row", gap: space.s8, paddingHorizontal: space.s24, paddingTop: space.s16 },
  reset: { flex: 1 },
  apply: { flex: 2 },
});
