# 팀 인터페이스 규약

이 문서에 적힌 이름/형식을 바꾸게 되면 팀 채팅에 공지하고 이 문서도 같이 고칠 것.
"미정" 항목은 정해지면 이 문서를 고칠 것.

## 0. 공통

- 프론트는 AI 서버를 직접 호출하지 않음. 항상 **프론트 → 백엔드 → AI 서버**.
- JSON, 필드 이름은 camelCase (`postId`, `imageUrl`)
- 요일 `MON`~`SAT`, 시간 `"HH:MM"`(24시간제), 날짜·시각 ISO 8601
- 성공 응답:

```
{ "success": true, "data": { ... } }
```

- 오류 응답: `code`로 분기 (오류 코드 목록은 API 명세 1번)

```
{ "success": false, "code": "NOT_TIMETABLE", "message": "시간표 이미지가 아닙니다." }
```

## 1. 정해진 값

아래 문자열은 프론트·백엔드·AI가 **정확히** 똑같이 씀.

| 구분      | 값 → 화면 표시                                                                                                                                                                                                                        |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 방향      | `OFFER` 내놓아요 / `REQUEST` 구해요                                                                                                                                                                                                   |
| 거래 방식 | 내놓아요: `SELL` 판매 (0원이면 "나눔") / `RENT` 대여 (0원이면 "무료 대여") / `EXCHANGE` 교환 · 구해요: `BUY` 구매 / `RENT` 대여                                                                                                       |
| 글 상태   | 판매·교환: `ON_SALE` 판매 중 → `RESERVED` 예약 중 → `SOLD` 판매 완료 / 대여: `AVAILABLE` 대여 가능 → `RESERVED` → `RENTING` 대여 중 → 반납 후 `AVAILABLE` / 구해요: `OPEN` 구하는 중 → `RESERVED` → `DONE` 완료 / 공통: `CLOSED` 마감 |
| 캠퍼스    | `SUJEONG` 수정 / `UNJEONG` 운정                                                                                                                                                                                                       |
| 금지 품목 | `CONTACT_LENS` 콘택트렌즈 / `SCALPED_TICKET` 암표 / `COUNTERFEIT` 이미테이션 / `MEDICINE_MEDICAL` 의약품·의료기기 / `COSMETIC_PORTION` 화장품 소분 / `ONLINE_BANNED` 인터넷 거래금지 품목 / `MONEY_LENDING` 소액·급전 융통            |
| 카테고리  | `BOOK` 교재·도서 / `CLOTHES` 과잠·의류 / `ELECTRONICS` 전자기기 / `LIVING` 생활·자취 / `ONLINE` 온라인 상품 / `ETC` 기타 (AI는 이 목록 안에서만 추천)                                                                                 |

## 2. 기디 → 프론트: 디자인 토큰·아이콘

- 위치: `design/tokens/theme.ts`, `design/icons/*.svg` (사용법은 `design/README.md`)
- 색·글자 스타일 이름은 Figma 변수 이름과 같게 유지. 바꿀 때는 Figma와 `theme.ts`를 함께 고침.
- 아이콘 이름은 `design/README.md` 아이콘 표를 따름.

## 3. 프론트 → 백엔드

앱↔백엔드 API는 노션 [API 명세서 (최종)](https://app.notion.com/p/42f269a491fb8081968adba53319448a) 기준 (12/8 확정).

- 개발 서버는 ngrok 주소라 바뀔 수 있음. 바뀌면 팀 채팅에 공지
- 모든 요청에 헤더 `ngrok-skip-browser-warning: true` (개발 중에만)
- 이미지는 앱이 Cloudinary에 직접 올리고, 백엔드에는 주소만 보냄

## 4. 백엔드 → AI 서버

### `POST /ai/timetable/parse` — 시간표 인식

```
요청: { imageUrl: string }
응답: { classes: [ { day: "MON", start: "09:00", end: "10:15", name: string, room: string | null } ] }
```

- 시간표가 아닌 이미지면 `NOT_TIMETABLE` 오류
- 겹치는 공강 계산·장소 추천은 백엔드. 인식 결과는 TT-01에서 사용자가 확인·수정 후 저장.

### `POST /ai/embed` — 글 벡터 (유사 글 매칭용)

```
요청: { postId: number, title: string, description: string, tags: string[] }
응답: { postId: number, vector: number[] }
```

- 글 등록·수정 시 백엔드가 호출
- 매칭: 백엔드가 먼저 거름(방향 반대, 거래 방식 겹침, 거래 가능한 글(`ON_SALE`·`AVAILABLE`·`OPEN`), 캠퍼스) → 남은 글을 코사인 유사도 순 정렬 → 기준 점수 이상만 반환
- AI 서버는 게시글의 임베딩 벡터를 생성하여 반환
- 백엔드는 벡터를 DB에 저장하고 거래 조건 필터링 및 코사인 유사도 계산을 수행

### `POST /ai/post-analyze` — 태그·카테고리 추천 + 금지 품목 감지

```
요청: { title: string, description: string }
응답: { category: string, tags: string[], prohibited: boolean, prohibitedType: string | null, reason: string | null }
```

- 사진은 등록 때 올라가므로 보지 않음
- `prohibitedType`은 1장의 금지 품목 값 중 하나

## 5. 프론트: AI 추천·금지 품목 검사 호출 시점

- 앱은 `POST /posts/ai-suggest`만 호출 (백엔드가 `/ai/post-analyze`로 전달)
- 제목·설명 입력 후 3초 동안 추가 입력 없으면 자동 호출 → 추천 카테고리·태그 표시(사용자가 골라서 추가), 금지 품목이면 제목 아래 경고
- [등록하기] 때는 응답의 `checkId`를 같이 보냄. 제목·설명이 바뀌었는지는 서버가 비교해서 필요하면 AI를 다시 부름
- 금지 품목이면 서버가 `PROHIBITED_ITEM`으로 등록을 막음 → 앱은 등록 불가 모달

## 6. 현재 합의된 설정값

| 값                          | 현재                         | 비고                                                                        |
| --------------------------- | ---------------------------- | --------------------------------------------------------------------------- | --- |
| 사진 장수                   | 1~5장                        | 실물 사진 필수                                                              |
| 끌올                        | 하루 5회, 글마다 24시간 간격 |                                                                             |
| 추천 태그 수                | 3~5개                        |                                                                             |
| post-analyze 자동 호출 대기 | 3초                          | 입력 멈춘 뒤                                                                |
| 매칭 기준 점수              | 0.90 이상                    | 코사인 유사도 기준, 초기 설정값으로 추후 조정 가능                          |     |
| 벡터 길이                   | 384차원                      | multilingual-e5-small 모델 기준, Mock 모드는 8차원                          |
| 응답 시간·로딩 문구         | 미정                         | 모델 정한 뒤 실측. 시간표 인식·post-analyze는 로딩 필요, 매칭 조회는 불필요 |
