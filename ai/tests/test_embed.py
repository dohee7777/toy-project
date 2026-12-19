import math
import unittest
from unittest.mock import patch

from app.embed import EmbedRequest, embed_post, normalize_text,build_embedding_text
class TestNormalizeText(unittest.TestCase):

    def test_department(self):
        self.assertEqual(
            normalize_text("컴공 과잠 판매"),
            "컴퓨터공학과 과잠 판매"
        )

    def test_school_alias(self):
        self.assertEqual(
            normalize_text("서디공 전공책"),
            "서비스디자인공학과 전공책"
        )

    def test_english(self):
        self.assertEqual(
            normalize_text("Python 전공책"),
            "파이썬 전공책"
        )

    def test_product(self):
        self.assertEqual(
            normalize_text("갤탭 S9 판매합니다"),
            "갤럭시탭 s9 판매합니다"
        )

    def test_whitespace(self):
        self.assertEqual(
            normalize_text("  컴공    과잠   "),
            "컴퓨터공학과 과잠"
        )

    def test_unchanged_text(self):
        self.assertEqual(
            normalize_text("생활용품 판매합니다"),
            "생활용품 판매합니다"
        )




@patch("app.embed.MOCK_MODE", False)
class TestEmbedding(unittest.TestCase):

    def vector(self, title):
        req = EmbedRequest(
            postId=1,
            title=title,
            description="",
            tags=[]
        )

        result = embed_post(req)

        self.assertTrue(result["success"])
        self.assertEqual(result["data"]["postId"], 1)

        return result["data"]["vector"]

    def test_vector(self):
        v = self.vector("파이썬 교재 판매")

        self.assertEqual(len(v), 384)
        self.assertAlmostEqual(math.hypot(*v), 1.0, places=5)

    def test_similarity(self):
        a = self.vector("파이썬 교재 판매")
        b = self.vector("Python 교재 구해요")
        c = self.vector("아이패드 충전기 구해요")

        score_ab = sum(x * y for x, y in zip(a, b))
        score_ac = sum(x * y for x, y in zip(a, c))

        self.assertGreater(score_ab, score_ac)
        
        
class TestEmbeddingText(unittest.TestCase):
    def test_remove_trade_expression(self):
        self.assertEqual(
            build_embedding_text(
                "맥북 에어 M2 판매",
                "충전기 포함",
                ["노트북"]
            ),
            "맥북 에어 m2"
        )

    def test_short_title(self):
        self.assertEqual(
            build_embedding_text(
                "전공책 판매",
                "자료구조 교재입니다",
                ["교재"]
            ),
            "전공책 자료구조 교재입니다 교재"
        )

    def test_department_alias(self):
        self.assertEqual(
            build_embedding_text(
                "컴공 과잠 구해요",
                "",
                []
            ),
            "컴퓨터공학과 과잠"
        )

    def test_empty_after_preprocessing(self):
        self.assertEqual(
            build_embedding_text("판매", "", []),
            "판매"
        )
if __name__ == "__main__":
    unittest.main()