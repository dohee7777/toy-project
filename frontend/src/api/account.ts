// 계정 상태 API (노션 API 명세서 2장 AU-01·AU-02·AU-03)
// 목업 스위치(src/api/mockFlags.ts)가 account 이면 서버 대신 src/api/mock/account.ts 사용
// 재인증·졸업 처리 API는 서버에 열림 (BE #47에서 재인증 상태 전환 추가)
// 이용 정지 정보(AU-02)는 GET /users/me 의 suspension 을 씀

import type { VerifyStatus } from "./auth";
import { isMock } from "./mockFlags";
import { api } from "./client";
import { mockAccountApi } from "./mock/account";

// GET /auth/reverify/status. dueDate 는 재인증 마감일(대상 월 말일), 대상이 아니면 null
export type ReverifyStatus = {
  verifyStatus: VerifyStatus;
  isReverifyPeriod: boolean;
  dueDate: string | null;
};

export type AccountApi = {
  getReverifyStatus(): Promise<ReverifyStatus>;
  // 로그인한 학번의 학교 메일로 코드 발송
  sendReverifyCode(): Promise<void>;
  verifyReverifyCode(code: string): Promise<{ verifyStatus: VerifyStatus }>;
  // [졸업했어요] → verifyStatus=GRADUATED, 진행 중인 글 자동 마감
  graduate(): Promise<void>;
};

const realAccountApi: AccountApi = {
  getReverifyStatus: () => api.get("/auth/reverify/status"),
  sendReverifyCode: () => api.post("/auth/reverify/email-code"),
  verifyReverifyCode: (code) => api.post("/auth/reverify/verify", { code }),
  graduate: () => api.post("/users/me/graduate"),
};

export const accountApi: AccountApi = isMock("account") ? mockAccountApi : realAccountApi;
