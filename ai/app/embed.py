# 유사 글 매칭용 글 벡터: POST /ai/embed
import random
import re
from functools import lru_cache
from threading import Lock

from fastapi import APIRouter
from pydantic import BaseModel

from app.common import MOCK_MODE, AiError, ok

router = APIRouter()
MODEL_NAME = "intfloat/multilingual-e5-small"
_model_lock = Lock()
# 같은 의미를 가진 표현을 하나로 통일
ALIASES = {
    # 대학생활 및 학과
    "컴공": "컴퓨터공학과",
    "에아융": "ai융합학부",
    "서디공": "서비스디자인공학과",
    "융보공": "융합보안공학과",
    "공교":"공통교양",
    "핵교":"핵심교양",
    # 교재 및 언어 및 자격증
    "python": "파이썬",
    "java": "자바",
    "javascript": "자바스크립트",
    "toeic": "토익",
    "컴활": "컴퓨터활용능력",
    # 전자기기
    "ipad": "아이패드",
    "iphone": "아이폰",
    "airpods": "에어팟",
    "macbook": "맥북",
    "갤탭": "갤럭시탭",
    "아이패드 에어5": "아이패드 에어 5세대",
    "에어팟 프로2": "에어팟 프로 2세대",
    "애플펜슬2": "애플펜슬 2세대",
    # 생활용품
    "전자렌지": "전자레인지",
}
def normalize_text(text: str) -> str:
    """게시글의 표현과 공백을 통일한다."""
    text = text.lower()
    text = re.sub(r"\s+", " ", text).strip()

    for original, normalized in ALIASES.items():
        pattern = rf"(?<!\w){re.escape(original)}(?!\w)"
        text = re.sub(pattern, normalized, text)

    return text

def build_embedding_text(
    title: str,
    description: str,
    tags: list[str]
) -> str:
    """게시글 제목을 중심으로 임베딩 입력 문장을 구성한다."""

    # 상품명 및 교내 용어 정규화
    original_title = normalize_text(title)
    title = normalize_text(title)

    # 제목 끝의 거래 관련 표현 제거
    title = re.sub(
        r"\s*(판매합니다|판매|팝니다|팔아요|삽니다|구합니다|구해요|구함)$",
        "",
        title
    ).strip()

    # 제목이 짧으면 설명과 태그로 정보 보완
    if len(title.replace(" ", "")) < 4:
        text = f"{title} {description} {' '.join(tags)}"
        return normalize_text(text) or original_title

    return title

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
        text = build_embedding_text(
            req.title,
            req.description,
            req.tags
        )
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
