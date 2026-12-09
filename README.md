# 성신 마켓

성신여대 학생 전용 교내 거래 매칭 앱 (GDGoC 토이 프로젝트)

## 폴더 구조

```
frontend/        # 담당 프론트 — React Native(Expo) 앱 화면. 백엔드 API만 호출 (AI 서버 직접 호출 X)
backend/         # 담당 백엔드 — 로그인·글·채팅(WebSocket)·알림 API, DB, AI 서버 호출
ai/              # 담당 AI — 시간표 인식, 유사 글 매칭, 태그 추천·금지 품목 감지 서버
design/          # 담당 기디 — 디자인 토큰(theme.ts), 아이콘(svg), 사용법
docs/            # 개발 전달 문서(PDF)
CONTRACT.md      # 프론트/백엔드/AI 간 API 주소·데이터 형식 규약
```

## GitHub Flow
- main은 직접 push 안 하고 항상 실행되는 상태로 두기
- 기능마다 파트/기능 브랜치 만들어서 자기 파트 폴더만 작업 (예: ai/timetable, fe/write-screen, be/chat)
- 끝나면 PR 올리고 한 명 확인 후 main에 머지, 머지한 브랜치는 삭제
- README·CONTRACT 같은 공용 파일도 브랜치 만들어서 PR로 수정

## 로컬 실행

### 프론트 (`frontend/`)

Node.js v26, 휴대폰의 Expo Go 앱(또는 iOS 시뮬레이터 / Android 에뮬레이터)이 필요해요.

```bash
cd frontend
npm install
cp .env.example .env   # EXPO_PUBLIC_API_URL에 백엔드(ngrok) 주소 입력
npx expo start
```

자세한 내용(폴더 구조, 토큰·아이콘·API 사용법)은 `frontend/README.md` 참고.

### 백엔드·AI

(작성 예정)

> API 키는 `.env`에만 넣고 저장소에 올리지 마세요. 필요한 변수 이름은 각 폴더의 `.env.example`에 적습니다.

## 현재 상태

- 디자인 확정. 전달 자료는 `design/`, `docs/`에 있습니다.
- API 명세 작성 중 (`CONTRACT.md`). 아직 정하지 않은 항목은 "미정"으로 표시돼 있습니다.
- 기능 범위와 결정 사항은 노션 회의록 참고.
- 일정: 통합 ~12/20, 발표 12/23.
