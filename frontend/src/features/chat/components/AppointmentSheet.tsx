import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { chatApi, type AppointmentSuggestions, type FreeSlot } from "@/api/chat";
import BackIcon from "@/assets/icons/back.svg";
import ClockIcon from "@/assets/icons/clock.svg";
import DownIcon from "@/assets/icons/down.svg";
import RightIcon from "@/assets/icons/right.svg";
import { BottomSheet, Button, RadioRow, Spinner } from "@/components/ui";
import { SelectField } from "@/features/write/components/SelectField";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import {
  clockLabel,
  dateLabel,
  nextDateOf,
  slotStarts,
  toDateString,
  WEEKDAY_INDEX,
  WEEKDAY_NAME,
  weekdayOf,
} from "../format";
import { WHEEL_ITEM, WheelColumn } from "./WheelColumn";

// CH-03 약속 잡기 (Figma 1:5215, 공강 미등록 1:5399, 날짜 선택 1:5428, 시간 선택 1:5557)
// 한 시트 안에서 화면을 바꿈: 약속 잡기 → (날짜 칸) 달력 / (시간 칸) 시간 고르기 → 다시 약속 잡기
// - 겹치는 공강 칩: 누르면 가장 가까운 그 요일·시작 시각으로 바로 채움
// - 내 공강이 없으면 칩 대신 [공강 시간 등록하기] 카드 → TT-01 공강 시간 등록(/timetable)
// - 장소는 캠퍼스 안 목록에서만 (GET /chat-rooms/{id}/appointment-suggestions 의 places)
// - [변경 요청]에서 열면 받은 약속 값으로 채우고 버튼은 [변경 요청 보내기]
export type AppointmentDraft = { date: string; time: string; placeId: number };

type Props = {
  visible: boolean;
  roomId: number;
  initial?: AppointmentDraft | null;
  mode: "propose" | "change";
  onClose: () => void;
  onSubmit: (draft: AppointmentDraft) => Promise<boolean>;
  onRegisterFreeTime: () => void;
};

type Step = "main" | "date" | "time";

export function AppointmentSheet(props: Props) {
  const [step, setStep] = useState<Step>("main");
  const [date, setDate] = useState<string | null>(null);
  const title = step === "main" ? (props.mode === "change" ? "약속 변경 요청" : "약속 잡기") : step === "date" ? "약속 날짜" : `약속 시간 · ${date ? dateLabel(date) : ""}`;
  return (
    <BottomSheet visible={props.visible} onClose={props.onClose} title={title} maxHeightRatio={0.9}>
      {props.visible ? <Body key={String(props.visible)} {...props} step={step} setStep={setStep} onDate={setDate} /> : null}
    </BottomSheet>
  );
}

