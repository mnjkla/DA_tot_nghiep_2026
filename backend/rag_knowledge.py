"""
Knowledge Base & BM25 Retriever cho hệ thống Hybrid RAG ERP.
Quản lý tri thức phi cấu trúc (Chính sách B2B, Công dụng sản phẩm, Hướng dẫn sử dụng)
và cung cấp bộ tìm kiếm BM25 tối ưu cho tiếng Việt (hỗ trợ cả có dấu và không dấu, bigram).
"""

import math
import re
import unicodedata
from typing import Any, Dict, List, Optional


def _strip_accents(text: str) -> str:
    """Chuyển chuỗi tiếng Việt có dấu thành không dấu để tăng độ phủ tìm kiếm."""
    text = text.replace("đ", "d").replace("Đ", "D")
    nfkd = unicodedata.normalize("NFKD", text)
    return "".join(ch for ch in nfkd if not unicodedata.combining(ch))


def tokenize_vietnamese(text: str) -> List[str]:
    """
    Tách từ cho tiếng Việt:
    - Chuẩn hóa chữ thường, loại bỏ ký tự đặc biệt.
    - Sinh unigram có dấu + không dấu và bigram ghép từ để bắt cụm từ ('đại lý', 'doanh số', 'chiết khấu').
    """
    clean = re.sub(r"[^\w\s]", " ", (text or "").lower(), flags=re.UNICODE)
    words = [w for w in clean.split() if len(w) >= 1]
    if not words:
        return []

    tokens: List[str] = []
    # Unigrams (có dấu)
    tokens.extend(words)
    # Bigrams (có dấu) giúp phân biệt cụm từ ngữ nghĩa
    for i in range(len(words) - 1):
        tokens.append(f"{words[i]}_{words[i + 1]}")

    # Unigrams + Bigrams (không dấu) để hỗ trợ người dùng gõ không dấu
    no_accent_words = [_strip_accents(w) for w in words]
    for w_orig, w_na in zip(words, no_accent_words):
        if w_na != w_orig:
            tokens.append(w_na)
    for i in range(len(no_accent_words) - 1):
        bg_na = f"{no_accent_words[i]}_{no_accent_words[i + 1]}"
        bg_orig = f"{words[i]}_{words[i + 1]}"
        if bg_na != bg_orig:
            tokens.append(bg_na)

    return tokens


KNOWLEDGE_DOCUMENTS: List[Dict[str, Any]] = [
    {
        "doc_id": "b2b_moq_discount",
        "category": "B2B_POLICY",
        "title": "Chiết Khấu Mua Sỉ Theo MOQ Thùng",
        "sources": ["price_policies", "customers"],
        "keywords": "chiết khấu mua sỉ moq thùng giá sỉ hóa đơn 10% 18%",
        "content": (
            "**Chiết Khấu Mua Sỉ Theo MOQ Thùng:** Khách hàng mua nguyên thùng "
            "(24 lọ yến, 12 lốc chai, 48 lon nước yến) được áp dụng giá sỉ giảm từ "
            "**10% – 18%** trực tiếp trên hóa đơn."
        ),
    },
    {
        "doc_id": "b2b_vip_agent",
        "category": "B2B_POLICY",
        "title": "Chính Sách Đại Lý Chính Thức (Agent VIP) & Công Nợ Gối Đầu",
        "sources": ["price_policies", "customers"],
        "keywords": "đại lý chính thức agent vip bảng giá vip 22% hạn mức công nợ gối đầu 30 ngày tín dụng",
        "content": (
            "**Đại Lý Chính Thức (Agent VIP):** Hưởng bảng giá VIP cao nhất "
            "(giảm đến **22%**), được cấp hạn mức công nợ gối đầu 30 ngày "
            "(tối đa 50 - 300 triệu đồng tùy hạn mức tín dụng)."
        ),
    },
    {
        "doc_id": "b2b_shipping_return",
        "category": "B2B_POLICY",
        "title": "Chính Sách Giao Hàng & Đổi Trả Đại Lý B2B",
        "sources": ["price_policies", "customers"],
        "keywords": "chính sách giao hàng miễn phí vận chuyển đổi trả bảo hành tem niêm phong 2 thùng",
        "content": (
            "**Chính Sách Giao Hàng:** Miễn phí vận chuyển toàn quốc cho đơn sỉ từ 2 thùng trở lên, "
            "đổi trả 1-1 trong 7 ngày nếu lỗi tem niêm phong nhà máy."
        ),
    },
    {
        "doc_id": "health_yen_lo",
        "category": "PRODUCT_HEALTH",
        "title": "Yến Lọ Chưng Đường Phèn (70ml)",
        "sources": ["products"],
        "keywords": "công dụng tác dụng sức khỏe cách dùng uống lúc nào yến lọ chưng đường phèn 70ml bổ phế khí",
        "content": (
            "**Yến Lọ Chưng Đường Phèn (70ml):** Bổ phế khí, tái tạo sức đề kháng, "
            "phục hồi thể lực sau ốm dậy. Dùng tốt nhất lúc sáng sớm trước khi ăn hoặc tối trước khi ngủ 30 phút."
        ),
    },
    {
        "doc_id": "health_yen_chai",
        "category": "PRODUCT_HEALTH",
        "title": "Yến Chai Nguyên Chất (150ml)",
        "sources": ["products"],
        "keywords": "công dụng tác dụng sức khỏe yến chai nguyên chất 150ml collagen chống lão hóa làm đẹp da",
        "content": (
            "**Yến Chai Nguyên Chất (150ml):** Đậm đặc 18% tổ yến tươi, giàu collagen tự nhiên "
            "giúp chống lão hóa, da dẻ hồng hào."
        ),
    },
    {
        "doc_id": "health_yen_lon",
        "category": "PRODUCT_HEALTH",
        "title": "Nước Yến Lon (190ml)",
        "sources": ["products"],
        "keywords": "công dụng nước yến lon 190ml giải khát thanh nhiệt uống lạnh thể thao",
        "content": (
            "**Nước Yến Lon (190ml):** Giải khát thanh nhiệt, tiện lợi uống lạnh sau khi chơi thể thao "
            "hoặc làm việc ngoài trời."
        ),
    },
    {
        "doc_id": "health_chao_yen",
        "category": "PRODUCT_HEALTH",
        "title": "Cháo Yến Thịt Bằm (50g)",
        "sources": ["products"],
        "keywords": "công dụng cách dùng cháo yến thịt bằm 50g gạo st25 bữa sáng vi chất",
        "content": (
            "**Cháo Yến Thịt Bằm (50g):** Gạo ST25 thăng hoa kết hợp yến sào thật, "
            "chỉ cần 3 phút nước sôi là có bữa sáng ấm bụng đầy đủ vi chất."
        ),
    },
    {
        "doc_id": "health_cafe",
        "category": "PRODUCT_HEALTH",
        "title": "Cà Phê Phin Giấy Cầu Đất (15g)",
        "sources": ["products"],
        "keywords": "công dụng cách dùng pha cà phê phin giấy cầu đất 15g arabica robusta rang mộc",
        "content": (
            "**Cà Phê Phin Giấy Cầu Đất (15g):** 100% hạt Arabica & Robusta rang mộc, "
            "ủ 30 giây với nước 92°C cho hương thơm nồng nàn không say bốc."
        ),
    },
]


