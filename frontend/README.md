# 수정마켓 프론트엔드 (Expo)

성신여대 교내 거래 앱 **수정마켓**의 React Native(Expo SDK 58) 앱.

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

   `.env`의 `EXPO_PUBLIC_API_URL`에 백엔드 주소(ngrok 주소, 끝에 `/` 없이) 넣기.
   글쓰기 사진 업로드는 `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME`·`EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET`도 필요 (값은 팀 채팅 공지).
   - 주소가 바뀌면 `.env`를 고친 뒤 개발 서버 다시 켜기

3. 개발 서버 실행

   ```bash
   npx expo start
   ```

   터미널의 QR 코드를 Expo Go로 찍거나, `i`(iOS 시뮬레이터) / `a`(Android 에뮬레이터) / `w`(웹) 클릭.
   `metro.config.js`나 `.env`를 바꾼 뒤 화면이 이상하면 캐시를 지우고 실행: `npx expo start -c`

## 서버 없이 화면 개발 (목업 모드)

백엔드 서버가 꺼져 있거나 API가 아직 열리지 않았을 때 사용. `.env`에 아래 한 줄 추가 후 서버 다시 켜기 (`npx expo start -c`).

```
EXPO_PUBLIC_USE_MOCK=true
```

- 적용 범위: `src/api/*.ts` 전체 (각 파일 → `src/api/mock/*.ts`), 채팅 실시간 연결 포함
- 일부 기능만 목업: `EXPO_PUBLIC_MOCK=chat,exchange,notifications` 처럼 기능 이름을 쉼표로 적으면 그 기능만 목업, 나머지는 실서버 (`USE_MOCK=true`면 무시)
  - 기능 이름: `auth`, `posts`, `upload`, `chat`, `exchange`, `timetable`, `notifications`, `my`, `account` (`src/api/mockFlags.ts`)
- 인증 코드: `123456`
- 가입된 예시 계정: 학번 `20250001` / 비밀번호 `test1234` (목업 전용 값, 실제 서버 계정 아님)
- 가입 대상이 아닌 학번 예시: 입학 연도(앞 네 자리)가 2015~올해가 아닌 학번 (예: `12345678`)
- 이미 쓰는 닉네임 예시: `수정이`
- 목업 데이터는 앱이 켜져 있는 동안만 유지. 새로 가입한 계정은 새로 고침하면 사라짐 (예시 계정은 자동 로그인 확인 가능)
- 로그인 후 로그아웃: 개발 빌드의 마이 탭 「로그아웃 (개발용)」 버튼
- 글 목록: 예시 글 25개(사진 없음, 회색 자리). 검색 결과 없음 확인용 검색어 예시: `없는물건`
- 글쓰기: 사진은 Cloudinary에 올리지 않고 폰 안 사진을 그대로 사용. 올린 글은 앱이 켜져 있는 동안 목록·상세에 보임
  - AI 추천: 제목 입력 후 3초 뒤 카테고리·태그 추천. 제목에 `렌즈`·`의약품`이 들어가면 금지 품목 안내
  - 등록 완료 매칭: 제목에 `계산기`가 들어가면 매칭 글이 보임
- 채팅(`src/api/chat.ts` → `src/api/mock/chat.ts`): 예시 채팅방 8개. 상태별 확인 방법은 `src/api/mock/chat.ts` 위쪽 주석 참고
  - 약속 확정·거래 완료(수정이A), 교환 제안(수정이B), 약속 제안 받음·공강 미등록(수정이C), 대여 중(수정이D), 온라인(수정이E), 나눔 선택(수정이F), 대화 불가(졸업수정·탈퇴수정)

## 안 열릴 때

| 증상 | 해결 |
|---|---|
| `Project is incompatible with this version of Expo Go` | 폰의 Expo Go를 앱스토어/플레이스토어에서 최신으로 업데이트. 시뮬레이터는 `npx expo start` 후 `i`를 누르면 최신 Expo Go 설치를 물어봄 |
| `You're signed in to Expo Go as "...", but not signed in to Expo CLI` | 컴퓨터에서 `npx expo login`(구글·깃허브 가입이면 `npx expo login --sso`)으로 같은 계정 로그인 → `npx expo whoami`로 확인 → 서버 다시 켜기. 또는 Expo Go에서 로그아웃 |
| QR을 찍어도 계속 로딩 | 폰과 컴퓨터가 같은 Wi-Fi인지 확인. 학교 Wi-Fi처럼 기기끼리 막힌 곳이면 `npx expo start --tunnel` (Expo 로그인 필요) |
| 화면에 API 오류(`NO_API_URL`, `NETWORK_ERROR`) | `.env`의 `EXPO_PUBLIC_API_URL`이 비었거나 ngrok 주소가 바뀜. 고친 뒤 서버 다시 켜기 |

## 패키지 추가

항상 `npx expo install <패키지>`로 설치. SDK 58에 맞는 버전을 골라 줌.

## 폴더 구조

