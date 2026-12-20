import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import { ApiError } from "@/api/client";
import { extrasApi, type CodeLabel, type ReportTargetType } from "@/api/extras";
import { uploadImages, type LocalImage } from "@/api/upload";
import { Textarea, useToast } from "@/components/ui";
import { FieldLabel } from "@/features/auth/components/FieldHelper";
import { PhotoRow } from "@/features/write/components/PhotoRow";
import { space } from "@/theme/theme";

import { OptionRow, StepLayout } from "./components";

// RP-01 신고하기 (Figma 1:5718 · 1:5746). 글 더보기·상대 프로필 더보기·채팅방 더보기에서 들어옴
// 1/2 사유(중복) → 2/2 자세히(선택, 1000자) + 캡처(선택, 최대 5장) → [신고하기] → RP-02 접수 화면
// 나 신고 400, 같은 대상 처리 중 재신고 409 ALREADY_EXISTS
const DESCRIPTION_MAX = 1000;
const MAX_IMAGES = 5;
const FALLBACK_REASONS: CodeLabel[] = [
  { code: "SCAM", label: "사기가 의심돼요" },
  { code: "NO_SHOW", label: "약속을 지키지 않았어요" },
  { code: "PROHIBITED", label: "금지 품목을 팔아요" },
  { code: "ACCOUNT_TRADE", label: "계정을 넘겨받은 것 같아요" },
  { code: "ETC", label: "기타" },
];

type Props = { targetType: ReportTargetType; targetId: number };

export function ReportScreen({ targetType, targetId }: Props) {
  const toast = useToast();
  const [step, setStep] = useState(1);
  const [reasons, setReasons] = useState<CodeLabel[]>(FALLBACK_REASONS);
  const [picked, setPicked] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  const [images, setImages] = useState<LocalImage[]>([]);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    extrasApi
      .getReportReasons()
      .then((r) => r.length && setReasons(r))
      .catch(() => {});
  }, []);

  const back = () => {
    if (step > 1) setStep(1);
    else if (router.canGoBack()) router.back();
  };

  const pick = async () => {
    const left = MAX_IMAGES - images.length;
    if (left <= 0) return;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
      allowsMultipleSelection: true,
      selectionLimit: left,
      orderedSelection: true,
    });
    if (res.canceled) return;
    const more = res.assets.map((a) => ({ uri: a.uri, mimeType: a.mimeType, fileName: a.fileName }));
    setImages((prev) => [...prev, ...more].slice(0, MAX_IMAGES));
  };

  const submit = async () => {
    if (sending) return;
    setSending(true);
    try {
      const screenshotUrls = images.length > 0 ? await uploadImages(images) : undefined;
      const { reportId } = await extrasApi.report({
        targetType,
        targetId,
        reasons: picked,
        ...(description.trim() ? { description: description.trim() } : {}),
        ...(screenshotUrls ? { screenshotUrls } : {}),
      });
      router.replace({ pathname: "/reports/[id]", params: { id: String(reportId) } });
    } catch (e) {
      setSending(false);
      const code = e instanceof ApiError ? e.code : null;
      const msg =
        code === "ALREADY_EXISTS"
          ? "이미 신고해서 확인 중이에요"
          : code === "UPLOAD_FAILED" || code === "NO_UPLOAD_CONFIG"
            ? "사진을 올리지 못했어요. 다시 시도해 주세요"
            : code === "INVALID_INPUT" && e instanceof ApiError
              ? e.message
              : "신고하지 못했어요. 잠시 후 다시 시도해 주세요";
      toast.show(msg, { bottomOffset: 104 });
    }
  };

  if (step === 1) {
    return (
      <StepLayout
        title="신고하기"
        step={1}
        total={2}
        headline="어떤 문제가 있었나요?"
        description="중복 선택"
        onBack={back}
        cta={{ label: "다음", onPress: () => setStep(2), disabled: picked.length === 0 }}
      >
        <View style={styles.options}>
          {reasons.map((r) => (
            <OptionRow
              key={r.code}
              label={r.label}
              selected={picked.includes(r.code)}
              onPress={() =>
                setPicked((prev) => (prev.includes(r.code) ? prev.filter((x) => x !== r.code) : [...prev, r.code]))
              }
            />
          ))}
        </View>
      </StepLayout>
    );
  }

  return (
    <StepLayout
      title="신고하기"
      step={2}
      total={2}
      headline="자세히 알려 주세요"
      description="신고한 사람의 정보는 상대에게 알리지 않아요"
      onBack={back}
      cta={{ label: sending ? "신고하는 중" : "신고하기", onPress: submit, disabled: sending }}
    >
      <Textarea
        value={description}
        onChangeText={setDescription}
        placeholder="어떤 일이 있었는지 적어 주세요"
        maxLength={DESCRIPTION_MAX}
        height={120}
      />
      <View style={styles.field}>
        <FieldLabel text="캡처 첨부 (선택)" />
        <PhotoRow photos={images} onAdd={pick} onRemove={(i) => setImages((prev) => prev.filter((_, idx) => idx !== i))} />
      </View>
    </StepLayout>
  );
}

const styles = StyleSheet.create({
  options: { gap: space.s8 },
  field: { gap: space.s8 },
});
