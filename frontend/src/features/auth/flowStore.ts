import { useSyncExternalStore } from "react";

import type { TermId } from "./terms";

// 가입·비밀번호 찾기 화면 사이에서 넘기는 값
// 토큰은 주소(URL)에 남지 않도록 라우트 파라미터 대신 메모리에 보관
type FlowState = {
  studentId: string;
  // ON-03 확인 후 받은 가입용 토큰 (ON-08 가입 요청에 사용)
  verifiedToken: string | null;
  // PW-01 코드 확인 후 받은 토큰 (PW-02 에 사용)
  resetToken: string | null;
  // ON-08 약관 동의. ON-09 [동의하기]에서도 바뀜
  agreed: Record<TermId, boolean>;
  // 새 기기 로그인 인증(LG-01): 코드 다시 받기(=다시 로그인)와 로그인 유지 값. 메모리에만 두고 끝나면 지움
  deviceLogin: { password: string; remember: boolean } | null;
};

const noAgreement: Record<TermId, boolean> = {
  service: false,
  privacy: false,
  prohibited: false,
  account: false,
};

let state: FlowState = {
  studentId: "",
  verifiedToken: null,
  resetToken: null,
  agreed: noAgreement,
  deviceLogin: null,
};
const listeners = new Set<() => void>();

function update(patch: Partial<FlowState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export const authFlow = {
  get: () => state,
  startSignup: (studentId: string) =>
    update({ studentId, verifiedToken: null, resetToken: null, agreed: noAgreement }),
  startReset: (studentId: string) => update({ studentId, verifiedToken: null, resetToken: null }),
  setVerifiedToken: (verifiedToken: string) => update({ verifiedToken }),
  setResetToken: (resetToken: string) => update({ resetToken }),
  setAgreed: (agreed: Record<TermId, boolean>) => update({ agreed }),
  startDeviceLogin: (studentId: string, password: string, remember: boolean) =>
    update({ studentId, deviceLogin: { password, remember } }),
  endDeviceLogin: () => update({ deviceLogin: null }),
  agree: (id: TermId) => update({ agreed: { ...state.agreed, [id]: true } }),
  clear: () => update({ studentId: "", verifiedToken: null, resetToken: null, agreed: noAgreement }),
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useAgreedTerms() {
  return useSyncExternalStore(subscribe, () => state.agreed, () => state.agreed);
}
