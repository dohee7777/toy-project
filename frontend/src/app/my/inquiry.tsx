import { useLocalSearchParams } from "expo-router";

import type { InquiryType } from "@/api/my";
import { InquiryScreen } from "@/features/my/InquiryScreen";

// MY-07 문의하기. ?type=SUSPENSION_REPORT 처럼 유형을 골라서 열 수 있음 (AU-02 이용 정지 [문의하기])
const TYPES: InquiryType[] = ["ACCOUNT_AUTH", "SUSPENSION_REPORT", "TRADE", "APP_ERROR", "ETC"];

export default function InquiryRoute() {
  const { type } = useLocalSearchParams<{ type?: string }>();
  const initial = TYPES.find((t) => t === type);
  return <InquiryScreen initialType={initial} />;
}
