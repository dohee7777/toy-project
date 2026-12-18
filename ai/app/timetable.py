# 시간표 인식: POST /ai/timetable/parse
# 요일은 MON~SAT만 사용 (SUN 없음). 수업 이름 필드는 name (프론트·백엔드와 같음)
import re
from typing import Literal, Optional

import httpx
from fastapi import APIRouter
from pydantic import BaseModel

from app.common import GEMINI_API_KEY, GEMINI_MODEL, MOCK_MODE, AiError, ok

router = APIRouter()

DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT"]
TIME = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")


class TimetableRequest(BaseModel):
    imageUrl: str


# Gemini에게 이 형식으로만 답하게 함
class ClassResult(BaseModel):
    day: Literal["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]
    start: str
    end: str
    name: str
    room: Optional[str] = None


class TimetableResult(BaseModel):
    isTimetable: bool
    classes: list[ClassResult]


PROMPT = """이 이미지는 대학생의 시간표 캡처(주로 에브리타임)일 수 있습니다.

1. 시간표가 아니면 isTimetable을 false, classes를 빈 목록으로 답하세요.
2. 시간표라면 isTimetable을 true로 하고, 수업 칸마다 아래 값을 읽으세요.
   - day: 요일 (MON, TUE, WED, THU, FRI, SAT, SUN)
   - start, end: 시작·끝 시각. 24시간제 "HH:MM" 형식 (예: "09:00", "13:30")
     칸에 시각이 적혀 있지 않으면, 왼쪽 시간 눈금과 칸의 위·아래 위치로 판단하세요.
     보통 수업은 정각이나 30분, 15분 단위로 시작하고 끝납니다.
   - name: 칸에 적힌 수업 이름
   - room: 강의실. 없으면 null
3. 칸이 여러 줄로 나뉘어 보여도 같은 수업이면 하나로 답하세요."""


def to_min(t: str) -> int:
    return int(t[:2]) * 60 + int(t[3:])


def clean(classes: list[ClassResult]) -> list[dict]:
    """형식이 맞지 않는 수업은 빼고, 일요일 수업도 뺌"""
    out = []
    for c in classes:
        name = c.name.strip()
        if c.day not in DAYS or not name:
            continue
        if not TIME.match(c.start) or not TIME.match(c.end):
            continue
        if to_min(c.start) >= to_min(c.end):
            continue
        room = c.room.strip() if c.room and c.room.strip() else None
        out.append({"day": c.day, "start": c.start, "end": c.end, "name": name[:50], "room": room})
    out.sort(key=lambda x: (DAYS.index(x["day"]), to_min(x["start"])))
    return out


def download_image(url: str) -> tuple[bytes, str]:
    try:
        res = httpx.get(url, timeout=10, follow_redirects=True)
        res.raise_for_status()
    except httpx.HTTPError:
        raise AiError(400, "INVALID_INPUT", "이미지를 불러올 수 없습니다.")
    mime = res.headers.get("content-type", "").split(";")[0]
    if not mime.startswith("image/"):
        raise AiError(400, "NOT_TIMETABLE", "시간표 이미지가 아닙니다.")
    return res.content, mime


def ask_gemini(image: bytes, mime: str) -> TimetableResult:
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=GEMINI_API_KEY)
    try:
        response = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=[types.Part.from_bytes(data=image, mime_type=mime), PROMPT],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=TimetableResult,
            ),
        )
        return TimetableResult.model_validate_json(response.text)
    except Exception:
        raise AiError(502, "AI_ERROR", "시간표를 읽는 중 오류가 났습니다.")


@router.post("/ai/timetable/parse")
def parse_timetable(req: TimetableRequest):
    if MOCK_MODE:
        return ok({
            "classes": [
                {"day": "MON", "start": "09:00", "end": "10:15", "name": "자료구조", "room": "수정관 301"},
                {"day": "WED", "start": "13:30", "end": "14:45", "name": "머신러닝", "room": None},
            ]
        })

    image, mime = download_image(req.imageUrl)
    result = ask_gemini(image, mime)
    classes = clean(result.classes)
    if not result.isTimetable or not classes:
        raise AiError(400, "NOT_TIMETABLE", "시간표 이미지가 아닙니다.")
    return ok({"classes": classes})
