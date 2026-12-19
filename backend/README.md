# 수정마켓 백엔드 (Spring Boot)

성신여대 교내 거래 앱 **수정마켓**의 서버. 앱(Expo)은 이 서버의 REST API를 호출함.

## 기술 스택

- Java 17, Spring Boot 4.2.0, Gradle
- Spring Web, Spring Data JPA (Hibernate)
- MySQL
- 인증: JWT(JJWT), 비밀번호 BCrypt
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
```

`application.properties`가 이 파일을 자동으로 불러옴(`spring.config.import`).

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

## AI 서버 (시간표 캡처 인식 등)

시간표 캡처 인식(`POST /api/timetable/recognize`)은 백엔드가 AI 서버를 불러서 처리함. 이 기능을 쓰려면 AI 서버도 같이 켜야 함.

- 켜는 방법은 `ai/README.md` 참고 (포트 8000)
- Gemini API 키는 `ai/.env`에만 넣음. 백엔드에는 키가 필요 없음
- 키 없이 테스트할 때는 `ai/.env`의 `MOCK_MODE=true` (예시 응답)
- 백엔드가 부르는 AI 서버 주소 기본값은 `http://localhost:8000`. 배포할 때는 설정 `ai.base-url`로 바꿈
- AI 서버가 꺼져 있으면 시간표 인식만 `AI_ERROR`로 실패하고, 나머지 API는 그대로 동작함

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
| 학번 | 20250001 ~ 20250003 |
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
| `common` | 공통 응답(`ApiResponse`)·예외(`ApiException`, `GlobalExceptionHandler`) |

## 구현 현황

| 구분 | 상태 |
| --- | --- |
| 가입·로그인·비밀번호 찾기·재인증·졸업·탈퇴 | 완료 |
| 글 등록·상세·수정·삭제·목록·상태 변경·끌올 | 완료 |
| 찜, 내 글 관리, 상대 프로필·상대 글 목록 | 완료 |
| 문의하기, 공강 시간표 | 완료 |
| 시간표 캡처 인식 (AI 연결) | 완료 |
| 태그·카테고리 추천, 금지 품목 검사, 유사 글 매칭 (AI 연결) | 예정 |
| 채팅·약속·거래, WebSocket | 예정 |
| 교환 제안, 알림 | 예정 |

## 작업 규칙

- `main`에 직접 올리지 않음
- 브랜치 이름: `be/<기능>` (예: `be/chat-core`)
- 작업 후 PR → 리뷰어 승인 → 머지 → 브랜치 삭제
- 커밋 메시지: `feat(be): ...`, `fix(be): ...`
- `git add backend`처럼 폴더를 지정하고, 올리기 전에 `git status`로 `application-local.properties`와 `.idea/`가 없는지 확인

## 알려진 TODO

- 이메일 실제 발송(현재는 개발용 고정 코드)
- 재인증 마감 후 자동 상태 전환
- 배포 전 CORS 허용 주소 좁히기
- JWT 비밀키를 설정 파일로 분리

