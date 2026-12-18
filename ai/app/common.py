# 공통: 설정값, CONTRACT 0장 응답 형식
import os

from dotenv import load_dotenv

load_dotenv()

MOCK_MODE = os.getenv("MOCK_MODE", "true").lower() == "true"
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")
GEMINI_POST_MODEL = os.getenv(
    "GEMINI_POST_MODEL", "gemini-3.1-flash-lite"
)
# CONTRACT 1장 정해진 값
CATEGORIES = ["BOOK", "CLOTHES", "ELECTRONICS", "LIVING", "ONLINE", "ETC"]
PROHIBITED_TYPES = [
    "CONTACT_LENS",
    "SCALPED_TICKET",
    "COUNTERFEIT",
    "MEDICINE_MEDICAL",
    "COSMETIC_PORTION",
    "ONLINE_BANNED",
    "MONEY_LENDING",
]


def ok(data):
    """성공 응답: { success: true, data: {...} }"""
    return {"success": True, "data": data}


class AiError(Exception):
    """오류 응답: { success: false, code, message }"""

    def __init__(self, status_code: int, code: str, message: str):
        self.status_code = status_code
        self.code = code
        self.message = message
