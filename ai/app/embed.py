# 유사 글 매칭용 글 벡터: POST /ai/embed
import random

from fastapi import APIRouter
from pydantic import BaseModel

from app.common import MOCK_MODE, AiError, ok

router = APIRouter()


class EmbedRequest(BaseModel):
    postId: int
    title: str
    description: str
    tags: list[str] = []


@router.post("/ai/embed")
def embed_post(req: EmbedRequest):
    if MOCK_MODE:
        # 예시 벡터: 같은 글이면 항상 같은 값이 나오도록 글 내용으로 숫자를 만듦
        text = f"{req.title} {req.description} {' '.join(req.tags)}"
        rng = random.Random(text)
        vector = [round(rng.uniform(-1, 1), 4) for _ in range(8)]
        return ok({"postId": req.postId, "vector": vector})

    # TODO: Sentence Transformers로 제목·설명·태그를 벡터로 바꾸기
    raise AiError(501, "NOT_READY", "아직 구현되지 않았습니다.")
