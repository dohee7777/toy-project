import { useLocalSearchParams } from "expo-router";

import { ReportScreen } from "@/features/extras/ReportScreen";

// /report?type=USER&id=12 (상대 사용자) · /report?type=POST&id=100 (글)
export default function ReportRoute() {
  const { type, id } = useLocalSearchParams<{ type?: string; id: string }>();
  return <ReportScreen targetType={type === "POST" ? "POST" : "USER"} targetId={Number(id)} />;
}
