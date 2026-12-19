import { router } from "expo-router";

import CheckIcon from "@/assets/icons/check.svg";
import { useAuth } from "@/auth/AuthProvider";

import { AccountNoticeLayout } from "./AccountNoticeLayout";

// AU-03 졸업 계정 (Figma 1:1399). 졸업 처리한 계정은 앱을 열면 이 화면
// 내 거래 내역(MY-03)만 볼 수 있고, 재인증 알림은 오지 않음
export function GraduatedScreen() {
  const { signOut } = useAuth();

  return (
    <AccountNoticeLayout
      icon={CheckIcon}
      title="졸업을 축하해요"
      description={'이제 재인증 없이 내 거래 내역만 볼 수 있어요\n다른 사람에게는 "졸업수정"으로 보여요'}
      topOffset={200}
      secondary={{ label: "로그아웃", onPress: signOut }}
      primary={{ label: "내 거래 내역 보기", onPress: () => router.push("/my/transactions") }}
    />
  );
}
