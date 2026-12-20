# 수정마켓 백엔드 (Spring Boot)

성신여대 교내 거래 앱 **수정마켓**의 서버. 앱(Expo)은 이 서버의 REST API를 호출함.

## 기술 스택

- Java 17, Spring Boot 4.2.0, Gradle
- Spring Web, Spring Data JPA (Hibernate)
- MySQL
- 인증: JWT(JJWT), 비밀번호 BCrypt
- 실시간 채팅: Spring WebSocket (순수 WebSocket, JSON)
- 날짜 알림: Spring 스케줄러 (`@Scheduled`)
- 이미지: Cloudinary에 앱이 직접 업로드, 서버는 URL만 저장·검사
- AI: 팀 AI 서버(FastAPI, `ai/` 폴더)를 백엔드가 호출

## API 명세

- 노션 「API 명세서」가 기준. 응답 형식·에러 코드·필드 이름은 노션을 따름
- 공통 규칙 요약
    - 성공: `{ "success": true, "data": ... }`
    - 실패: `{ "success": false, "code": "ERROR_CODE", "message": "..." }`
    - 필드명은 camelCase, 시간은 ISO 8601(`2026-12-02T10:00:00+09:00`)
    - 목록은 `?cursor=&size=` → `{ items, nextCursor }`
    - 인증이 필요한 API는 헤더 `Authorization: Bearer {accessToken}`

## 실행 방법

### 1. 준비물

- JDK 17
- MySQL (로컬에 설치하고 실행 중이어야 함)
- IntelliJ IDEA (또는 터미널에서 Gradle 실행)

### 2. DB 만들기

MySQL에 빈 데이터베이스를 하나 만듦. 테이블은 서버를 켜면 자동으로 생김(`ddl-auto=update`).

```sql
CREATE DATABASE sujeong_market CHARACTER SET utf8mb4;
```

DB 주소와 MySQL 아이디는 `application.properties`에 들어 있음. 내 MySQL 아이디가 다르면 아래 로컬 설정 파일에 `spring.datasource.username`을 추가해서 바꿈.

### 3. 로컬 설정 파일 만들기

`backend/src/main/resources/application-local.properties` 파일을 직접 만듦.
**이 파일은 `.gitignore`에 들어 있어서 깃에 올라가지 않음. 비밀번호가 들어 있으니 절대 올리지 말 것.**

```properties
spring.datasource.password=<내 MySQL 비밀번호>
jwt.secret=<영문·숫자 32자 이상 아무 문자열>
```

- `application.properties`가 이 파일을 자동으로 불러옴(`spring.config.import`). 예시는 `application-local.properties.example`
- `jwt.secret`: 로그인 토큰 비밀키. 비워 두면 개발용 키를 쓰고 서버 로그에 경고가 뜸. 배포 전엔 꼭 넣기 (`openssl rand -base64 48`로 만들면 편함). 키를 바꾸면 기존 로그인은 모두 풀림
- 인증 메일(선택): `app.mail.enabled=true`와 Gmail SMTP 설정(`spring.mail.*`, 예시는 `application-local.properties.example`)을 넣으면 `{학번}@sungshin.ac.kr`로 실제 6자리 코드를 보냄. 안 넣으면 개발용 고정 코드 `123456`. 팀 테스트 계정(2025000x)은 실제 메일이 없으니 테스트할 땐 끄고 씀. 보내기 실패하면 `502 EMAIL_SEND_FAILED`
- `kakao.rest-api-key`(선택): 카카오 책 검색 키. 넣으면 ISBN 검색에 정가까지 나옴. 비워 두면 Google Books를 씀(키 필요 없음, 정가는 없는 경우가 많음)
- `app.allowed-origins`(선택): 웹에서 API·WebSocket을 부를 수 있는 주소, 쉼표로 구분. 비워 두면 전부 허용(`*`). 폰 앱은 상관없음

### 4. 서버 켜기

- IntelliJ: `MarketApplication` 실행
- 터미널:

```bash
cd backend
./gradlew bootRun
```

기본 주소는 `http://localhost:8080`

### 5. 켜졌는지 확인

```bash
curl http://localhost:8080/api/health
```

## 실시간 채팅 (WebSocket)

