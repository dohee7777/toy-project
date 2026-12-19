// 공강 시간표 API (노션 API 명세서 7장, TT-01)
// 목업 스위치(src/api/mockFlags.ts)가 timetable 이면 서버 대신 src/api/mock/timetable.ts 사용
// - 조회·저장(GET·PUT /users/me/free-times): BE be/account-freetime 브랜치에 구현됨 (머지 전)
// - 캡처 인식(POST /timetable/recognize): 🤖 AI 확정 후 작성 예정이라 서버에 아직 없음 → 실패하면 화면은 "읽기 실패"로 처리
// - 요일 MON~SAT, 시각 "HH:mm". 공강 계산 기준은 월~토 09:00~21:00 (서버가 수업이 없는 시간으로 계산)
// - 수업 이름은 본인에게만 보임. 학원 같은 개인 일정도 classes 에 넣어 보냄

import { isMock } from "./mockFlags";
import { api } from "./client";
import { mockTimetableApi } from "./mock/timetable";

export type TimetableDay = "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT";

export const TIMETABLE_DAYS: TimetableDay[] = ["MON", "TUE", "WED", "THU", "FRI", "SAT"];

export type ClassItem = { name: string; day: TimetableDay; start: string; end: string };

export type FreeTimeSlot = { day: TimetableDay; start: string; end: string };

export type FreeTimes = { classes: ClassItem[]; slots: FreeTimeSlot[] };

// 인식 결과. room(강의실)은 화면에 쓰지 않고 저장하지도 않음
export type RecognizedClass = ClassItem & { room?: string | null };
export type RecognizeResult = { classes: RecognizedClass[]; freeSlots?: FreeTimeSlot[] };

export type TimetableApi = {
  getMine(): Promise<FreeTimes>;
  // 전체 교체. 서버가 수업이 없는 시간으로 공강을 계산해 함께 저장하고, 저장된 결과를 돌려줌
  saveClasses(classes: ClassItem[]): Promise<FreeTimes>;
  // 시간표가 아닌 이미지면 NOT_TIMETABLE, AI 시간 초과는 AI_TIMEOUT
  recognize(imageUrl: string): Promise<RecognizeResult>;
};

const realTimetableApi: TimetableApi = {
  getMine: () => api.get("/users/me/free-times"),
  saveClasses: (classes) => api.put("/users/me/free-times", { classes }),
  recognize: (imageUrl) => api.post("/timetable/recognize", { imageUrl }),
};

export const timetableApi: TimetableApi = isMock("timetable") ? mockTimetableApi : realTimetableApi;
