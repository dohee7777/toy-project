import { useState } from "react";

import { ApiError } from "@/api/client";
import { extrasApi } from "@/api/extras";
import { Dialog, useToast } from "@/components/ui";

// 차단 확인 창 (Figma 1:2338) + POST /blocks. 글 상세·목록 더보기, 채팅방, 프로필에서 같이 씀
export function useBlockUser(onBlocked?: (userId: number) => void) {
  const toast = useToast();
  const [target, setTarget] = useState<{ id: number; nickname: string } | null>(null);

  const confirm = async () => {
    const t = target;
    setTarget(null);
    if (!t) return;
    try {
      await extrasApi.block(t.id);
      toast.show(`${t.nickname}님을 차단했어요`);
      onBlocked?.(t.id);
    } catch (e) {
      toast.show(
        e instanceof ApiError && e.code === "ALREADY_EXISTS"
          ? "이미 차단한 사용자예요"
          : "차단하지 못했어요. 잠시 후 다시 시도해 주세요",
      );
    }
  };

  const dialog = (
    <Dialog
      visible={!!target}
      title={`${target?.nickname ?? ""}님을 차단할까요?`}
      body={"차단하면 서로의 글이 보이지 않고\n채팅도 할 수 없어요"}
      tone="danger"
      cancelLabel="취소"
      confirmLabel="차단"
      onCancel={() => setTarget(null)}
      onConfirm={confirm}
    />
  );

  return { ask: (user: { id: number; nickname: string }) => setTarget(user), dialog };
}