- 연결: `ws://localhost:8080/ws/chat?token={accessToken}` (ngrok이면 `wss://....ngrok-free.dev/ws/chat?token=...`)
- 앱 → 서버
    - 메시지 보내기: `{"type":"SEND","chatRoomId":1,"kind":"TEXT","content":"안녕하세요"}` (사진은 `kind:"IMAGE"`, content에 Cloudinary 주소)
    - 읽음: `{"type":"READ","chatRoomId":1,"lastMessageId":55}`
- 서버 → 앱
    - `MESSAGE`: 새 메시지 (보낸 사람에게도 감)
    - `READ_ACK`: 상대가 읽음
    - `APPOINTMENT_UPDATE`: 약속 카드 상태 변경
    - `EXCHANGE_PROPOSAL_UPDATE`: 교환 제안 카드 상태 변경
    - `NOTIFICATION`: 새 알림 (종 빨간 점)
    - `ERROR`: 잘못된 요청 (보낸 사람에게만)
- 채팅방 만들기·목록·메시지 목록·나가기, 약속·거래·교환 제안은 REST API로 하고, 결과는 위 이벤트로 실시간 전달

## 시간에 맞춰 보내는 알림

서버 안의 스케줄러가 보냄. 서버를 켤 때도 한 번 돌고, 같은 알림은 두 번 보내지 않음.

| 언제 | 알림 |
| --- | --- |
| 5분마다 | 약속 1시간 전 (양쪽) |
| 매일 오전 9시 | 반납일 하루 전(빌린 사람), 반납일 지남(양쪽), 새 학기 시간표(개강 7일 전), 재인증 시작·마감 7일 전·전날·이용 제한 |

- 개강일은 설정 `notification.semester-starts`(쉼표로 구분, 기본 `2027-03-02,2027-09-01`). 학기마다 바꿈
- 재인증 상태도 매일 오전 9시에 바뀜: 기간 중 아직 안 한 사람 `NORMAL` → `REVERIFY_REQUIRED`, 기간이 끝나도 안 했으면 → `UNVERIFIED`(글쓰기·채팅·거래 제한). 재인증하면 `NORMAL`. 기간 안에 가입한 사람은 가입 때 인증한 걸로 침

## 개인정보

- 다른 사람에게는 학번 대신 입학 연도("25학번")만 보임. 전체 학번은 `/users/me`(본인)에서만
- 탈퇴하면: 상태 `WITHDRAWN`, 진행 중 글 마감, 프로필 사진·소개·공강 시간표·찜·알림·알림 설정 삭제. 거래·후기·채팅·신고 기록은 상대방 기록이기도 해서 남김
- 비밀번호는 BCrypt로만 저장. 비밀번호·키는 `application-local.properties`·`ai/.env`에만 두고 깃에 올리지 않음
- 알림 문구는 개발 전달 문서 '알림 목록' 기준

## AI 서버 (시간표 캡처 인식 등)

시간표 캡처 인식(`POST /api/timetable/recognize`)은 백엔드가 AI 서버를 불러서 처리함. 이 기능을 쓰려면 AI 서버도 같이 켜야 함.

- 켜는 방법은 `ai/README.md` 참고 (포트 8000)
- Gemini API 키는 `ai/.env`에만 넣음. 백엔드에는 키가 필요 없음
- 키 없이 테스트할 때는 `ai/.env`의 `MOCK_MODE=true` (예시 응답)
- 백엔드가 부르는 AI 서버 주소 기본값은 `http://localhost:8000`. 배포할 때는 설정 `ai.base-url`로 바꿈
- AI 서버가 꺼져 있으면 시간표 인식만 `AI_ERROR`로 실패하고, 나머지 API는 그대로 동작함
    - 추천(ai-suggest)은 실패하면 앱이 직접 입력으로 넘어가고, 금지 품목 검사가 실패하면 글 등록은 허용함
- 글 벡터(유사 글 매칭)는 `post_vectors` 테이블에 저장됨. AI 서버의 첫 임베딩은 모델 로딩 때문에 약 12초 걸려서, 백엔드가 켜질 때 한 번 미리 부름
- **AI 서버의 `MOCK_MODE`를 바꿀 때(목업 8차원 ↔ 진짜 384차원) `post_vectors`를 비울 것.** 차원이 다른 벡터는 매칭에서 빠짐. 비우면 다음 매칭 때 다시 만들어짐

