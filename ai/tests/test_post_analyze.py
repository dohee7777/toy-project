import json
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app
from app import post_analyze as api


class TestPostAnalyze(unittest.TestCase):
    def setUp(self):
        self.http = TestClient(app)
        self.addCleanup(self.http.close)

        self.enterContext(patch.object(api, "MOCK_MODE", False))
        self.enterContext(patch.object(api, "GEMINI_API_KEY", "test"))

        client = self.enterContext(patch.object(api.genai, "Client"))
        self.generate = (
            client.return_value.__enter__.return_value.models.generate_content
        )

        self.item = {
            "category": "BOOK",
            "tags": ["#교재", "전공", "수학"],
            "prohibited": False,
            "prohibitedType": None,
            "reason": None,
        }

    def request(self, **changes):
        self.generate.return_value.text = json.dumps(self.item | changes)

        return self.http.post(
            "/ai/post-analyze",
            json={
                "title": "판매",
                "description": "미개봉"
            }
        )

    # 정상 게시글 응답 검사
    def test_normal(self):
        r = self.request()

        self.assertEqual(r.status_code, 200)
        self.assertEqual(
            r.json()["data"]["tags"],
            ["교재", "전공", "수학"]
        )
        self.generate.assert_called_once()

    # 금지 품목 응답 검사
    def test_prohibited(self):
        r = self.request(
            category="ETC",
            prohibited=True,
            prohibitedType="CONTACT_LENS",
            reason="콘택트렌즈 거래 금지",
            tags=["렌즈", "컬러", "미개봉"]
        )

        self.assertEqual(
            r.json()["data"]["prohibitedType"],
            "CONTACT_LENS"
        )

    # 잘못된 AI 응답 검사
    def test_invalid_result(self):
        for case in [
            {"category": "BAD"},
            {"tags": ["a", "b"]},
            {"tags": ["a", "#a", "b"]},
            {"prohibited": True},
        ]:
            with self.subTest(case=case):
                r = self.request(**case)

                self.assertEqual(r.status_code, 502)
                self.assertEqual(r.json()["code"], "AI_ERROR")

    # Gemini 응답 시간 초과 검사
    def test_timeout(self):
        self.generate.side_effect = TimeoutError()

        r = self.request()

        self.assertEqual(r.status_code, 502)
        self.assertFalse(r.json()["success"])


if __name__ == "__main__":
    unittest.main()