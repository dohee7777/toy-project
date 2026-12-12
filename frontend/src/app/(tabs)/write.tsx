import { Redirect } from "expo-router";

// 탭 바 [글쓰기]는 (tabs)/_layout.tsx 에서 /posts/write 를 띄우므로 이 화면은 보이지 않음
// 주소로 직접 들어온 경우만 글쓰기 화면으로 보냄
export default function WriteTab() {
  return <Redirect href="/posts/write" />;
}
