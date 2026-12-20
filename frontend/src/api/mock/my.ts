// 마이 목업 (EXPO_PUBLIC_USE_MOCK=true 일 때만 사용)
// - 내 정보·프로필 수정: mock/auth.ts 계정(20250001 = 수정123)을 함께 바꿈. 이미 쓰는 닉네임 예시: 수정이
// - 내 글 관리·찜 목록·프로필 글 목록: mock/posts.ts 의 글을 그대로 씀 (상세에서 끌올·상태 변경·찜한 값과 같음)
// - 거래 내역: 아래 예시 거래. 대여 중인 빔 프로젝터는 [반납 확인] 가능
// - 탈퇴: 첫 요청은 진행 중 거래가 있어 HAS_ACTIVE_TRANSACTIONS, confirm=true 면 탈퇴(계정 삭제)
// - 문의하기: 내용에 "오류"가 들어가면 실패 (실패 토스트 확인용)

import { ApiError } from "../client";
import type { MyApi, MyInfo, NotificationSettings, Transaction, UserProfile } from "../my";
import type { PostCard } from "../posts";
import {
  mockAccount,
  mockCurrentStudentId,
  mockDeleteAccount,
  mockDepartmentName,
  mockIsNicknameTaken,
  mockUpdateAccount,
} from "./auth";
import { MOCK_MY_ID, mockBumpInfo, mockBumpsLeft, mockLikedPosts, mockPostsOf, mockUpdateMyAuthor } from "./posts";
import { mockHasFreeTime } from "./timetable";

const wait = (ms = 400) => new Promise((r) => setTimeout(r, ms));
const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();
const iso = (daysAgo: number) => new Date(now - daysAgo * DAY).toISOString();
const date = (daysFromNow: number) => new Date(now + daysFromNow * DAY).toISOString().slice(0, 10);

// 계정 정보 중 auth 목업에 없는 값
const extra = { profileImageUrl: null as string | null, bio: "전공책 위주로 정리하고 있어요" as string | null };
let settings: NotificationSettings = { chat: true, match: true, keyword: true, trade: true };

function me() {
  const studentId = mockCurrentStudentId();
  const account = studentId ? mockAccount(studentId) : null;
  if (!studentId || !account) throw new ApiError("UNAUTHORIZED", "다시 로그인해 주세요.", 401);
  return { studentId, account };
}

function toMyInfo(): MyInfo {
  const { studentId, account } = me();
  const mine = mockPostsOf(MOCK_MY_ID);
  return {
    id: MOCK_MY_ID,
    studentId,
    profileImageUrl: extra.profileImageUrl,
    nickname: account.nickname,
    departments: account.departments,
    campus: account.campus,
    bio: extra.bio,
    completedCount: 12,
    cancelCount: 0,
    reviewCount: 8,
    freeTimeRegistered: mockHasFreeTime(),
    verifyStatus: account.verifyStatus ?? "NORMAL",
    isReverifyPeriod: account.isReverifyPeriod ?? false,
    counts: {
      myPosts: mine.length,
      sold: transactions.filter((t) => t.type === "SELL" || t.type === "GIVE").length,
      rentManage: transactions.filter((t) => t.type === "RENT" && t.myRole === "SELLER").length,
      purchases: transactions.filter((t) => t.type === "BUY").length,
      likes: mockLikedPosts().length,
    },
    suspension: account.suspension ?? null,
  };
}

