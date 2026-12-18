# AI 서버 시작점
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app import embed, post_analyze, timetable
from app.common import MOCK_MODE, AiError

app = FastAPI(title="수정마켓 AI 서버")

app.include_router(timetable.router)
app.include_router(embed.router)
app.include_router(post_analyze.router)


@app.get("/health")
def health():
    return {"success": True, "data": {"mockMode": MOCK_MODE}}


@app.exception_handler(AiError)
def handle_ai_error(request: Request, exc: AiError):
    return JSONResponse(
        status_code=exc.status_code,
        content={"success": False, "code": exc.code, "message": exc.message},
    )


@app.exception_handler(RequestValidationError)
def handle_invalid_input(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=400,
        content={"success": False, "code": "INVALID_INPUT", "message": "요청 형식이 올바르지 않습니다."},
    )
