// 목업 스위치
// - EXPO_PUBLIC_USE_MOCK=true: 전부 목업 (서버 없이 화면 개발)
// - EXPO_PUBLIC_MOCK=chat,notifications: 적은 기능만 목업, 나머지는 실서버 (서버에 열린 API만 실서버로 확인할 때)
// 기능 이름: auth, posts, upload, chat, exchange, timetable, notifications, my, account, extras(후기·신고·차단·키워드·책 검색)

export type MockDomain =
  | "auth"
  | "posts"
  | "upload"
  | "chat"
  | "exchange"
  | "timetable"
  | "notifications"
  | "my"
  | "account"
  | "extras";

const ALL = process.env.EXPO_PUBLIC_USE_MOCK === "true";
const RAW: string = process.env.EXPO_PUBLIC_MOCK ?? "";
const LIST = RAW.split(",")
  .map((s: string) => s.trim())
  .filter(Boolean);

export function isMock(domain: MockDomain): boolean {
  return ALL || LIST.includes(domain);
}