class BM25KnowledgeRetriever:
    """Bộ truy xuất tài liệu tri thức dùng thuật toán BM25Okapi thuần Python."""

    def __init__(self, documents: Optional[List[Dict[str, Any]]] = None, k1: float = 1.5, b: float = 0.75):
        self.documents = documents or KNOWLEDGE_DOCUMENTS
        self.k1 = k1
        self.b = b
        self._doc_tokens: List[List[str]] = []
        self._doc_freqs: List[Dict[str, int]] = []
        self._idf: Dict[str, float] = {}
        self._avgdl: float = 0.0
        self._build_index()

    def _build_index(self) -> None:
        df: Dict[str, int] = {}
        total_len = 0
        for doc in self.documents:
            full_text = f"{doc['title']} {doc.get('keywords', '')} {doc['content']}"
            tokens = tokenize_vietnamese(full_text)
            self._doc_tokens.append(tokens)
            total_len += len(tokens)

            tf: Dict[str, int] = {}
            for tok in tokens:
                tf[tok] = tf.get(tok, 0) + 1
            self._doc_freqs.append(tf)

            for tok in tf.keys():
                df[tok] = df.get(tok, 0) + 1

        n_docs = len(self.documents)
        self._avgdl = total_len / n_docs if n_docs > 0 else 1.0
        for tok, freq in df.items():
            # Công thức IDF chuẩn BM25Okapi
            self._idf[tok] = math.log((n_docs - freq + 0.5) / (freq + 0.5) + 1.0)

    def _score_doc(self, query_tokens: List[str], idx: int) -> float:
        tf_map = self._doc_freqs[idx]
        doc_len = len(self._doc_tokens[idx]) or 1
        score = 0.0
        for tok in query_tokens:
            if tok not in tf_map:
                continue
            tf = tf_map[tok]
            idf = self._idf.get(tok, 0.0)
            denom = tf + self.k1 * (1.0 - self.b + self.b * doc_len / self._avgdl)
            score += idf * (tf * (self.k1 + 1.0)) / denom
        return score

    def search(
        self,
        query: str,
        category: Optional[str] = None,
        top_k: int = 5,
        min_score: float = 0.3,
    ) -> List[Dict[str, Any]]:
        """Tìm kiếm top_k tài liệu khớp nhất với câu hỏi."""
        q_tokens = tokenize_vietnamese(query)
        if not q_tokens:
            return []

        results: List[Dict[str, Any]] = []
        for idx, doc in enumerate(self.documents):
            if category and doc.get("category") != category:
                continue
            score = self._score_doc(q_tokens, idx)
            if score >= min_score:
                results.append({**doc, "score": round(score, 4)})

        results.sort(key=lambda x: x["score"], reverse=True)
        return results[:top_k]

    def get_by_category(self, category: str) -> List[Dict[str, Any]]:
        """Lấy toàn bộ chunk thuộc một nhóm tài liệu."""
        return [doc for doc in self.documents if doc.get("category") == category]


knowledge_retriever = BM25KnowledgeRetriever()
