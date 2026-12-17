# 태그·카테고리 추천 + 금지 품목 감지: POST /ai/post-analyze
from fastapi import APIRouter
from pydantic import BaseModel

from app.common import MOCK_MODE, AiError, ok

router = APIRouter()


class PostAnalyzeRequest(BaseModel):
    title: str
    description: str


@router.post("/ai/post-analyze")
def analyze_post(req: PostAnalyzeRequest):
    if MOCK_MODE:
        # 예시 응답: 글에 "렌즈"가 있으면 금지 품목으로 응답 (경고 화면 테스트용)
        text = f"{req.title} {req.description}"
        if "렌즈" in text:
            return ok({
                "category": "ETC",
                "tags": ["렌즈"],
                "prohibited": True,
                "prohibitedType": "CONTACT_LENS",
                "reason": "콘택트렌즈는 거래 금지 품목입니다.",
            })
        return ok({
            "category": "ETC",
            "tags": ["예시태그1", "예시태그2", "예시태그3"],
            "prohibited": False,
            "prohibitedType": None,
            "reason": None,
        })

    # TODO: 제목·설명을 외부 AI API에 보내 카테고리·태그 추천과 금지 품목 판단
    raise AiError(501, "NOT_READY", "아직 구현되지 않았습니다.")
