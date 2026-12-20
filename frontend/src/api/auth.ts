// 가입·인증 API (노션 API 명세서 2장)
// 목업 스위치(src/api/mockFlags.ts)가 auth 이면 서버 대신 src/api/mock/auth.ts 사용 (서버가 꺼져 있을 때 화면 개발용)

import { api } from "./client";
import { mockAuthApi } from "./mock/auth";
import { isMock } from "./mockFlags";

export type Campus = "SUJEONG" | "UNJEONG";

export type VerifyStatus =
  | "NORMAL"
  | "REVERIFY_REQUIRED"
  | "UNVERIFIED"
  | "GRADUATED"
  | "WITHDRAWN"
  | "SUSPENDED";

// GET /users/me 중 인증 흐름에서 쓰는 필드
export type Me = {
  id: number;
  studentId: string;
  nickname: string;
  departments: string[];
  campus: Campus;
  profileImageUrl?: string | null;
  verifyStatus: VerifyStatus;
  isReverifyPeriod?: boolean;
  suspension?: { reason: string; until: string } | null;
};

export type Tokens = { accessToken: string; refreshToken: string };

export type Department = { code: string; name: string; college: string };

export type SignupRequest = {
  verifiedToken: string;
  password: string;
  nickname: string;
  // 최대 3개, 첫 번째가 학과 배지. 학과 code 를 보냄
  departments: string[];
  campus: Campus;
  agreedTerms: true;
};

export type LoginResponse = Tokens & { user: Me; verifyStatus: VerifyStatus };

export type AuthApi = {
  refresh(refreshToken: string): Promise<{ accessToken: string; refreshToken?: string }>;
  getMe(): Promise<Me>;
  sendSignupCode(studentId: string): Promise<void>;
  verifySignupCode(studentId: string, code: string): Promise<{ verifiedToken: string }>;
  getDepartments(): Promise<{ items: Department[] }>;
  getNicknameSuggestion(): Promise<{ nickname: string }>;
  checkNickname(nickname: string): Promise<{ available: boolean }>;
  signup(body: SignupRequest): Promise<Tokens & { user: Me }>;
  // 새 기기면 403 NEW_DEVICE_VERIFICATION_REQUIRED + 학교 메일로 코드 발송 (⭐ LG-01, BE #53. 서버 설정으로 꺼져 있을 수 있음)
  login(studentId: string, password: string, deviceId: string): Promise<LoginResponse>;
  // 새 기기 인증 → 로그인과 같은 응답. 이전 기기는 로그아웃됨
  verifyDeviceLogin(studentId: string, code: string, deviceId: string): Promise<LoginResponse>;
  logout(refreshToken: string): Promise<void>;
  sendResetCode(studentId: string): Promise<void>;
  verifyResetCode(studentId: string, code: string): Promise<{ resetToken: string }>;
  resetPassword(resetToken: string, newPassword: string): Promise<void>;
};

const PUBLIC = { auth: false } as const;

const realAuthApi: AuthApi = {
  refresh: (refreshToken) => api.post("/auth/refresh", { refreshToken }, PUBLIC),
  getMe: () => api.get("/users/me"),
  sendSignupCode: (studentId) => api.post("/auth/email-code", { studentId }, PUBLIC),
  verifySignupCode: (studentId, code) =>
    api.post("/auth/email-code/verify", { studentId, code }, PUBLIC),
  getDepartments: () => api.get("/meta/departments", undefined, PUBLIC),
  getNicknameSuggestion: () => api.get("/users/nickname-suggestion", undefined, PUBLIC),
  checkNickname: (nickname) => api.get("/users/nickname-check", { nickname }, PUBLIC),
  signup: (body) => api.post("/auth/signup", body, PUBLIC),
  login: (studentId, password, deviceId) =>
    api.post("/auth/login", { studentId, password, deviceId }, PUBLIC),
  verifyDeviceLogin: (studentId, code, deviceId) =>
    api.post("/auth/login/device-verify", { studentId, code, deviceId }, PUBLIC),
  logout: (refreshToken) => api.post("/auth/logout", { refreshToken }),
  sendResetCode: (studentId) => api.post("/auth/password-reset/email-code", { studentId }, PUBLIC),
  verifyResetCode: (studentId, code) =>
    api.post("/auth/password-reset/verify", { studentId, code }, PUBLIC),
  resetPassword: (resetToken, newPassword) =>
    api.post("/auth/password-reset", { resetToken, newPassword }, PUBLIC),
};

export const authApi: AuthApi = isMock("auth") ? mockAuthApi : realAuthApi;

export const SCHOOL_EMAIL_DOMAIN = "@sungshin.ac.kr";
