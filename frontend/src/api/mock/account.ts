// 계정 상태 목업 (EXPO_PUBLIC_USE_MOCK=true 일 때만 사용)
// - 확인용 학번은 mock/auth.ts 위쪽 설명 참고 (재인증 기간·이용 제한·이용 정지·메일 정지)
// - 재인증 기간 계정은 이번 달 말일이 마감일. 인증 코드는 123456
// - 학교 메일이 정지된 계정(20200001)은 코드 발송이 MAIL_UNAVAILABLE 로 실패
// - 졸업 처리하면 GRADUATED 로 바뀜 (앱이 켜져 있는 동안만 유지)

import type { AccountApi } from "../account";
import { ApiError } from "../client";
import { mockAccount, mockCurrentStudentId, mockUpdateAccount } from "./auth";

const MOCK_CODE = "123456";
const wait = (ms = 400) => new Promise((r) => setTimeout(r, ms));

function current() {
  const studentId = mockCurrentStudentId();
  const account = studentId ? mockAccount(studentId) : null;
  if (!studentId || !account) throw new ApiError("UNAUTHORIZED", "다시 로그인해 주세요", 401);
  return { studentId, account };
}

// 이번 달 말일 (YYYY-MM-DD)
function endOfThisMonth() {
  const d = new Date();
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(2, "0")}-${String(last.getDate()).padStart(2, "0")}`;
}

let codeSent = false;

export const mockAccountApi: AccountApi = {
  async getReverifyStatus() {
    await wait(200);
    const { account } = current();
    const status = account.verifyStatus ?? "NORMAL";
    const target = status === "REVERIFY_REQUIRED" || status === "UNVERIFIED" || !!account.isReverifyPeriod;
    return {
      verifyStatus: status,
      isReverifyPeriod: !!account.isReverifyPeriod,
      dueDate: target ? endOfThisMonth() : null,
    };
  },

  async sendReverifyCode() {
    await wait();
    const { account } = current();
    if (account.mailBlocked) throw new ApiError("MAIL_UNAVAILABLE", "학교 메일로 코드를 보낼 수 없어요", 400);
    codeSent = true;
  },

  async verifyReverifyCode(code) {
    await wait();
    const { studentId } = current();
    if (!codeSent) throw new ApiError("CODE_EXPIRED", "인증 시간이 지났어요", 400);
    if (code !== MOCK_CODE) throw new ApiError("CODE_MISMATCH", "인증 코드가 맞지 않아요", 400);
    codeSent = false;
    mockUpdateAccount(studentId, { verifyStatus: "NORMAL", isReverifyPeriod: false });
    return { verifyStatus: "NORMAL" };
  },

  async graduate() {
    await wait();
    const { studentId } = current();
    mockUpdateAccount(studentId, { verifyStatus: "GRADUATED", isReverifyPeriod: false });
  },
};
