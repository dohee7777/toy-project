import { router } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { ApiError } from "@/api/client";
import { extrasApi, type CodeLabel } from "@/api/extras";
import { Textarea, useToast } from "@/components/ui";
import { space, typography } from "@/theme/theme";
import { useColors } from "@/theme/useColors";

import { OptionRow, StarPicker, StepLayout } from "./components";
import { reviewStore } from "./reviewStore";

// RV-01 후기 작성 (Figma 1:5656 · 1:5677 · 1:5705). 채팅방·거래 내역의 [후기 쓰기]에서 들어옴
// 1/3 별점 → 2/3 좋았던 점(중복, 선택) → 3/3 한마디(선택, 1000자) → [후기 등록]
// 끝난 거래의 참여자만, 거래당 한 번 (진행 중 409 INVALID_STATE, 이미 씀 409 ALREADY_EXISTS)
const RATING_TEXT = ["", "별로예요", "아쉬워요", "보통이에요", "좋았어요", "최고예요"];
const COMMENT_MAX = 1000;
// 서버 목록을 못 받으면 이 값으로 (BE #43 피그마 기준 5개)
const FALLBACK_POINTS: CodeLabel[] = [
  { code: "ON_TIME", label: "시간 약속을 잘 지켜요" },
  { code: "AS_DESCRIBED", label: "설명과 물건이 같아요" },
  { code: "KIND", label: "친절해요" },
  { code: "FAST_REPLY", label: "답장이 빨라요" },
  { code: "GOOD_PRICE", label: "가격이 합리적이에요" },
];

type Props = { transactionId: number; partner?: string; postTitle?: string };

export function ReviewWriteScreen({ transactionId, partner, postTitle }: Props) {
  const c = useColors();
  const toast = useToast();
  const [step, setStep] = useState(1);
  const [rating, setRating] = useState(0);
  const [points, setPoints] = useState<CodeLabel[]>(FALLBACK_POINTS);
  const [picked, setPicked] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    extrasApi
      .getReviewPoints()
      .then((p) => p.length && setPoints(p))
      .catch(() => {});
  }, []);

  const back = () => {
    if (step > 1) setStep(step - 1);
    else if (router.canGoBack()) router.back();
  };

  const submit = async () => {
    if (sending) return;
    setSending(true);
    try {
      await extrasApi.writeReview(transactionId, {
        rating,
        goodPoints: picked,
        ...(comment.trim() ? { comment: comment.trim() } : {}),
      });
      reviewStore.markWritten(transactionId);
      toast.show("후기를 남겼어요");
      if (router.canGoBack()) router.back();
    } catch (e) {
      setSending(false);
      const code = e instanceof ApiError ? e.code : null;
      if (code === "ALREADY_EXISTS") {
        reviewStore.markWritten(transactionId);
        toast.show("이미 후기를 남긴 거래예요");
        if (router.canGoBack()) router.back();
      } else if (code === "INVALID_STATE") toast.show("거래가 끝난 뒤에 후기를 남길 수 있어요", { bottomOffset: 104 });
      else toast.show("후기를 남기지 못했어요. 잠시 후 다시 시도해 주세요", { bottomOffset: 104 });
    }
  };

  const who = partner ? `${partner}님과` : "상대와";
  const what = postTitle ? ` ${postTitle}${hasBatchim(postTitle) ? "을" : "를"}` : "";

  if (step === 1) {
    return (
      <StepLayout
        title="후기 작성"
        step={1}
        total={3}
        headline="거래는 어땠나요?"
        description={`${who}${what} 거래했어요`}
        onBack={back}
        cta={{ label: "다음", onPress: () => setStep(2), disabled: rating === 0 }}
      >
        <View style={styles.rating}>
          <StarPicker value={rating} onChange={setRating} />
          <Text style={[typography.title18Bold, { color: rating ? c.text.onSecondary : c.text.tertiary }]}>
            {rating ? `${RATING_TEXT[rating]} · ${rating}점` : " "}
          </Text>
          <Text style={[typography.body312Regular, { color: c.text.tertiary }]}>별을 눌러 점수를 골라요</Text>
        </View>
      </StepLayout>
    );
  }

  if (step === 2) {
    return (
      <StepLayout
        title="후기 작성"
        step={2}
        total={3}
        headline="어떤 점이 좋았나요?"
        description="중복 선택"
        onBack={back}
        cta={{ label: "다음", onPress: () => setStep(3) }}
      >
        <View style={styles.options}>
          {points.map((p) => (
            <OptionRow
              key={p.code}
              label={p.label}
              selected={picked.includes(p.code)}
              onPress={() =>
                setPicked((prev) => (prev.includes(p.code) ? prev.filter((x) => x !== p.code) : [...prev, p.code]))
              }
            />
          ))}
        </View>
      </StepLayout>
    );
  }

  return (
    <StepLayout
      title="후기 작성"
      step={3}
      total={3}
      headline="한마디 남겨 주세요"
      description="선택 사항이에요. 상대 프로필에 보여요"
      onBack={back}
      cta={{ label: sending ? "등록하는 중" : "후기 등록", onPress: submit, disabled: sending }}
    >
      <Textarea
        value={comment}
        onChangeText={setComment}
        placeholder="거래하면서 좋았던 점을 적어 주세요"
        maxLength={COMMENT_MAX}
        height={120}
      />
    </StepLayout>
  );
}

// 받침이 있으면 "을", 없으면 "를"
function hasBatchim(word: string) {
  const last = word.trim().charCodeAt(word.trim().length - 1);
  if (last < 0xac00 || last > 0xd7a3) return false;
  return (last - 0xac00) % 28 !== 0;
}

const styles = StyleSheet.create({
  rating: { alignItems: "center", gap: space.s12, paddingTop: space.s32 },
  options: { gap: space.s8 },
});
