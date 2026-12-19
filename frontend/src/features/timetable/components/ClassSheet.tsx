import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { TIMETABLE_DAYS, type ClassItem, type TimetableDay } from "@/api/timetable";
import DownIcon from "@/assets/icons/down.svg";
import { BottomSheet, Button, Chip, Input } from "@/components/ui";
import { WHEEL_ITEM, WheelColumn } from "@/features/chat/components/WheelColumn";
import { clockLabel } from "@/features/chat/format";
import { SelectField } from "@/features/write/components/SelectField";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { DAY_LABEL, findOverlap, toMinutes } from "../time";

// TT-01 수업 고치기 46:6367 · 일정 추가 51:6550 (바텀시트)
// 이름 · 요일(하나만) · 시작·끝. 시작·끝 칸을 누르면 시트 안에서 시간 휠(오전/오후 · 시 · 5분 단위)로 바뀜
// - 고치기: [삭제] + [저장] / 추가: [추가]
// - 이름 없음, 끝이 시작보다 빠름, 같은 요일 다른 일정과 겹침이면 저장 버튼을 끔
export type ClassSheetTarget = { mode: "edit"; index: number; item: ClassItem } | { mode: "add"; item: ClassItem };

type Props = {
  target: ClassSheetTarget | null;
  // 겹침 검사용 전체 목록
  classes: ClassItem[];
  onClose: () => void;
  onSave: (item: ClassItem) => void;
  onDelete: () => void;
};

export function ClassSheet({ target, classes, onClose, onSave, onDelete }: Props) {
  const title = target?.mode === "edit" ? "수업 고치기" : "일정 추가";
  return (
    <BottomSheet visible={!!target} onClose={onClose} title={title}>
      {target ? (
        <Form
          key={target.mode === "edit" ? `edit-${target.index}` : "add"}
          target={target}
          classes={classes}
          onSave={onSave}
          onDelete={onDelete}
        />
      ) : null}
    </BottomSheet>
  );
}

type Step = "form" | "start" | "end";

function Form({
  target,
  classes,
  onSave,
  onDelete,
}: Omit<Props, "target" | "onClose"> & { target: ClassSheetTarget }) {
  const c = useColors();
  const [item, setItem] = useState<ClassItem>(target.item);
  const [step, setStep] = useState<Step>("form");
  const editing = target.mode === "edit";

  if (step !== "form") {
    return (
      <TimeStep
        value={step === "start" ? item.start : item.end}
        onSelect={(t) => {
          setItem((x) => ({ ...x, [step]: t }));
          setStep("form");
        }}
      />
    );
  }

  const name = item.name.trim();
  const orderError = toMinutes(item.end) <= toMinutes(item.start) ? "끝 시각이 시작보다 늦어야 해요" : null;
  const overlap = orderError ? undefined : findOverlap(classes, item, editing ? target.index : -1);
  const timeError = orderError ?? (overlap ? `같은 시간에 '${overlap.name}'이 있어요` : null);
  const ready = name.length > 0 && !timeError;
  const save = () => ready && onSave({ ...item, name });

  return (
    <View style={styles.body}>
      <Input
        label={editing ? "수업 이름" : "일정 이름"}
        placeholder={editing ? "수업 이름" : "예: 영어 학원"}
        value={item.name}
        maxLength={50}
        returnKeyType="done"
        onChangeText={(v) => setItem((x) => ({ ...x, name: v }))}
      />

      <View style={styles.section}>
        <Text style={[typography.body214Medium, { color: c.text.secondary }]}>요일</Text>
        <View style={styles.chips}>
          {TIMETABLE_DAYS.map((d: TimetableDay) => (
            <Chip key={d} label={DAY_LABEL[d]} selected={item.day === d} onPress={() => setItem((x) => ({ ...x, day: d }))} />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.row}>
          <View style={styles.field}>
            <Text style={[typography.body214Medium, styles.inset, { color: c.text.secondary }]}>시작</Text>
            <SelectField
              placeholder="시작"
              value={clockLabel(item.start)}
              icon={<DownIcon width={20} height={20} color={c.icon.default} />}
              error={!!timeError}
              onPress={() => setStep("start")}
            />
          </View>
          <View style={styles.field}>
            <Text style={[typography.body214Medium, styles.inset, { color: c.text.secondary }]}>끝</Text>
            <SelectField
              placeholder="끝"
              value={clockLabel(item.end)}
              icon={<DownIcon width={20} height={20} color={c.icon.default} />}
              error={!!timeError}
              onPress={() => setStep("end")}
            />
          </View>
        </View>
        {timeError ? (
          <Text style={[typography.body214Medium, styles.inset, { color: c.text.danger }]}>{timeError}</Text>
        ) : null}
      </View>

      <View style={styles.row}>
        {editing ? <Button variant="secondary" label="삭제" onPress={onDelete} /> : null}
        <Button label={editing ? "저장" : "추가"} disabled={!ready} onPress={save} style={styles.grow} />
      </View>
    </View>
  );
}

// ---- 시간 휠 (약속 잡기 CH-03 직접 고르기와 같은 모양) ----
const AMPM = ["오전", "오후"];
const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1));
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0"));

function toWheel(time: string) {
  const [h, m] = time.split(":").map(Number);
  return { ampm: h < 12 ? 0 : 1, hour: (h % 12 === 0 ? 12 : h % 12) - 1, minute: Math.min(11, Math.round(m / 5)) };
}

function fromWheel(w: { ampm: number; hour: number; minute: number }) {
  const h12 = w.hour + 1;
  const h = w.ampm === 0 ? h12 % 12 : (h12 % 12) + 12;
  return `${String(h).padStart(2, "0")}:${MINUTES[w.minute]}`;
}

function TimeStep({ value, onSelect }: { value: string; onSelect: (time: string) => void }) {
  const c = useColors();
  const [wheel, setWheel] = useState(() => toWheel(value));
  const time = fromWheel(wheel);

  return (
    <View style={styles.body}>
      <View style={styles.wheels}>
        <View style={[styles.band, { backgroundColor: c.bg.subtle }]} />
        <WheelColumn
          items={AMPM}
          index={wheel.ampm}
          onChange={(ampm) => setWheel((w) => ({ ...w, ampm }))}
          width={72}
          accessibilityLabel="오전 오후"
        />
        <WheelColumn items={HOURS} index={wheel.hour} onChange={(hour) => setWheel((w) => ({ ...w, hour }))} width={64} accessibilityLabel="시" />
        <Text style={[typography.body214Medium, styles.unit, { color: c.text.primary }]}>시</Text>
        <WheelColumn
          items={MINUTES}
          index={wheel.minute}
          onChange={(minute) => setWheel((w) => ({ ...w, minute }))}
          width={64}
          accessibilityLabel="분"
        />
        <Text style={[typography.body214Medium, styles.unit, { color: c.text.primary }]}>분</Text>
      </View>
      <Button label={`${clockLabel(time)} 선택`} onPress={() => onSelect(time)} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.s24, paddingTop: space.s12, gap: space.s16 },
  section: { gap: space.s8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.s8 },
  row: { flexDirection: "row", gap: space.s8 },
  field: { flex: 1, gap: space.s8 },
  inset: { paddingLeft: space.s14 },
  grow: { flex: 1 },
  wheels: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  band: {
    position: "absolute",
    left: 0,
    right: 0,
    top: WHEEL_ITEM * 2,
    height: WHEEL_ITEM,
    borderRadius: radius.r12,
  },
  unit: { width: 24 },
});