const transactions: Transaction[] = [
  {
    id: 1,
    post: { id: 115, title: "빔 프로젝터 대여", thumbnailUrl: null, price: 3000 },
    partner: { id: 8, nickname: "수정121" },
    type: "RENT",
    status: "RENTING",
    myRole: "SELLER",
    createdAt: iso(2),
    completedAt: iso(2),
    dueDate: date(3),
    returnedAt: null,
    dDay: 3,
  },
  {
    id: 2,
    post: { title: "공학용 계산기 빌려요", thumbnailUrl: null, price: 1000 },
    partner: { id: 9, nickname: "운정이" },
    type: "RENT",
    status: "RETURNED",
    myRole: "BUYER",
    createdAt: iso(27),
    completedAt: iso(27),
    dueDate: date(-24),
    returnedAt: iso(24),
    dDay: null,
  },
  {
    id: 3,
    post: { title: "자료구조 교재", thumbnailUrl: null, price: 12000 },
    partner: { id: 10, nickname: "수정122" },
    type: "BUY",
    status: "COMPLETED",
    myRole: "BUYER",
    createdAt: iso(27),
    completedAt: iso(27),
    dueDate: null,
    returnedAt: null,
    dDay: null,
  },
  {
    id: 4,
    post: { title: "전기포트", thumbnailUrl: null, price: 0 },
    partner: { id: 10, nickname: "수정122" },
    type: "BUY",
    status: "COMPLETED",
    myRole: "BUYER",
    createdAt: iso(45),
    completedAt: iso(45),
    dueDate: null,
    returnedAt: null,
    dDay: null,
  },
  {
    id: 5,
    post: { id: 111, title: "C언어 입문 교재", thumbnailUrl: null, price: 8000 },
    partner: { id: 7, nickname: "수정120" },
    type: "SELL",
    status: "IN_PROGRESS",
    myRole: "SELLER",
    createdAt: iso(1),
    completedAt: null,
    dueDate: null,
    returnedAt: null,
    dDay: null,
  },
  {
    id: 6,
    post: { title: "미니 냉장고", thumbnailUrl: null, price: 40000 },
    partner: { id: 9, nickname: "운정이" },
    type: "SELL",
    status: "COMPLETED",
    myRole: "SELLER",
    createdAt: iso(20),
    completedAt: iso(20),
    dueDate: null,
    returnedAt: null,
    dDay: null,
  },
  {
    id: 7,
    post: { title: "과잠 M 사이즈", thumbnailUrl: null, price: null },
    partner: { id: 11, nickname: "수정123a" },
    type: "EXCHANGE",
    status: "COMPLETED",
    myRole: "SELLER",
    createdAt: iso(10),
    completedAt: iso(10),
    dueDate: null,
    returnedAt: null,
    dDay: null,
  },
];

function page<T>(list: T[], cursor: string | null | undefined, size = 20) {
  const start = Number(cursor ?? 0);
  const items = list.slice(start, start + size);
  return { items, nextCursor: start + size < list.length ? String(start + size) : null };
}

const matches = (p: PostCard, q?: string) => {
  const k = q?.trim().toLowerCase().replace(/\s/g, "");
  if (!k) return true;
  return [p.title, ...p.tags].join("").toLowerCase().replace(/\s/g, "").includes(k);
};

const byPrice = (a: PostCard, b: PostCard) => (a.price ?? Infinity) - (b.price ?? Infinity);

