# 유사 글 매칭용 글 벡터: POST /ai/embed
import random
from functools import lru_cache
from threading import Lock

from fastapi import APIRouter
from pydantic import BaseModel

from app.common import MOCK_MODE, AiError, ok

router = APIRouter()
MODEL_NAME = "intfloat/multilingual-e5-small"
_model_lock = Lock()


@lru_cache(maxsize=1)
def _load_model():
    # Mock 모드에서는 모델과 관련 라이브러리를 불러오지 않는다.
    from sentence_transformers import SentenceTransformer

    return SentenceTransformer(MODEL_NAME, device="cpu")


class EmbedRequest(BaseModel):
    postId: int
    title: str
    description: str
    tags: list[str] = []


@router.post("/ai/embed")
def embed_post(req: EmbedRequest):
    text = f"{req.title} {req.description} {' '.join(req.tags)}"
    if MOCK_MODE:
        # 예시 벡터: 같은 글이면 항상 같은 값이 나오도록 글 내용으로 숫자를 만듦
        rng = random.Random(text)
        vector = [round(rng.uniform(-1, 1), 4) for _ in range(8)]
        return ok({"postId": req.postId, "vector": vector})

    try:
        # 첫 요청이 동시에 들어와도 모델을 한 번만 로드한다.
        with _model_lock:
            model = _load_model()
        # 게시글끼리 대등하게 비교하므로 양쪽에 같은 E5 접두어를 사용한다.
        vector = model.encode(
            f"query: {text.strip()}", normalize_embeddings=True
        ).tolist()
    except Exception as exc:
        raise AiError(503, "EMBED_FAILED", "글 벡터를 생성하지 못했습니다.") from exc

    return ok({"postId": req.postId, "vector": vector})