```sql
DELETE FROM post_vectors;
```

## 매칭 알림

- 글을 등록·수정하면 저장이 끝난 뒤 서버가 따로(응답과 별개로) 매칭을 계산해서 알림을 보냄. 매칭 목록 API(`GET /api/posts/{id}/matches`)를 부를 때도 같은 계산을 하고, 이미 보낸 알림은 다시 보내지 않음
- 구해요 매칭: 새 내놓아요 글 → 맞는 구해요 글 작성자에게 / 내놓아요 매칭: 새 구해요 글 → 맞는 내놓아요 글 작성자에게
- 교환 매칭: 새 내놓아요 글의 태그가 교환 글의 원하는 물건 태그와 겹치면 교환 글 작성자에게 (AI 없이 태그로)
- 매칭 기준 점수는 설정 `matching.threshold`(기본 0.90)

## 앱(FE)에서 테스트할 때

폰·시뮬레이터에서는 내 컴퓨터의 localhost에 바로 접근할 수 없어서 ngrok으로 주소를 열어 줌.

```bash
ngrok http 8080
```

- 출력된 `https://....ngrok-free.dev` 주소를 FE `.env`의 `EXPO_PUBLIC_API_URL`에 `/api`까지 붙여 넣음
- 요청 헤더에 `ngrok-skip-browser-warning: true` 필요
- 서버(IntelliJ)와 ngrok 터미널 둘 다 켜져 있어야 함 (시간표 인식까지 쓰려면 AI 서버도)

## 개발용 테스트 계정

개발 환경에서만 사용.

| 항목 | 값 |
| --- | --- |
| 학번 | 20250001 ~ 20250003 (신고 테스트용 20250004는 테스트 중 정지될 수 있음) |
| 비밀번호 | `test1234!` |
| 학과 코드 | `CSE` |
| 이메일 인증 코드 | 항상 `123456` (실제 메일은 보내지 않음) |

## 폴더 구조

`src/main/java/com/sujeong/market/`

| 폴더 | 내용 |
| --- | --- |
| `auth` | 가입·로그인·토큰·비밀번호 찾기·재인증·졸업·탈퇴, 내 정보·프로필 |
| `user` | 사용자 엔티티·저장소 |
| `post` | 글(등록·상세·수정·삭제·목록·상태·끌올), 찜, 내 글 관리, 상대 글 목록 |
| `meta` | 학과·카테고리·거래 장소 목록 |
| `freetime` | 공강 시간표 조회·저장 |
| `timetable` | 시간표 캡처 인식 (AI 서버 호출) |
| `inquiry` | 문의하기 |
| `chat` | 채팅방·메시지(REST, WebSocket), 약속, 교환 제안 |
| `trade` | 거래 완료·반납 확인·나눔 받을 사람 선택·거래 내역·마이페이지 숫자 |
| `notification` | 알림 목록·읽음·설정, 시간에 맞춰 보내는 알림(스케줄러) |
| `review` | 후기 쓰기·받은 후기 |
| `report` | 신고하기·내 신고 결과·자동 이용 정지 |
| `block` | ⭐ 차단 |
| `keyword` | ⭐ 키워드 알림 |
| `book` | ⭐ 책 정보 자동 입력 (ISBN·제목 검색) |
| `push` | ⭐ 푸시 알림 (Expo) |
| `common` | 공통 응답(`ApiResponse`)·예외(`ApiException`, `GlobalExceptionHandler`) |

## 구현 현황

