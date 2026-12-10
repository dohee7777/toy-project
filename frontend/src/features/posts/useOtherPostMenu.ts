import { useState } from "react";
import { Share } from "react-native";

import { useToast } from "@/components/ui";

import type { MenuItem } from "./components/MenuSheet";

// 남의 글 더보기: 공유하기 · 이 사용자 차단하기 · 신고하기 (Figma 1:2154)
// 차단·신고는 명세 ⭐ 후순위(POST /blocks, POST /reports)라 지금은 안내만 표시
export function useOtherPostMenu() {
  const toast = useToast();
  const [target, setTarget] = useState<{ id: number; title: string } | null>(null);

  const items: MenuItem[] = target
    ? [
        {
          label: "공유하기",
          onPress: () => {
            // 앱 링크(딥링크) 주소가 정해지면 url 추가
            Share.share({ message: `[수정마켓] ${target.title}` }).catch(() => {});
          },
        },
        { label: "이 사용자 차단하기", onPress: () => toast.show("차단 기능은 준비 중이에요") },
        { label: "신고하기", danger: true, onPress: () => toast.show("신고 기능은 준비 중이에요") },
      ]
    : [];

  return {
    open: (post: { id: number; title: string }) => setTarget(post),
    sheetProps: { visible: !!target, onClose: () => setTarget(null), items },
  };
}
