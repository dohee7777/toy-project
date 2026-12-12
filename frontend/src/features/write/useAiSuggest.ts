import { useEffect, useRef, useState } from "react";

import { postsApi, type AiSuggestion } from "@/api/posts";

// 🤖 추천 카테고리·태그 + 금지 품목 검사 (POST /posts/ai-suggest, CONTRACT.md 5장)
// 제목(과 설명)을 입력하고 3초 동안 더 입력이 없으면 자동 호출. 따로 로딩 표시는 없음
// 제목이 비어 있으면 호출하지 않고 추천을 비움
// 서버에 아직 API가 없거나(404) 실패하면 조용히 넘어감 (추천 없이 직접 입력, 금지 품목은 등록 때 서버가 다시 검사)
const DELAY = 3000;

export function useAiSuggest(title: string, description: string, enabled = true) {
  const [result, setResult] = useState<AiSuggestion | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    const t = title.trim();
    const id = ++seq.current;
    if (!enabled || !t) return;
    const timer = setTimeout(() => {
      postsApi
        .aiSuggest({ title: t, description })
        .then((res) => {
          if (id === seq.current) setResult(res);
        })
        .catch(() => {});
    }, DELAY);
    return () => clearTimeout(timer);
  }, [title, description, enabled]);

  // 제목을 지우면 추천 자리를 비움
  const active = enabled && title.trim() ? result : null;
  const prohibited = active?.prohibited?.isProhibited ? active.prohibited : null;
  return { suggestion: active, prohibited, checkId: active?.checkId ?? null };
}

// 금지 품목 안내 문구 (Figma: "렌즈·의약품은 교내 거래 금지 품목이에요")
export function prohibitedMessage(p: { item: string | null; reason: string | null } | null) {
  if (!p) return null;
  if (p.reason) return p.reason;
  if (p.item) return `${p.item}은 교내 거래 금지 품목이에요`;
  return "교내 거래 금지 품목이에요";
}
