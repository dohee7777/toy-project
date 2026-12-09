# 수정마켓 프론트엔드 (Expo)

성신여대 교내 거래 앱 **수정마켓**의 React Native(Expo SDK 58) 앱이에요.

## 준비물

- Node.js v26 (팀 기준)
- 휴대폰에 Expo Go 앱 **최신 버전**(SDK 58 지원), 또는 iOS 시뮬레이터 / Android 에뮬레이터

## 실행 방법

1. 이 폴더로 이동해서 패키지 설치

   ```bash
   cd frontend
   npm install
   ```

2. 환경 변수 파일 만들기

   ```bash
   cp .env.example .env
   ```

   `.env`의 `EXPO_PUBLIC_API_URL`에 백엔드 주소(ngrok 주소, 끝에 `/` 없이)를 넣어요.
   - 주소는 백엔드 담당이 팀 채팅에 공지해요. ngrok 주소는 서버를 다시 켤 때마다 바뀔 수 있어서 README에는 적지 않아요.
   - 주소가 바뀌면 `.env`를 고친 뒤 개발 서버를 다시 켜 주세요.

3. 개발 서버 실행

   ```bash
   npx expo start
   ```

   터미널의 QR 코드를 Expo Go로 찍거나, `i`(iOS 시뮬레이터) / `a`(Android 에뮬레이터) / `w`(웹)를 눌러요.
   `metro.config.js`나 `.env`를 바꾼 뒤 화면이 이상하면 캐시를 지우고 켜요: `npx expo start -c`

## 안 열릴 때

| 증상 | 해결 |
|---|---|
| `Project is incompatible with this version of Expo Go` | 폰의 Expo Go를 앱스토어/플레이스토어에서 최신으로 업데이트. 시뮬레이터는 `npx expo start` 후 `i`를 누르면 최신 Expo Go 설치를 물어봄 |
| `You're signed in to Expo Go as "...", but not signed in to Expo CLI` | 컴퓨터에서 `npx expo login`(구글·깃허브 가입이면 `npx expo login --sso`)으로 같은 계정 로그인 → `npx expo whoami`로 확인 → 서버 다시 켜기. 또는 Expo Go에서 로그아웃 |
| QR을 찍어도 계속 로딩 | 폰과 컴퓨터가 같은 Wi-Fi인지 확인. 학교 Wi-Fi처럼 기기끼리 막힌 곳이면 `npx expo start --tunnel` (Expo 로그인 필요) |
| 화면에 API 오류(`NO_API_URL`, `NETWORK_ERROR`) | `.env`의 `EXPO_PUBLIC_API_URL`이 비었거나 ngrok 주소가 바뀜. 고친 뒤 서버 다시 켜기 |

## 패키지 추가

항상 `npx expo install <패키지>`로 설치해요. SDK 58에 맞는 버전을 골라 줘요.

## 폴더 구조

```
src/
  app/              화면(Expo Router, 파일 = 화면)
    _layout.tsx     루트 레이아웃, Noto Sans KR 폰트 로드
    (tabs)/         하단 탭: 홈(index) · 검색(search) · 글쓰기(write) · 채팅(chat) · 마이(my)
  api/client.ts     백엔드 API 클라이언트
  assets/icons/     아이콘 SVG (design/icons 복사본)
  components/       공용 컴포넌트 (TabBar: Figma 하단 탭 바)
  theme/theme.ts    디자인 토큰 (design/tokens/theme.ts 복사본)
  types/svg.d.ts    SVG import 타입
```

## 디자인 토큰

`design/tokens/theme.ts`를 복사한 `src/theme/theme.ts`를 써요. 원본(`design/`)은 고치지 않아요.
글꼴은 굵기마다 따로 로드한 이름을 쓰기 때문에 `typography`에 `fontWeight`가 없어요.

```tsx
import { colors, space, typography } from "@/theme/theme";

const c = colors.light; // 다크 모드면 colors.dark
<Text style={[typography.body116Regular, { color: c.text.primary }]}>안녕하세요</Text>
```

## 아이콘

SVG를 컴포넌트로 불러오고 `color`로 색을 바꿔요(파일 색이 `currentColor`).

```tsx
import HeartIcon from "@/assets/icons/heart.svg";

<HeartIcon width={24} height={24} color={c.icon.default} />
```

크기는 16 / 20 / 24 / 32만 써요. 아이콘 이름은 `design/README.md` 표를 참고해요.

## API 호출

```ts
import { api, ApiError, setAccessToken } from "@/api/client";

setAccessToken(token); // 로그인 후. 이후 요청에 Authorization: Bearer <token>

try {
  const post = await api.get<Post>(`/posts/${postId}`);
} catch (e) {
  if (e instanceof ApiError && e.code === "PROHIBITED_ITEM") {
    // 오류 코드별 처리
  }
}
```

- 모든 요청에 `ngrok-skip-browser-warning: true` 헤더가 붙어요.
- 성공 응답 `{ success: true, data }`에서 `data`만 돌려줘요.
- 실패 응답 `{ success: false, code, message }`는 `ApiError`로 던져요. `code`로 분기해요(목록은 API 명세서 1번).
- 필드 이름·정해진 값은 레포 루트의 `CONTRACT.md`를 따라요.
