import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { ApiError } from "@/api/client";
import { myApi, type InquiryType } from "@/api/my";
import { uploadImages, type LocalImage } from "@/api/upload";
import { Chip, Textarea, useToast } from "@/components/ui";
import { AuthFormLayout } from "@/features/auth/components/AuthFormLayout";
import { FieldLabel } from "@/features/auth/components/FieldHelper";
import { PhotoRow } from "@/features/write/components/PhotoRow";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

// MY-07 문의하기 (Figma 58:6535). 설정(MY-05) 기타 줄, 이용 정지 화면(AU-02) [문의하기]에서 들어옴
// 문의 유형 칩 하나 + 내용(최대 1000자) + 캡처 첨부(선택, 최대 5장) → [보내기]
// 답변은 학교 메일로 보내서 앱 안 답변 화면은 없음. 보내면 이전 화면으로 돌아가 "문의를 보냈어요"
const MAX_LENGTH = 1000;
// PhotoRow 의 MAX_PHOTOS 와 같음
const MAX_IMAGES = 5;
const BOTTOM_TOAST = 104;

const TYPES: { value: InquiryType; label: string }[] = [
  { value: "ACCOUNT_AUTH", label: "계정·인증" },
  { value: "SUSPENSION_REPORT", label: "이용 정지·신고" },
  { value: "TRADE", label: "거래" },
  { value: "APP_ERROR", label: "앱 오류" },
  { value: "ETC", label: "기타" },
];

export function InquiryScreen({ initialType = "ACCOUNT_AUTH" }: { initialType?: InquiryType }) {
  const c = useColors();
  const toast = useToast();
  const [type, setType] = useState<InquiryType>(initialType);
  const [content, setContent] = useState("");
  const [images, setImages] = useState<LocalImage[]>([]);
  const [sending, setSending] = useState(false);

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
    const picked = res.assets.map((a) => ({ uri: a.uri, mimeType: a.mimeType, fileName: a.fileName }));
    setImages((prev) => [...prev, ...picked].slice(0, MAX_IMAGES));
  };

  const send = async () => {
    if (sending) return;
    setSending(true);
    try {
      const imageUrls = images.length > 0 ? await uploadImages(images) : undefined;
      await myApi.sendInquiry({ type, content: content.trim(), imageUrls });
      toast.show("문의를 보냈어요");
      if (router.canGoBack()) router.back();
      else router.replace("/my");
    } catch (e) {
      setSending(false);
      const upload = e instanceof ApiError && (e.code === "UPLOAD_FAILED" || e.code === "NO_UPLOAD_CONFIG");
      toast.show(
        upload ? "사진을 올리지 못했어요. 다시 시도해 주세요" : "문의를 보내지 못했어요. 잠시 후 다시 시도해 주세요",
        { bottomOffset: BOTTOM_TOAST },
      );
    }
  };

  return (
    <AuthFormLayout
      appBarTitle="문의하기"
      cta={{ label: sending ? "보내는 중" : "보내기", onPress: send, disabled: !content.trim() || sending }}
    >
      <View style={styles.intro}>
        <Text role="heading" style={[typography.headline22Bold, { color: c.text.primary }]}>
          무엇을 도와드릴까요?
        </Text>
        <Text style={[typography.body214Regular, { color: c.text.secondary }]}>답변은 학교 메일로 보내 드려요</Text>
      </View>

      <View style={styles.field}>
        <FieldLabel text="문의 유형" />
        <View style={styles.chips}>
          {TYPES.map((t) => (
            <Chip key={t.value} label={t.label} selected={type === t.value} onPress={() => setType(t.value)} />
          ))}
        </View>
      </View>

      <Textarea
        value={content}
        onChangeText={setContent}
        placeholder="문의 내용을 적어 주세요"
        maxLength={MAX_LENGTH}
        height={120}
      />

      <View style={styles.field}>
        <FieldLabel text="캡처 첨부 (선택)" />
        <PhotoRow
          photos={images}
          onAdd={pick}
          onRemove={(i) => setImages((prev) => prev.filter((_, idx) => idx !== i))}
        />
      </View>
    </AuthFormLayout>
  );
}

const styles = StyleSheet.create({
  intro: { gap: space.s4, paddingTop: space.s16, paddingBottom: space.s8 },
  field: { gap: space.s8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.s8 },
});
