# 시간표 인식: POST /ai/timetable/parse
# 요일은 MON~SAT만 사용 (SUN 없음). 수업 이름 필드는 name (프론트·백엔드와 같음)
from fastapi import APIRouter
from pydantic import BaseModel

from app.common import MOCK_MODE, AiError, ok

router = APIRouter()


class TimetableRequest(BaseModel):
    imageUrl: str


@router.post("/ai/timetable/parse")
def parse_timetable(req: TimetableRequest):
    if MOCK_MODE:
        return ok({
            "classes": [
                {"day": "MON", "start": "09:00", "end": "10:15", "name": "자료구조", "room": "수정관 301"},
                {"day": "WED", "start": "13:30", "end": "14:45", "name": "머신러닝", "room": None},
            ]
        })

    # TODO: 이미지 주소(req.imageUrl)를 외부 AI API에 보내 수업 목록 읽기
    # 시간표가 아닌 이미지면 아래 오류를 냄
    raise AiError(400, "NOT_TIMETABLE", "시간표 이미지가 아닙니다.")
