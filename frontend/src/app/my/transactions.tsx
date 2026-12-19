import { useLocalSearchParams } from "expo-router";

import { isTransactionTab, TransactionsScreen } from "@/features/my/TransactionsScreen";

// MY-03 거래 내역. ?tab=BUY|SELL|RENT|EXCHANGE (마이 타일·알림에서 탭을 골라 들어옴, 기본 구매)
export default function TransactionsRoute() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  return <TransactionsScreen initialTab={isTransactionTab(tab) ? tab : "BUY"} />;
}