| 구분 | 상태 |
| --- | --- |
| 가입·로그인·비밀번호 찾기·재인증·졸업·탈퇴 | 완료 |
| 글 등록·상세·수정·삭제·목록·상태 변경·끌올 | 완료 |
| 찜, 내 글 관리, 상대 프로필·상대 글 목록 | 완료 |
| 문의하기, 공강 시간표 | 완료 |
| 시간표 캡처 인식 (AI 연결) | 완료 |
| 태그·카테고리 추천, 금지 품목 검사, 유사 글 매칭 (AI 연결) | 완료 |
| 채팅 REST·WebSocket | 완료 |
| 약속(겹치는 공강 추천·제안·수락·변경·취소), 거래(완료·반납·나눔 선택·거래 내역) | 완료 |
| 교환 제안, 알림(목록·읽음·설정·날짜 알림) | 완료 |
| ⭐ 후기, ⭐ 신고(3명 신고 시 자동 7일 정지) | 완료 |
| 매칭 알림(MATCH), 글 상세 연결 대여 글 반납 예정일·작성자 후기 정보 | 완료 |
| 개인정보·보안 정리(탈퇴 시 삭제, 재인증 상태 자동 전환, 비밀키·허용 주소 설정) | 완료 |
| ⭐ 처분 기한(처분 임박 Top 5·기한 알림), 키워드 알림, 차단 | 완료 |
| ⭐ 합의 취소, 신원 공개 카드 | 완료 |
| ⭐ 책 정보 자동 입력 (ISBN·제목 검색) | 완료 |
| 실제 인증 메일 발송 (Gmail SMTP, 설정으로 켜고 끔) | 완료 |
| ⭐ AI 경고 무시(ignoreProhibited), 신고 결과 알림(REPORT_RESULT) | 완료 |
| ⭐ 푸시 알림 (Expo, 알림·채팅) | 완료 |
| ⭐ 새 기기 로그인 인증 (기본 꺼짐) | 완료 |
| 위험 문구 감지 | 안 함 (개발 전달 문서 기준) |

## 푸시 알림 (Expo)

- 앱이 알림 권한을 받은 뒤 `POST /api/users/me/push-token {token}` (Expo 푸시 토큰 `ExponentPushToken[...]`). 한 사람당 마지막 기기 하나
- 알림 목록에 들어가는 알림은 전부 푸시로도 감 (알림 설정을 끈 묶음은 둘 다 안 감). data: `{kind:"NOTIFICATION", notificationId, type, targetType, targetId}`
- 채팅 메시지는 상대가 WebSocket에 접속해 있지 않을 때만 푸시. 제목 = 보낸 사람 닉네임, 내용 = 메시지(사진이면 "사진을 보냈어요"). data: `{kind:"CHAT", chatRoomId, messageId}`. 알림 설정 `chat`을 끄면 안 감
- 로그아웃·탈퇴하면 토큰 삭제. Expo가 `DeviceNotRegistered`(앱 삭제 등)를 주면 토큰 삭제
- 끄기: `app.push.enabled=false`

## 새 기기 로그인 인증 (기본 꺼짐)

- 켜기: `app.device-verify.enabled=true` (기본 false → 앱이 몰라도 로그인 그대로 됨. 꺼져 있을 때도 마지막 로그인 기기는 기록)
- 켜면: 로그인 `{studentId, password, deviceId}`에서 처음 보는 기기면 403 `NEW_DEVICE_VERIFICATION_REQUIRED` + 학교 메일로 코드 발송
- `POST /api/auth/login/device-verify {studentId, code, deviceId}` → 로그인과 같은 응답. 이전 기기의 토큰(REST·WebSocket·refresh)은 못 쓰게 되고 푸시 토큰도 삭제
- 처음 로그인한 기기는 인증 없이 믿는 기기로 등록. 코드는 5분, 인증 대기는 10분

## 신고 처리 (운영자)

DB에서 `reports.status`를 `RESOLVED`(조치 완료) 또는 `NO_VIOLATION`(위반 없음)으로 바꾸면 1분 안에 신고한 사람에게 `REPORT_RESULT` 알림이 감 (targetType `REPORT`, targetId 신고 id → 신고 결과 화면). `resolved_at`을 비워 두면 알림 보낼 때 채움.

```sql
UPDATE reports SET status = 'RESOLVED' WHERE id = 1;
```

## 작업 규칙

- `main`에 직접 올리지 않음
- 브랜치 이름: `be/<기능>` (예: `be/chat-core`)
- 작업 후 PR → 리뷰어 승인 → 머지 → 브랜치 삭제
- 커밋 메시지: `feat(be): ...`, `fix(be): ...`
- `git add backend`처럼 폴더를 지정하고, 올리기 전에 `git status`로 `application-local.properties`와 `.idea/`가 없는지 확인

## 알려진 TODO

- 배포할 때 `app.allowed-origins`에 실제 웹 주소 넣기, `jwt.secret` 넣기
- 신고 처리 상태 변경·정지 해제는 지금 DB에서 직접 함 (관리자 화면 없음)

