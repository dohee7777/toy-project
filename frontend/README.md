# 수정마켓 프론트엔드 (Expo)

성신여대 교내 거래 앱 **수정마켓**의 React Native(Expo SDK 58) 앱.

## 실행 방법

Node.js v26, 휴대폰의 Expo Go 최신 버전(또는 iOS 시뮬레이터 / Android 에뮬레이터) 필요.

```bash
cd frontend
npm install
cp .env.example .env   # 값은 팀 채팅 공지
npx expo start         # QR을 Expo Go로 찍거나 i / a / w
```

- `.env`의 `EXPO_PUBLIC_API_URL`에 백엔드 주소(ngrok 주소, 끝에 `/` 없이). 사진 업로드는 Cloudinary 값도 필요
- `.env`나 `metro.config.js`를 바꾼 뒤에는 `npx expo start -c`로 다시 켜기
- 패키지는 항상 `npx expo install <패키지>`로 설치

## 목업 모드 (서버 없이 실행)

`.env`에 `EXPO_PUBLIC_USE_MOCK=true` 추가 후 다시 켜기.

- 일부 기능만 목업: `EXPO_PUBLIC_MOCK=chat,exchange` (기능 이름은 `src/api/mockFlags.ts`)
- 인증 코드 `123456`, 예시 계정 `20250001` / `test1234`
- 계정 상태 확인용 학번(비밀번호 동일): `20220001` 재인증 기간, `20220002` 미인증, `20220003` 이용 정지, `20220004` 새 기기 인증, `20200001` 학교 메일 정지
- 그 밖의 예시 데이터는 `src/api/mock/*.ts` 위쪽 주석 참고. 데이터는 앱이 켜져 있는 동안만 유지

## 안 열릴 때

| 증상 | 해결 |
|---|---|
| `Project is incompatible with this version of Expo Go` | Expo Go를 최신으로 업데이트 |
| `signed in to Expo Go ... but not signed in to Expo CLI` | `npx expo login`으로 같은 계정 로그인, 또는 Expo Go에서 로그아웃 |
| QR을 찍어도 계속 로딩 | 같은 Wi-Fi인지 확인. 학교 Wi-Fi면 `npx expo start --tunnel` |
| `NO_API_URL`, `NETWORK_ERROR` | `.env`의 API 주소가 비었거나 ngrok 주소가 바뀜 |

## 폴더 구조

```
src/
  app/         화면 (Expo Router, 파일 = 화면). (auth) 로그인 전, (tabs) 하단 탭
  api/         API 호출 (기능별 파일), mock/ 목업, chatSocket.ts 채팅 WebSocket
  auth/        로그인 상태, 토큰 저장
  features/    기능별 화면·컴포넌트 (auth, posts, write, search, chat, exchange, timetable, notifications, my, account, extras)
  components/  공용 컴포넌트, ui/ 공통 UI (개발 서버 /ui-preview 에서 확인)
  theme/       디자인 토큰 (design/tokens/theme.ts 복사본), useColors 훅
  assets/icons 아이콘 SVG (design/icons 복사본)
```

## 개발 규칙

- 색은 `useColors()`, 글꼴·간격은 `@/theme/theme`의 `typography`·`space` 사용. 원본 `design/`은 수정하지 않음
- 아이콘은 `import XIcon from "@/assets/icons/x.svg"` 후 `color`로 색 변경. 크기는 16 / 20 / 24 / 32
- API는 `api.get/post/...` 사용. 성공 시 `data`만 반환, 실패 시 `ApiError`(`code`로 분기)
- 필드 이름·정해진 값은 레포 루트의 `CONTRACT.md`를 따름
