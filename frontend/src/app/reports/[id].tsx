import { useLocalSearchParams } from "expo-router";

import { ReportResultScreen } from "@/features/extras/ReportResultScreen";

export default function ReportResultRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ReportResultScreen id={Number(id)} />;
}
