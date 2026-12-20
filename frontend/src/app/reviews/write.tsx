import { useLocalSearchParams } from "expo-router";

import { ReviewWriteScreen } from "@/features/extras/ReviewWriteScreen";

// /reviews/write?transactionId=1&partner=닉네임&title=글 제목
export default function ReviewWriteRoute() {
  const { transactionId, partner, title } = useLocalSearchParams<{ transactionId: string; partner?: string; title?: string }>();
  return <ReviewWriteScreen transactionId={Number(transactionId)} partner={partner} postTitle={title} />;
}
