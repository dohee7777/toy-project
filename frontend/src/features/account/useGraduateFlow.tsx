import { useState } from "react";

import { accountApi } from "@/api/account";
import { isConnectionError } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { Dialog, useToast } from "@/components/ui";

// AU-01 재인증 실패 창(Figma 1:1166)과 졸업 처리 확인(1:1385)
// [졸업했어요] 또는 실패 창의 [졸업 처리] → 확인 → POST /users/me/graduate
// 성공하면 내 정보를 다시 받아 오고, verifyStatus=GRADUATED 라서 앱이 AU-03 졸업 계정 화면으로 바뀜
export function useGraduateFlow() {
  const toast = useToast();
  const { reloadUser } = useAuth();
  const [open, setOpen] = useState<"mailFail" | "confirm" | null>(null);
  const [busy, setBusy] = useState(false);

  const graduate = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await accountApi.graduate();
      setOpen(null);
      await reloadUser();
    } catch (e) {
      setOpen(null);
      toast.show(
        isConnectionError(e) ? "인터넷 연결을 확인해 주세요" : "졸업 처리를 하지 못했어요. 잠시 후 다시 시도해 주세요",
      );
    } finally {
      setBusy(false);
    }
  };

  const dialogs = (
    <>
      <Dialog
        visible={open === "mailFail"}
        title="메일 인증을 할 수 없어요"
        body={"학교 메일이 정지된 계정이에요\n졸업했다면 졸업 처리를 하고 내 거래 내역을\n계속 볼 수 있어요"}
        cancelLabel="졸업 처리"
        onSecondaryPress={() => setOpen("confirm")}
        onCancel={() => setOpen(null)}
        onConfirm={() => setOpen(null)}
      />
      <Dialog
        visible={open === "confirm"}
        title="졸업 처리할까요?"
        body={'재인증 없이 내 거래 내역만 볼 수 있어요\n다른 사람에게는 "졸업수정"으로 보이고,\n진행 중인 글은 마감돼요'}
        cancelLabel="취소"
        confirmLabel="졸업 처리"
        onCancel={() => setOpen(null)}
        onConfirm={graduate}
      />
    </>
  );

  return {
    showMailFail: () => setOpen("mailFail"),
    confirmGraduate: () => setOpen("confirm"),
    dialogs,
  };
}
