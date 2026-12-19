import { TimetableScreen } from "@/features/timetable/TimetableScreen";

// TT-01 공강 시간 등록. 채팅 약속 잡기(CH-03) [공강 시간 등록하기]에서 들어옴
// 마이(MY-01 공강 시간 등록하기)·설정(MY-05 공강 시간 관리)·새 학기 시간표 알림(NT-01)에서도 이 주소로 연결
export default function TimetableRoute() {
  return <TimetableScreen />;
}