function Body({
  roomId,
  initial,
  mode,
  onClose,
  onSubmit,
  onRegisterFreeTime,
  step,
  setStep,
  onDate,
}: Props & { step: Step; setStep: (s: Step) => void; onDate: (d: string | null) => void }) {
  const c = useColors();
  const [data, setData] = useState<AppointmentSuggestions | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [date, setDate] = useState<string | null>(initial?.date ?? null);
  const [time, setTime] = useState<string | null>(initial?.time ?? null);
  const [placeId, setPlaceId] = useState<number | null>(initial?.placeId ?? null);
  const [saving, setSaving] = useState(false);

  // 시트를 열 때마다 첫 화면부터
  useEffect(() => setStep("main"), [setStep]);
  useEffect(() => onDate(date), [date, onDate]);

  useEffect(() => {
    let alive = true;
    chatApi
      .getSuggestions(roomId)
      .then((res) => {
        if (!alive) return;
        setData(res);
        // 처음 열 때: 첫 번째 겹치는 공강, 없으면 내일 낮 12시 / 장소는 첫 번째
        const first = res.freeSlots[0];
        setDate((d) => d ?? (first ? nextDateOf(first.day) : toDateString(new Date(Date.now() + 86400000))));
        setTime((t) => t ?? (first ? first.start : "12:00"));
        setPlaceId((p) => p ?? res.places[0]?.id ?? null);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [roomId, attempt]);

  if (!data) {
    return (
      <View style={styles.loading}>
        {failed ? (
          <>
            <Text style={[typography.body214Regular, { color: c.text.secondary }]}>약속 정보를 불러오지 못했어요</Text>
            <Button
              size="S"
              variant="secondary"
              label="다시 시도"
              onPress={() => {
                setFailed(false);
                setAttempt((a) => a + 1);
              }}
            />
          </>
        ) : (
          <Spinner />
        )}
      </View>
    );
  }

  if (step === "date") {
    return (
      <DateStep
        value={date}
        slots={data.freeSlots}
        onBack={() => setStep("main")}
        onSelect={(d) => {
          setDate(d);
          setStep("main");
        }}
      />
    );
  }

  if (step === "time" && date) {
    return (
      <TimeStep
        value={time}
        slots={data.freeSlots.filter((s) => WEEKDAY_INDEX[s.day] === weekdayOf(date))}
        onSelect={(t) => {
          setTime(t);
          setStep("main");
        }}
      />
    );
  }

  const ready = !!date && !!time && placeId != null;
  const submit = async () => {
    if (!ready || saving) return;
    setSaving(true);
    const ok = await onSubmit({ date: date!, time: time!, placeId: placeId! });
    setSaving(false);
    if (ok) onClose();
  };

  const chipSelected = (s: FreeSlot) => !!date && !!time && WEEKDAY_INDEX[s.day] === weekdayOf(date) && time === s.start;

  return (
    <View style={styles.body}>
      <View style={styles.fields}>
        <View style={styles.dateField}>
          <Text style={[typography.body214Medium, { color: c.text.secondary }]}>날짜</Text>
          <SelectField
            placeholder="날짜"
            value={date ? dateLabel(date) : null}
            icon={<DownIcon width={20} height={20} color={c.icon.default} />}
            onPress={() => setStep("date")}
          />
        </View>
        <View style={styles.timeField}>
          <Text style={[typography.body214Medium, { color: c.text.secondary }]}>시간</Text>
          <SelectField
            placeholder="시간"
            value={time ? clockLabel(time) : null}
            icon={<DownIcon width={20} height={20} color={c.icon.default} />}
            onPress={() => setStep("time")}
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[typography.body214Medium, { color: c.text.secondary }]}>겹치는 공강</Text>
        {!data.myFreeTimeRegistered ? (
          <Pressable
            role="button"
            onPress={onRegisterFreeTime}
            style={({ pressed }) => [styles.register, { borderColor: c.border.default, backgroundColor: pressed ? c.bg.subtle : c.bg.default }]}
          >
            <View style={[styles.registerIcon, { backgroundColor: c.bg.brandSubtle }]}>
              <ClockIcon width={24} height={24} color={c.text.onSecondary} />
            </View>
            <View style={styles.grow}>
              <Text style={[typography.title16Bold, { color: c.text.primary }]}>공강 시간 등록하기</Text>
              <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>등록하면 겹치는 공강을{"\n"}바로 찾아 드려요</Text>
            </View>
            <RightIcon width={20} height={20} color={c.icon.secondary} />
          </Pressable>
        ) : data.freeSlots.length === 0 ? (
          <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>두 사람이 겹치는 공강이 없어요. 날짜와 시간을 직접 골라 주세요</Text>
        ) : (
          <>
            <View style={styles.chips}>
              {data.freeSlots.map((s) => (
                <SlotChip
                  key={`${s.day}${s.start}`}
                  label={`${WEEKDAY_NAME[s.day]} ${s.start}~${s.end}`}
                  selected={chipSelected(s)}
                  onPress={() => {
                    setDate(nextDateOf(s.day));
                    setTime(s.start);
                  }}
                />
              ))}
            </View>
            <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>두 사람이 등록한 공강 중 겹치는 시간이에요</Text>
          </>
        )}
      </View>

      <View style={styles.section}>
        <Text style={[typography.body214Medium, { color: c.text.secondary }]}>거래 장소 (캠퍼스 안)</Text>
        <ScrollView style={styles.places} nestedScrollEnabled>
          {data.places.map((p) => (
            <RadioRow key={p.id} label={p.name} selected={placeId === p.id} onPress={() => setPlaceId(p.id)} />
          ))}
        </ScrollView>
      </View>

      <Button label={mode === "change" ? "변경 요청 보내기" : "약속 보내기"} disabled={!ready || saving} onPress={submit} />
    </View>
  );
}

function SlotChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      role="button"
      aria-selected={selected}
      onPress={onPress}
      style={[
        styles.chip,
        selected
          ? { backgroundColor: c.bg.brandSubtle, borderColor: c.bg.brandSubtle }
          : { backgroundColor: c.bg.default, borderColor: c.border.default },
      ]}
    >
      <Text style={[typography.body214Regular, { color: selected ? c.text.onSecondary : c.text.primary }]}>{label}</Text>
    </Pressable>
  );
}

// ---- 날짜: 달력 (겹치는 공강이 있는 요일에 점) ----
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