export const mockMyApi: MyApi = {
  async getMe() {
    await wait(300);
    return toMyInfo();
  },

  async updateMe(body) {
    await wait(500);
    const { studentId, account } = me();
    if (body.nickname !== undefined) {
      if (!/^[가-힣a-zA-Z0-9]{2,10}$/.test(body.nickname)) {
        throw new ApiError("INVALID_INPUT", "닉네임은 2~10자, 한글·영문·숫자만 가능해요.", 400);
      }
      if (body.nickname !== account.nickname && mockIsNicknameTaken(body.nickname)) {
        throw new ApiError("ALREADY_EXISTS", "이미 사용 중인 닉네임이에요.", 409);
      }
    }
    if (body.departments && (body.departments.length < 1 || body.departments.length > 3)) {
      throw new ApiError("INVALID_INPUT", "학과는 1~3개까지 고를 수 있어요.", 400);
    }
    if (body.bio !== undefined && body.bio.length > 100) {
      throw new ApiError("INVALID_INPUT", "한 줄 소개는 100자까지 가능해요.", 400);
    }
    mockUpdateAccount(studentId, { nickname: body.nickname, departments: body.departments, campus: body.campus });
    if (body.profileImageUrl !== undefined) extra.profileImageUrl = body.profileImageUrl || null;
    if (body.bio !== undefined) extra.bio = body.bio || null;
    mockUpdateMyAuthor({
      nickname: body.nickname,
      departmentBadge: body.departments ? mockDepartmentName(body.departments[0]) : undefined,
    });
    return toMyInfo();
  },

  async getUser(id) {
    await wait(300);
    if (id !== MOCK_MY_ID) {
      // 다른 사람(PF-01): 글 목업의 작성자 정보로 만듦
      const author = mockPostsOf(id)[0]?.author;
      if (!author) throw new ApiError("NOT_FOUND", "사용자를 찾을 수 없어요.", 404);
      return {
        id,
        profileImageUrl: null,
        nickname: author.nickname,
        departments: [author.departmentBadge],
        campus: "SUJEONG",
        lastSeenAt: new Date(now - 3 * 60 * 60 * 1000).toISOString(),
        completedCount: 5 + (id % 3),
        cancelCount: 0,
        reviewCount: 3,
        bio: "",
      };
    }
    const info = toMyInfo();
    const profile: UserProfile = {
      id: info.id,
      profileImageUrl: info.profileImageUrl,
      nickname: info.nickname,
      departments: info.departments,
      campus: info.campus,
      lastSeenAt: new Date(now - 60 * 60 * 1000).toISOString(),
      completedCount: info.completedCount,
      cancelCount: info.cancelCount,
      reviewCount: info.reviewCount,
      bio: info.bio,
    };
    return profile;
  },

  async getUserPosts(id, query) {
    await wait();
    let list = mockPostsOf(id).filter((p) => p.status !== "CLOSED" && matches(p, query.q));
    if (query.direction) list = list.filter((p) => p.direction === query.direction);
    if (query.status) list = list.filter((p) => p.status === query.status);
    if (query.sort === "price") list = [...list].sort(byPrice);
    return page(list, query.cursor, query.size);
  },

  async getMyPosts(query) {
    await wait();
    let list = mockPostsOf(MOCK_MY_ID).filter((p) => matches(p, query.q));
    if (query.direction) list = list.filter((p) => p.direction === query.direction);
    if (query.status?.length) list = list.filter((p) => query.status!.includes(p.status));
    if (query.sort === "price") list = [...list].sort(byPrice);
    const result = page(list, query.cursor, query.size);
    return {
      ...result,
      items: result.items.map((p) => ({ ...p, bump: mockBumpInfo(p) })),
      total: list.length,
      remainingBumpToday: mockBumpsLeft(),
    };
  },

  async getLikes(cursor) {
    await wait();
    return page(mockLikedPosts(), cursor);
  },

  async getTransactions(query) {
    await wait();
    const k = query.q?.trim().replace(/\s/g, "");
    const list = transactions
      .filter((t) => {
        if (query.type === "BUY" && t.type !== "BUY") return false;
        if (query.type === "SELL" && t.type !== "SELL" && t.type !== "GIVE") return false;
        if (query.type === "RENT" && t.type !== "RENT") return false;
        if (query.type === "EXCHANGE" && t.type !== "EXCHANGE") return false;
        if (query.status === "IN_PROGRESS" && t.status !== "IN_PROGRESS" && t.status !== "RENTING") return false;
        if (query.status === "COMPLETED" && t.status !== "COMPLETED" && t.status !== "RETURNED") return false;
        if (k && !t.post.title.replace(/\s/g, "").includes(k)) return false;
        return t.status !== "CANCELED";
      })
      .sort((a, b) => Date.parse(b.createdAt ?? "") - Date.parse(a.createdAt ?? ""));
    return page(list, query.cursor, query.size);
  },

  async confirmReturn(id) {
    await wait(400);
    const t = transactions.find((x) => x.id === id);
    if (!t) throw new ApiError("NOT_FOUND", "거래를 찾을 수 없어요.", 404);
    if (t.myRole !== "SELLER") throw new ApiError("FORBIDDEN", "빌려준 사람만 반납을 확인할 수 있어요.", 403);
    if (t.status !== "RENTING") throw new ApiError("INVALID_STATE", "대여 중인 거래가 아니에요.", 409);
    Object.assign(t, { status: "RETURNED", returnedAt: new Date().toISOString(), dDay: null });
  },

  async getNotificationSettings() {
    await wait(200);
    return { ...settings };
  },

  async updateNotificationSettings(body) {
    await wait(200);
    settings = { ...settings, ...body };
    return { ...settings };
  },

  async withdraw(confirm) {
    await wait(500);
    const { studentId } = me();
    const active = transactions.filter((t) => t.status === "IN_PROGRESS" || t.status === "RENTING").length;
    if (active > 0 && !confirm) {
      throw new ApiError("HAS_ACTIVE_TRANSACTIONS", `진행 중인 거래가 ${active}건 있어요.`, 409);
    }
    mockDeleteAccount(studentId);
  },

  async sendInquiry(body) {
    await wait(600);
    if (!body.content.trim() || body.content.length > 1000) {
      throw new ApiError("INVALID_INPUT", "문의 내용은 1~1000자로 입력해 주세요.", 400);
    }
    if (body.content.includes("오류")) throw new ApiError("INTERNAL_ERROR", "잠시 후 다시 시도해 주세요.", 500);
    return { inquiryId: Date.now() };
  },
};
