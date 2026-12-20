// 가입·인증 목업 (EXPO_PUBLIC_USE_MOCK=true 일 때만 사용)
// 서버 명세의 응답·오류 코드를 흉내 냄. 데이터는 앱이 켜져 있는 동안만 메모리에 유지
// - 인증 코드: 123456
// - 가입된 학번 예시: 20250001 / 비밀번호 test1234 (목업 전용 값, 실제 서버 계정 아님)
// - 가입 대상 아님: 앞 네 자리(입학 연도)가 2015~올해가 아니면 NOT_ELIGIBLE
// - 이미 쓰는 닉네임 예시: 수정이
// - 계정 상태 확인용 학번 (비밀번호 모두 test1234, mock/account.ts 참고)
//   20220001 재인증 기간 / 20220002 이용 제한(미인증) / 20220003 이용 정지 / 20200001 재인증 기간 + 학교 메일 정지(코드 발송 실패)
//   20220004 새 기기 로그인 인증(⭐ LG-01): 처음 로그인하면 NEW_DEVICE_VERIFICATION_REQUIRED → 코드 123456

import type { AuthApi, Campus, Department, Me, VerifyStatus } from "../auth";
import { ApiError } from "../client";

const MOCK_CODE = "123456";
const CODE_TTL_MS = 5 * 60 * 1000;

