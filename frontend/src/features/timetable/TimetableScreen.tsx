import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ApiError, isConnectionError } from "@/api/client";
import { timetableApi, type ClassItem, type TimetableDay } from "@/api/timetable";
import { uploadImages } from "@/api/upload";
import CameraIcon from "@/assets/icons/camera.svg";
import EditIcon from "@/assets/icons/edit.svg";
import PlusIcon from "@/assets/icons/plus.svg";
import RightIcon from "@/assets/icons/right.svg";
import { AppBar, BottomCta, Button, Dialog, Spinner, useToast } from "@/components/ui";
import { radius, space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { ClassSheet, type ClassSheetTarget } from "./components/ClassSheet";
import { TimetableGrid } from "./components/TimetableGrid";
import { fromMinutes, sortClasses } from "./time";

// TT-01 공강 시간 등록
// 1:6684 캡처 올리기 · 1:6703 읽는 중 · 1:6766 읽기 실패 · 1:6722 인식 결과 확인 · 58:6426 직접 입력
// 46:6367 수업 고치기 · 51:6550 일정 추가 (ClassSheet)
// - 들어오면 GET /users/me/free-times. 등록한 수업이 있으면 바로 시간표(고치기), 없으면 캡처 올리기
// - 캡처: 사진 고르기 → Cloudinary 업로드 → POST /timetable/recognize → 결과 확인
//   인식 API는 아직 서버에 없어서(🤖) 실패하면 "읽기 실패" + 직접 입력 안내
// - 저장: PUT /users/me/free-times {classes} (서버가 공강 계산). 저장 후 이전 화면으로
// - 들어오는 곳: 채팅 약속 잡기(CH-03) [공강 시간 등록하기], 이후 마이 설정(MY-05)·새 학기 알림(NT-01)
type Upload = { status: "idle" } | { status: "reading" } | { status: "failed"; imageUri: string; message: string };

type Source = "recognized" | "manual" | "saved";

type Phase =
  | { name: "loading" }
  | { name: "loadFailed" }
  | { name: "upload" }
  | { name: "edit"; source: Source };

const HEAD: Record<Source, { title: string; sub: string }> = {
  recognized: { title: "읽은 시간표가 맞는지\n확인해 주세요", sub: "칸을 눌러 시간을 고칠 수 있어요" },
  manual: { title: "수업과 일정을\n직접 넣어 주세요", sub: "빈 칸을 눌러 수업을 넣을 수 있어요" },
  saved: { title: "등록한 시간표를\n고칠 수 있어요", sub: "칸을 눌러 시간을 고칠 수 있어요" },
};

const NOTES = [
  "공강 시간은 약속을 잡을 때 겹치는 시간을 찾는 데만 써요",
  "수업 이름과 강의실은 상대에게 보이지 않아요",
  "학기마다 개강 일주일 전에 시간표 변경 알림을 드려요",
];

function recognizeErrorMessage(e: unknown) {
  const code = e instanceof ApiError ? e.code : null;
  if (code === "NOT_TIMETABLE") return "시간표를 읽지 못했어요\n시간표 전체가 보이게 다시 캡처해 주세요";
  if (code === "AI_TIMEOUT") return "시간표를 읽는 데 시간이 오래 걸리고 있어요\n다시 올리거나 직접 입력해 주세요";
  if (code === "UPLOAD_FAILED" || code === "NO_UPLOAD_CONFIG") return "이미지를 올리지 못했어요\n다시 올려 주세요";
  if (isConnectionError(e)) return "서버에 연결하지 못했어요\n잠시 후 다시 올려 주세요";
  // 인식 API가 아직 없을 때(NOT_FOUND) 등
  return "지금은 시간표를 읽을 수 없어요\n직접 입력해 주세요";
}

export function TimetableScreen() {
  const c = useColors();
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState<Phase>({ name: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [saved, setSaved] = useState<ClassItem[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [dirty, setDirty] = useState(false);
  const [upload, setUpload] = useState<Upload>({ status: "idle" });
  const [sheet, setSheet] = useState<ClassSheetTarget | null>(null);
  const [leaving, setLeaving] = useState<null | "screen" | "upload">(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    timetableApi
      .getMine()
      .then((res) => {
        if (!alive) return;
        const list = sortClasses(res.classes);
        setSaved(list);
        setClasses(list);
        setPhase(list.length > 0 ? { name: "edit", source: "saved" } : { name: "upload" });
      })
      .catch(() => alive && setPhase({ name: "loadFailed" }));
    return () => {
      alive = false;
    };
  }, [attempt]);

  const exit = useCallback(() => (router.canGoBack() ? router.back() : router.replace("/")), [router]);

  const showUpload = () => {
    setClasses(saved);
    setDirty(false);
    setUpload({ status: "idle" });
    setPhase({ name: "upload" });
  };

  // 뒤로: 인식·직접 입력 중이면 캡처 화면으로, 아니면 화면 나가기. 고친 내용이 있으면 먼저 확인
  const goBack = () => {
    if (sheet) return setSheet(null);
    const backToUpload = phase.name === "edit" && phase.source !== "saved";
    if (dirty) return setLeaving(backToUpload ? "upload" : "screen");
    if (backToUpload) return showUpload();
    exit();
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      goBack();
      return true;
    });
    return () => sub.remove();
  });

  const startEdit = (source: Source, list: ClassItem[]) => {
    setClasses(sortClasses(list));
    setDirty(source === "recognized");
    setPhase({ name: "edit", source });
  };

  // ---- 캡처 올리기 → 인식 ----
  const pickAndRecognize = async () => {
    if (upload.status === "reading") return;
    if (phase.name !== "upload") showUpload();
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.9 });
    if (res.canceled) return;
    const a = res.assets[0];
    setUpload({ status: "reading" });
    try {
      const [url] = await uploadImages([{ uri: a.uri, mimeType: a.mimeType, fileName: a.fileName }]);
      const result = await timetableApi.recognize(url);
      const list: ClassItem[] = result.classes.map(({ name, day, start, end }) => ({ name, day, start, end }));
      if (list.length === 0) throw new ApiError("NOT_TIMETABLE", "수업을 찾지 못했어요.", 400);
      setUpload({ status: "idle" });
      startEdit("recognized", list);
    } catch (e) {
      setUpload({ status: "failed", imageUri: a.uri, message: recognizeErrorMessage(e) });
    }
  };

  // ---- 수업 추가·고치기·삭제 ----
  const openAdd = (day: TimetableDay = "MON", hour = 19) => {
    const start = Math.min(hour, 21) * 60;
    setSheet({ mode: "add", item: { name: "", day, start: fromMinutes(start), end: fromMinutes(start + 60) } });
  };

  const applySheet = (item: ClassItem) => {
    if (!sheet) return;
    setClasses((list) =>
      sortClasses(sheet.mode === "edit" ? list.map((x, i) => (i === sheet.index ? item : x)) : [...list, item]),
    );
    setDirty(true);
    setSheet(null);
  };

  const deleteFromSheet = () => {
    if (sheet?.mode !== "edit") return;
    setClasses((list) => list.filter((_, i) => i !== sheet.index));
    setDirty(true);
    setSheet(null);
  };

  // ---- 저장 ----
  const save = async () => {
    if (saving || classes.length === 0) return;
    setSaving(true);
    try {
      await timetableApi.saveClasses(classes);
      toast.show("공강 시간을 저장했어요");
      setDirty(false);
      exit();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : null;
      toast.show(code === "INVALID_INPUT" ? (e as ApiError).message : "저장하지 못했어요. 다시 시도해 주세요");
    } finally {
      setSaving(false);
    }
  };

  // ---- 화면 ----
  let body: React.ReactNode;
  let cta: React.ReactNode = null;

  if (phase.name === "loading") {
    body = (
      <View style={styles.center}>
        <Spinner />
      </View>
    );
  } else if (phase.name === "loadFailed") {
    body = (
      <View style={[styles.center, styles.gap12]}>
        <Text style={[typography.body214Regular, { color: c.text.secondary }]}>시간표를 불러오지 못했어요</Text>
        <Button
          size="S"
          variant="secondary"
          label="다시 시도"
          onPress={() => {
            setPhase({ name: "loading" });
            setAttempt((n) => n + 1);
          }}
        />
      </View>
    );
  } else if (phase.name === "upload") {
    const failed = upload.status === "failed";
    body = (
      <ScrollView contentContainerStyle={styles.content}>
        <Text role="heading" style={[typography.headline22Bold, { color: c.text.primary }]}>
          시간표 캡처를 올려 주세요
        </Text>
        <Text style={[typography.body214Regular, { color: c.text.secondary }]}>
          {"에브리타임 시간표를 캡처해 올리면\n수업 시간을 읽고 공강을 찾아 줘요"}
        </Text>
        <View style={styles.uploadGroup}>
          <Pressable
            role="button"
            accessibilityLabel={upload.status === "reading" ? "시간표 읽는 중" : "시간표 이미지 올리기"}
            disabled={upload.status === "reading"}
            onPress={pickAndRecognize}
            style={({ pressed }) => [
              styles.uploadBox,
              upload.status === "idle"
                ? { borderColor: c.border.default, borderStyle: "dashed", borderWidth: 1 }
                : null,
              { backgroundColor: pressed ? c.action.disabled : c.bg.subtle },
            ]}
          >
            {upload.status === "reading" ? (
              <>
                <Spinner />
                <Text style={[typography.body214Medium, { color: c.text.secondary }]}>시간표 읽는 중이에요</Text>
              </>
            ) : failed ? (
              <Image source={{ uri: upload.imageUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
            ) : (
              <>
                <CameraIcon width={24} height={24} color={c.icon.secondary} />
                <Text style={[typography.body214Medium, { color: c.text.secondary }]}>이미지 올리기</Text>
              </>
            )}
          </Pressable>
          {upload.status === "reading" ? (
            <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>
              {"시간표를 읽는 데 1분 정도 걸릴 수 있어요\n화면을 닫지 말고 잠시만 기다려 주세요"}
            </Text>
          ) : null}
          {failed ? (
            <Text role="alert" style={[typography.body214Medium, { color: c.text.danger }]}>
              {upload.message}
            </Text>
          ) : null}
        </View>

        <View style={styles.or}>
          <View style={[styles.orLine, { backgroundColor: c.border.divider }]} />
          <Text style={[typography.body312Medium, { color: c.text.tertiary }]}>또는</Text>
          <View style={[styles.orLine, { backgroundColor: c.border.divider }]} />
        </View>

        <Pressable
          role="button"
          accessibilityLabel="직접 입력할게요"
          disabled={upload.status === "reading"}
          onPress={() => startEdit("manual", saved)}
          style={({ pressed }) => [
            styles.manual,
            { backgroundColor: pressed ? c.action.secondaryPressed : c.bg.brandSubtle },
          ]}
        >
          <View style={[styles.manualIcon, { backgroundColor: c.bg.default }]}>
            <EditIcon width={24} height={24} color={c.text.onSecondary} />
          </View>
          <View style={styles.grow}>
            <Text style={[typography.title16Bold, { color: c.text.onSecondary }]}>직접 입력할게요</Text>
            <Text style={[typography.body312Regular, { color: c.text.secondary }]}>
              {"캡처 없이 요일과 시간을 눌러\n공강을 골라요"}
            </Text>
          </View>
          <RightIcon width={20} height={20} color={c.text.onSecondary} />
        </Pressable>

        {upload.status === "idle" ? (
          <View>
            {NOTES.map((n) => (
              <Text key={n} style={[typography.body312Regular, { color: c.text.secondary }]}>
                {`· ${n}`}
              </Text>
            ))}
          </View>
        ) : null}
      </ScrollView>
    );
    cta = failed ? (
      <BottomCta primary={{ label: "다시 올리기", onPress: pickAndRecognize }} />
    ) : (
      <BottomCta primary={{ label: "다음", disabled: true }} />
    );
  } else {
    const head = HEAD[phase.source];
    body = (
      <ScrollView contentContainerStyle={styles.content}>
        <Text role="heading" style={[typography.headline22Bold, { color: c.text.primary }]}>
          {head.title}
        </Text>
        <View style={styles.subRow}>
          <Text style={[typography.body214Regular, styles.grow, { color: c.text.secondary }]}>{head.sub}</Text>
          <Pressable role="button" accessibilityLabel="일정 추가" hitSlop={8} onPress={() => openAdd()} style={styles.add}>
            <PlusIcon width={16} height={16} color={c.text.onSecondary} />
            <Text style={[typography.body214Medium, { color: c.text.onSecondary }]}>일정 추가</Text>
          </Pressable>
        </View>
        <TimetableGrid
          classes={classes}
          onPressClass={(index) => setSheet({ mode: "edit", index, item: classes[index] })}
          onPressEmpty={openAdd}
        />
      </ScrollView>
    );
    const canSave = classes.length > 0 && (phase.source !== "saved" || dirty) && !saving;
    const saveAction = { label: saving ? "저장 중…" : "저장", onPress: save, disabled: !canSave };
    cta =
      phase.source === "manual" ? (
        <BottomCta primary={saveAction} />
      ) : (
        <BottomCta
          secondary={{ label: phase.source === "saved" ? "새로 올리기" : "다시 올리기", onPress: pickAndRecognize }}
          primary={saveAction}
        />
      );
  }

  return (
    <View style={[styles.screen, { backgroundColor: c.bg.default, paddingTop: insets.top }]}>
      <AppBar title="공강 시간 등록" onLeadingPress={goBack} />
      {body}
      {cta}
      <ClassSheet
        target={sheet}
        classes={classes}
        onClose={() => setSheet(null)}
        onSave={applySheet}
        onDelete={deleteFromSheet}
      />
      <Dialog
        visible={!!leaving}
        title="저장하지 않고 나갈까요?"
        body="고친 시간표는 저장되지 않아요"
        cancelLabel="계속 고치기"
        confirmLabel="나가기"
        onCancel={() => setLeaving(null)}
        onConfirm={() => {
          const to = leaving;
          setLeaving(null);
          if (to === "upload") showUpload();
          else {
            setDirty(false);
            exit();
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingBottom: space.s48 },
  gap12: { gap: space.s12 },
  content: { paddingHorizontal: space.s24, paddingTop: space.s8, paddingBottom: space.s24, gap: space.s16 },
  uploadGroup: { gap: space.s8 },
  uploadBox: {
    height: 180,
    borderRadius: radius.r6,
    alignItems: "center",
    justifyContent: "center",
    gap: space.s8,
    overflow: "hidden",
  },
  or: { flexDirection: "row", alignItems: "center", gap: space.s12 },
  orLine: { flex: 1, height: 1 },
  manual: { flexDirection: "row", alignItems: "center", gap: space.s12, padding: space.s16, borderRadius: radius.r16 },
  manualIcon: { padding: space.s8, borderRadius: radius.r12 },
  grow: { flex: 1, minWidth: 0, gap: space.s2 },
  subRow: { flexDirection: "row", alignItems: "center", gap: space.s12 },
  add: { flexDirection: "row", alignItems: "center", gap: space.s2 },
});
