import { useRouter } from "expo-router";
import { useState } from "react";
import { Share } from "react-native";

import { useBlockUser } from "@/features/extras/useBlockUser";

import { MenuSheet, type MenuItem } from "./components/MenuSheet";

type Target = { id: number; title: string; author: { id: number; nickname: string } | null };

// 남의 글 더보기: 공유하기 · 이 사용자 차단하기 · 신고하기 (Figma 1:2154)
// 차단은 확인 창 뒤 POST /blocks, 신고는 RP-01(/report?type=POST)로 이동
// 화면에는 element(시트 + 차단 확인 창)를 그림
export function useOtherPostMenu(onBlocked?: (userId: number) => void) {
  const router = useRouter();
  const blocker = useBlockUser(onBlocked);
  const [target, setTarget] = useState<Target | null>(null);

  const items: MenuItem[] = target
    ? [
        {
          label: "공유하기",
          onPress: () => {
            // 앱 링크(딥링크) 주소가 정해지면 url 추가
            Share.share({ message: `[수정마켓] ${target.title}` }).catch(() => {});
          },
        },
        ...(target.author
          ? [{ label: "이 사용자 차단하기", onPress: () => target.author && blocker.ask(target.author) }]
          : []),
        {
          label: "신고하기",
          danger: true,
          onPress: () => router.push({ pathname: "/report", params: { type: "POST", id: String(target.id) } }),
        },
      ]
    : [];

  return {
    open: (post: Target) => setTarget(post),
    element: (
      <>
        <MenuSheet visible={!!target} onClose={() => setTarget(null)} items={items} />
        {blocker.dialog}
      </>
    ),
  };
}
