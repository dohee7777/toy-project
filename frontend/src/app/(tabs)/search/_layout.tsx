import { Stack } from "expo-router";

// 검색 탭 안의 화면: 검색(SR-01) → 검색 결과(HM-03)
// 결과 주소로 바로 열려도 뒤로 가면 검색 화면이 나오도록 index를 아래에 둠
export const unstable_settings = { anchor: "index" };

export default function SearchLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