type Account = {
  password: string;
  nickname: string;
  departments: string[];
  campus: Campus;
  verifyStatus?: VerifyStatus;
  isReverifyPeriod?: boolean;
  suspension?: { reason: string; until: string } | null;
  // 학교 메일이 정지돼 재인증 코드를 보낼 수 없는 계정 (졸업생)
  mailBlocked?: boolean;
  // 새 기기 인증을 받아야 하는 계정 (인증한 기기 id)
  knownDevice?: string | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const accounts = new Map<string, Account>([
  ["20250001", { password: "test1234", nickname: "수정123", departments: ["CSE"], campus: "SUJEONG" }],
  [
    "20220001",
    { password: "test1234", nickname: "재인증수정", departments: ["BIZ"], campus: "SUJEONG", verifyStatus: "REVERIFY_REQUIRED", isReverifyPeriod: true },
  ],
  ["20220002", { password: "test1234", nickname: "제한수정", departments: ["PSY"], campus: "UNJEONG", verifyStatus: "UNVERIFIED" }],
  [
    "20220003",
    {
      password: "test1234",
      nickname: "정지수정",
      departments: ["ECO"],
      campus: "SUJEONG",
      verifyStatus: "SUSPENDED",
      suspension: { reason: "거래 금지 품목 판매", until: new Date(Date.now() + 7 * DAY_MS).toISOString() },
    },
  ],
  [
    "20200001",
    {
      password: "test1234",
      nickname: "졸업예정수정",
      departments: ["KOR"],
      campus: "SUJEONG",
      verifyStatus: "REVERIFY_REQUIRED",
      isReverifyPeriod: true,
      mailBlocked: true,
    },
  ],
]);
accounts.set("20220004", {
  password: "test1234",
  nickname: "새기기수정",
  departments: ["CSE"],
  campus: "SUJEONG",
  knownDevice: "other-device",
});
const takenNicknames = new Set(["수정이"]);
const codeSentAt = new Map<string, number>();

// 학과 목록 예시 (실제 목록은 서버 GET /meta/departments)
const departments: Department[] = [
  ["KOR", "국어국문학과", "인문융합예술대학"],
  ["ENG", "영어영문학과", "인문융합예술대학"],
  ["GER", "독일어문·문화학과", "인문융합예술대학"],
  ["FRE", "프랑스어문·문화학과", "인문융합예술대학"],
  ["JPN", "일본어문·문화학과", "인문융합예술대학"],
  ["CHN", "중국어문·문화학과", "인문융합예술대학"],
  ["HIS", "사학과", "인문융합예술대학"],
  ["ART", "문화예술경영학과", "인문융합예술대학"],
  ["POL", "정치외교학과", "사회과학대학"],
  ["PSY", "심리학과", "사회과학대학"],
  ["ECO", "경제학과", "사회과학대학"],
  ["BIZ", "경영학과", "사회과학대학"],
  ["LAW", "법학부", "법과대학"],
  ["MATH", "수리통계데이터사이언스학부", "자연과학대학"],
  ["CHEM", "화학·에너지융합학부", "자연과학대학"],
  ["CSE", "컴퓨터공학과", "지식서비스공과대학"],
  ["AI", "AI융합학부", "지식서비스공과대학"],
  ["NUR", "간호학과", "간호대학"],
].map(([code, name, college]) => ({ code, name, college }));

const deptName = (code: string) => departments.find((d) => d.code === code)?.name ?? code;

function wait(ms = 400) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function fail(code: string, message: string, status = 400): never {
  throw new ApiError(code, message, status);
}

function checkStudentId(studentId: string) {
  if (!/^\d{8}$/.test(studentId)) fail("INVALID_STUDENT_ID", "학번 8자리를 입력해 주세요");
  const year = Number(studentId.slice(0, 4));
  if (year < 2015 || year > new Date().getFullYear()) {
    fail("NOT_ELIGIBLE", "학부 재학생 학번만 가입할 수 있어요");
  }
}

function checkCode(studentId: string, code: string) {
  const sentAt = codeSentAt.get(studentId);
  if (!sentAt || Date.now() - sentAt > CODE_TTL_MS) fail("CODE_EXPIRED", "인증 시간이 지났어요");
  if (code !== MOCK_CODE) fail("CODE_MISMATCH", "인증 코드가 맞지 않아요");
  codeSentAt.delete(studentId);
}

function toMe(studentId: string): Me {
  const account = accounts.get(studentId);
  if (!account) fail("UNAUTHORIZED", "다시 로그인해 주세요", 401);
  return {
    id: Number(studentId.slice(-4)),
    studentId,
    nickname: account.nickname,
    departments: account.departments.map(deptName),
    campus: account.campus,
    verifyStatus: account.verifyStatus ?? "NORMAL",
    isReverifyPeriod: account.isReverifyPeriod ?? false,
    suspension: account.suspension ?? null,
  };
}

// 토큰에 학번을 넣어 두고 꺼내 씀 (목업이라 서명 없음)
const issueTokens = (studentId: string) => ({
  accessToken: `mock-access:${studentId}`,
  refreshToken: `mock-refresh:${studentId}`,
});
let currentStudentId: string | null = null;

export const mockAuthApi: AuthApi = {
  async refresh(refreshToken) {
    await wait();
    const studentId = refreshToken.startsWith("mock-refresh:") ? refreshToken.split(":")[1] : "";
    // 웹에서 새로 고침하면 메모리가 비므로 예시 계정 외에는 다시 로그인 필요
    if (!accounts.has(studentId)) fail("UNAUTHORIZED", "다시 로그인해 주세요", 401);
    currentStudentId = studentId;
    return issueTokens(studentId);
  },

  async getMe() {
    await wait(200);
    if (!currentStudentId) fail("UNAUTHORIZED", "다시 로그인해 주세요", 401);
    return toMe(currentStudentId);
  },

  async sendSignupCode(studentId) {
    await wait();
    checkStudentId(studentId);
    if (accounts.has(studentId)) fail("ALREADY_REGISTERED", "이미 가입한 학번이에요", 409);
    codeSentAt.set(studentId, Date.now());
  },

  async verifySignupCode(studentId, code) {
    await wait();
    checkCode(studentId, code);
    return { verifiedToken: `mock-verified:${studentId}` };
  },

  async getDepartments() {
    await wait(200);
    return { items: departments };
  },

  async getNicknameSuggestion() {
    await wait(200);
    let nickname = "";
    do nickname = `수정${Math.floor(100 + Math.random() * 900)}`;
    while (takenNicknames.has(nickname));
    return { nickname };
  },

  async checkNickname(nickname) {
    await wait(300);
    const used = takenNicknames.has(nickname) || [...accounts.values()].some((a) => a.nickname === nickname);
    return { available: !used };
  },

  async signup(body) {
    await wait();
    const studentId = body.verifiedToken.split(":")[1] ?? "";
    if (!studentId) fail("UNAUTHORIZED", "인증 시간이 지났어요", 401);
    if (takenNicknames.has(body.nickname)) fail("ALREADY_EXISTS", "이미 쓰고 있는 닉네임이에요", 409);
    accounts.set(studentId, {
      password: body.password,
      nickname: body.nickname,
      departments: body.departments,
      campus: body.campus,
    });
    takenNicknames.add(body.nickname);
    currentStudentId = studentId;
    return { ...issueTokens(studentId), user: toMe(studentId) };
  },

  async login(studentId, password, deviceId) {
    await wait();
    const account = accounts.get(studentId);
    if (!account || account.password !== password) {
      fail("LOGIN_FAILED", "학번 또는 비밀번호가 맞지 않아요", 401);
    }
    if (account.knownDevice !== undefined && account.knownDevice !== deviceId) {
      codeSentAt.set(studentId, Date.now());
      fail("NEW_DEVICE_VERIFICATION_REQUIRED", "새 기기에서 로그인했어요. 학교 메일로 보낸 코드를 입력해 주세요", 403);
    }
    currentStudentId = studentId;
    const user = toMe(studentId);
    return { ...issueTokens(studentId), user, verifyStatus: user.verifyStatus };
  },

  async verifyDeviceLogin(studentId, code, deviceId) {
    await wait();
    checkCode(studentId, code);
    const account = accounts.get(studentId);
    if (account) account.knownDevice = deviceId;
    currentStudentId = studentId;
    const user = toMe(studentId);
    return { ...issueTokens(studentId), user, verifyStatus: user.verifyStatus };
  },

  async logout(_refreshToken) {
    await wait(200);
    currentStudentId = null;
  },

  async sendResetCode(studentId) {
    await wait();
    if (!/^\d{8}$/.test(studentId)) fail("INVALID_STUDENT_ID", "학번 8자리를 입력해 주세요");
    if (!accounts.has(studentId)) fail("NOT_FOUND", "가입하지 않은 학번이에요", 404);
    codeSentAt.set(studentId, Date.now());
  },

  async verifyResetCode(studentId, code) {
    await wait();
    checkCode(studentId, code);
    return { resetToken: `mock-reset:${studentId}` };
  },

  async resetPassword(resetToken, newPassword) {
    await wait();
    const account = accounts.get(resetToken.split(":")[1] ?? "");
    if (!account) fail("UNAUTHORIZED", "인증 시간이 지났어요", 401);
    account.password = newPassword;
  },
};

// ---- 마이 (mock/my.ts 에서 사용) ----

export const mockCurrentStudentId = () => currentStudentId;
export const mockAccount = (studentId: string) => accounts.get(studentId) ?? null;
export const mockDepartmentName = deptName;

export function mockUpdateAccount(
  studentId: string,
  patch: Partial<Pick<Account, "nickname" | "departments" | "campus" | "verifyStatus" | "isReverifyPeriod">>,
) {
  const account = accounts.get(studentId);
  if (!account) return;
  if (patch.nickname && patch.nickname !== account.nickname) {
    takenNicknames.delete(account.nickname);
    takenNicknames.add(patch.nickname);
  }
  Object.assign(account, patch);
}

export const mockIsNicknameTaken = (nickname: string) => takenNicknames.has(nickname);

export function mockDeleteAccount(studentId: string) {
  accounts.delete(studentId);
  currentStudentId = null;
}