```
src/
  app/              화면(Expo Router, 파일 = 화면)
    _layout.tsx     루트 레이아웃, 폰트 로드, 토스트, 로그인 상태에 따라 (auth)/(tabs) 전환
    ui-preview.tsx  공통 컴포넌트 미리보기 (개발 빌드에서만, 주소 /ui-preview)
    (auth)/         로그인 전 화면: 시작 · 가입(학번·인증 코드·프로필) · 로그인 · 비밀번호 찾기
    (tabs)/         하단 탭: 홈(index) · 검색(search) · 글쓰기(write) · 채팅(chat) · 마이(my)
      search/       검색 탭: 검색(index, SR-01) → 검색 결과(results, HM-03)
    browse.tsx      홈 [전체 보기] 목록 (검색 결과 화면을 나눔만·대여만 조건으로 엶)
    posts/[id].tsx  글 상세
    posts/write.tsx 글쓰기 · 글 수정(?editId=). 탭 바 [글쓰기]를 누르면 위에 뜸
    posts/write-done.tsx 등록 완료
    chats/[id].tsx  채팅방 (채팅 목록, 글 상세 [채팅하기]·[나눔 신청하기]에서 들어옴)
    terms/[id].tsx  약관 본문 (로그인 여부와 상관없이 열림)
  api/client.ts     백엔드 API 클라이언트 (401이면 토큰 갱신 후 다시 요청)
  api/auth.ts       가입·인증 API (목업 모드면 api/mock/auth.ts)
  api/posts.ts      글 목록·검색·상세·등록·수정 API (목업 모드면 api/mock/posts.ts)
  api/chat.ts       채팅·약속·거래 API (목업 모드면 api/mock/chat.ts)
  api/chatSocket.ts 채팅 실시간 연결 (WebSocket, 목업 모드면 앱 안 이벤트)
  api/upload.ts     사진 업로드 (Cloudinary, unsigned preset)
  auth/             로그인 상태(AuthProvider·useAuth), 토큰 저장(expo-secure-store)
  features/auth/    가입·로그인 화면 전용 컴포넌트, 입력 검사, 약관 데이터
  features/posts/   글 카드(검색 카드·최신 글 카드·나눔·대여 줄·스켈레톤), 가격·시간 표시 규칙, 목록 불러오기
  features/write/   글쓰기·글 수정(WR-01·03)·등록 완료(WR-02) 화면, 입력 검사, 바텀시트(카테고리·대여 기간·거래 장소·날짜)
  features/chat/    채팅 목록(CH-01)·채팅방(CH-02) 화면, 메시지·약속·교환 제안 카드, 약속 잡기 바텀시트(CH-03)
  features/search/  검색 결과 화면, 필터·정렬·캠퍼스 바텀시트, 검색 조건 저장, 최근 검색어(기기 저장)
  assets/icons/     아이콘 SVG (design/icons 복사본)
  components/       공용 컴포넌트 (TabBar: Figma 하단 탭 바)
    ui/             공통 UI 컴포넌트 (Figma 「컴포넌트」 섹션 기준)
  theme/theme.ts    디자인 토큰 (design/tokens/theme.ts 복사본)
  theme/useColors.ts 라이트·다크 모드에 맞는 색 토큰을 돌려주는 훅
  types/svg.d.ts    SVG import 타입
```

## 디자인 토큰

`design/tokens/theme.ts`를 복사한 `src/theme/theme.ts` 사용. 원본(`design/`)은 수정하지 않음.
글꼴은 굵기마다 따로 로드한 이름을 쓰기 때문에 `typography`에 `fontWeight` 없음.

```tsx
import { colors, space, typography } from "@/theme/theme";

const c = colors.light; // 다크 모드면 colors.dark
<Text style={[typography.body116Regular, { color: c.text.primary }]}>안녕하세요</Text>
```

컴포넌트 안에서는 `useColors()`로 현재 모드의 색 사용.

```tsx
import { useColors } from "@/theme/useColors";

const c = useColors();
```

## 공통 컴포넌트

`src/components/ui`에 Figma 「컴포넌트」 섹션의 공통 컴포넌트를 모아 둠. 라이트·다크 모드 모두 지원.
개발 서버에서 `/ui-preview` 주소로 열면 전부 한 화면에서 확인 가능.

```tsx
import { AppBar, BottomCta, Input } from "@/components/ui";
```

| 묶음 | 컴포넌트 |
|---|---|
| 기본 | `Button` `Chip` `Badge` `Toggle` `Radio` `Checkbox` `Avatar` `Spinner` |
| 입력 | `Input` `Textarea` `SearchBar` `CodeInput`(인증 코드 칸) |
| 화면 뼈대 | `AppBar` `AppBarAction` `BottomCta` `ListRow` `CheckRow` `RadioRow` `SectionHeader` `Segmented` `TabRow`(화면 안 탭 줄) |
| 겹쳐 뜨는 것 | `Dim` `Dialog` `Toast`·`useToast` `EmptyState` |

- 토스트: 화면에서 `useToast().show("완료했어요", { bottomOffset })`. 탭 바나 하단 버튼이 있는 화면은 그 높이 + 16을 `bottomOffset`으로 전달
- `AppBar`는 상단 안전 영역을 다루지 않음. 화면을 `SafeAreaView edges={["top"]}`로 감싸서 사용
- 게시글 카드·채팅 말풍선처럼 한 화면에서만 쓰는 컴포넌트는 해당 화면 브랜치에서 추가

## 아이콘

SVG를 컴포넌트로 불러오고 `color`로 색 변경(파일 색이 `currentColor`).

```tsx
import HeartIcon from "@/assets/icons/heart.svg";

<HeartIcon width={24} height={24} color={c.icon.default} />
```

크기는 16 / 20 / 24 / 32만 사용. 아이콘 이름은 `design/README.md` 표 참고.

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

- 모든 요청에 `ngrok-skip-browser-warning: true` 헤더가 붙음.
- 성공 응답 `{ success: true, data }`에서 `data`만 반환.
- 실패 응답 `{ success: false, code, message }`는 `ApiError`로 throw. `code`로 분기(목록은 API 명세서 1번).
- 필드 이름·정해진 값은 레포 루트의 `CONTRACT.md`를 따름.