function DateStep({
  value,
  slots,
  onBack,
  onSelect,
}: {
  value: string | null;
  slots: FreeSlot[];
  onBack: () => void;
  onSelect: (date: string) => void;
}) {
  const c = useColors();
  const today = toDateString(new Date());
  const start = value ? new Date(`${value}T00:00:00`) : new Date();
  const [month, setMonth] = useState({ y: start.getFullYear(), m: start.getMonth() });
  const [picked, setPicked] = useState<string | null>(value && value >= today ? value : null);
  const slotDays = useMemo(() => new Set(slots.map((s) => WEEKDAY_INDEX[s.day])), [slots]);

  const first = new Date(month.y, month.m, 1);
  const days = new Date(month.y, month.m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(first.getDay()).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const now = new Date();
  const canGoPrev = month.y > now.getFullYear() || (month.y === now.getFullYear() && month.m > now.getMonth());
  const move = (delta: number) => {
    const d = new Date(month.y, month.m + delta, 1);
    setMonth({ y: d.getFullYear(), m: d.getMonth() });
  };

  return (
    <View style={styles.body}>
      <View style={styles.monthHeader}>
        <Pressable
          role="button"
          accessibilityLabel={canGoPrev ? "이전 달" : "약속 잡기로 돌아가기"}
          hitSlop={10}
          onPress={() => (canGoPrev ? move(-1) : onBack())}
        >
          <BackIcon width={20} height={20} color={c.icon.default} />
        </Pressable>
        <Text style={[typography.title16Bold, { color: c.text.primary }]}>
          {month.y}년 {month.m + 1}월
        </Text>
        <Pressable role="button" accessibilityLabel="다음 달" hitSlop={10} onPress={() => move(1)}>
          <RightIcon width={20} height={20} color={c.icon.default} />
        </Pressable>
      </View>
      <View style={styles.grid}>
        {WEEK.map((w, i) => (
          <View key={w} style={styles.cell}>
            <Text style={[typography.body312Regular, { color: i === 0 ? c.text.danger : c.text.tertiary }]}>{w}</Text>
          </View>
        ))}
        {cells.map((d, i) => {
          if (d == null) return <View key={`e${i}`} style={styles.cell} />;
          const date = toDateString(new Date(month.y, month.m, d));
          const past = date < today;
          const selected = date === picked;
          const sunday = i % 7 === 0;
          const dot = !past && slotDays.has(i % 7);
          return (
            <Pressable
              key={date}
              role="button"
              accessibilityLabel={`${month.m + 1}월 ${d}일${dot ? ", 겹치는 공강 있음" : ""}`}
              aria-selected={selected}
              disabled={past}
              onPress={() => setPicked(date)}
              style={styles.cell}
            >
              <View style={[styles.day, selected && { backgroundColor: c.action.primary }]}>
                <Text
                  style={[
                    typography.body214Regular,
                    { color: selected ? c.text.onBrand : past ? c.text.disabled : sunday ? c.text.danger : c.text.primary },
                  ]}
                >
                  {d}
                </Text>
              </View>
              <View style={[styles.dot, { backgroundColor: dot && !selected ? c.action.primary : "transparent" }]} />
            </Pressable>
          );
        })}
      </View>
      {slotDays.size > 0 ? (
        <View style={styles.legend}>
          <View style={[styles.dot, { backgroundColor: c.action.primary }]} />
          <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>겹치는 공강이 있는 날</Text>
        </View>
      ) : null}
      <Button label={picked ? `${dateLabel(picked)} 선택` : "날짜를 골라 주세요"} disabled={!picked} onPress={() => picked && onSelect(picked)} />
    </View>
  );
}

// ---- 시간: 겹치는 공강 칩 + 직접 고르기(오전/오후 · 시 · 5분 단위 분) ----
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

function TimeStep({ value, slots, onSelect }: { value: string | null; slots: FreeSlot[]; onSelect: (time: string) => void }) {
  const c = useColors();
  const [wheel, setWheel] = useState(() => toWheel(value ?? "12:00"));
  const time = fromWheel(wheel);
  const starts = slots.flatMap((s) => slotStarts(s.start, s.end));

  return (
    <View style={styles.body}>
      {starts.length > 0 ? (
        <View style={styles.section}>
          <Text style={[typography.title16Bold, { color: c.text.primary }]}>겹치는 공강</Text>
          <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>두 사람 모두 비는 시간이에요. 누르면 바로 골라져요</Text>
          <View style={styles.chips}>
            {starts.map((t) => (
              <SlotChip key={t} label={clockLabel(t)} selected={t === time} onPress={() => setWheel(toWheel(t))} />
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <Text style={[typography.title16Bold, { color: c.text.primary }]}>직접 고르기</Text>
        <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>
          {starts.length > 0 ? "겹치는 공강이 맞지 않으면 직접 시간을 골라요" : "약속 시간을 골라요"}
        </Text>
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
      </View>

      <Button label={`${clockLabel(time)} 선택`} onPress={() => onSelect(time)} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.s24, paddingTop: space.s16, gap: space.s16 },
  loading: { minHeight: 240, alignItems: "center", justifyContent: "center", gap: space.s12 },
  fields: { flexDirection: "row", gap: space.s8 },
  dateField: { flex: 1.2, gap: space.s8 },
  timeField: { flex: 1, gap: space.s8 },
  section: { gap: space.s8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.s8 },
  chip: { height: 36, paddingHorizontal: space.s12, borderRadius: radius.full, borderWidth: 1, justifyContent: "center" },
  register: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s12,
    padding: space.s16,
    borderWidth: 1,
    borderRadius: radius.r16,
  },
  registerIcon: { width: 40, height: 40, borderRadius: radius.r10, alignItems: "center", justifyContent: "center" },
  grow: { flex: 1, minWidth: 0, gap: space.s2 },
  places: { maxHeight: 46 * 3.5 },
  monthHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", height: 32 },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: `${100 / 7}%`, height: 48, alignItems: "center", justifyContent: "center" },
  day: { width: 36, height: 36, borderRadius: radius.full, alignItems: "center", justifyContent: "center" },
  dot: { width: 4, height: 4, borderRadius: 2 },
  legend: { flexDirection: "row", alignItems: "center", gap: space.s6 },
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
