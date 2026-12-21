import os
import re
import json
import time
import threading
import urllib.request
import urllib.error
from collections import deque
from datetime import datetime
from typing import Optional, Dict, Any, List, Tuple

try:
    from rag_knowledge import knowledge_retriever, _strip_accents
except ImportError:
    from backend.rag_knowledge import knowledge_retriever, _strip_accents

# Load environment variable or config
_CONFIG_FILE = os.path.join(os.path.dirname(__file__), ".ai_config.json")
DEFAULT_GEMINI_MODEL = "gemini-3.1-flash-lite"
DEPRECATED_MODEL_FALLBACKS = {
    "gemini-1.5-flash": "gemini-3.1-flash-lite",
    "gemini-1.5-pro": "gemini-pro-latest",
    "gemini-2.0-flash": "gemini-3.1-flash-lite",
    "gemini-2.5-flash": "gemini-3.1-flash-lite",
}


def _resolve_runtime_model(model_name: Optional[str]) -> str:
    """Ánh xạ các model Gemini cũ đã ngừng phục vụ sang model v1beta đang hoạt động."""
    raw = (model_name or DEFAULT_GEMINI_MODEL).strip() or DEFAULT_GEMINI_MODEL
    return DEPRECATED_MODEL_FALLBACKS.get(raw, raw)


def _load_stored_config() -> dict:
    default_cfg = {
        "api_key": os.getenv("GEMINI_API_KEY", ""),
        "model": DEFAULT_GEMINI_MODEL,
        "temperature": 0.3,
    }
    if os.path.isfile(_CONFIG_FILE):
        try:
            with open(_CONFIG_FILE, "r", encoding="utf-8") as f:
                saved = json.load(f)
                default_cfg.update(saved)
        except Exception:
            pass
    default_cfg["model"] = _resolve_runtime_model(default_cfg.get("model"))
    return default_cfg


_AI_CONFIG = _load_stored_config()


def get_gemini_config() -> dict:
    has_key = bool(_AI_CONFIG.get("api_key", "").strip())
    key_str = _AI_CONFIG.get("api_key", "").strip()
    masked_key = f"{key_str[:6]}...{key_str[-4:]}" if len(key_str) > 10 else ("***" if key_str else "")
    return {
        "gemini_configured": has_key,
        "active_model": _AI_CONFIG.get("model", DEFAULT_GEMINI_MODEL),
        "runtime_model": _resolve_runtime_model(_AI_CONFIG.get("model")),
        "masked_key": masked_key,
        "engine_mode": "GEMINI_CLOUD_AI" if has_key else "HYBRID_RAG_LOCAL",
    }


def update_gemini_config(api_key: str, model: str = DEFAULT_GEMINI_MODEL) -> dict:
    _AI_CONFIG["api_key"] = (api_key or "").strip()
    _AI_CONFIG["model"] = (model or DEFAULT_GEMINI_MODEL).strip() or DEFAULT_GEMINI_MODEL
    try:
        with open(_CONFIG_FILE, "w", encoding="utf-8") as f:
            json.dump(_AI_CONFIG, f, ensure_ascii=False, indent=2)
    except Exception as e:
        print(f"Failed to persist AI config: {e}")
    return get_gemini_config()


def _post_gemini(payload: Dict[str, Any], timeout: float = 10.0) -> Optional[Dict[str, Any]]:
    """Gửi HTTP POST tới Google Gemini generateContent API."""
    api_key = _AI_CONFIG.get("api_key", "").strip()
    if not api_key:
        return None
    model = _resolve_runtime_model(_AI_CONFIG.get("model"))
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"

    try:
        req_data = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(
            url,
            data=req_data,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            if resp.status == 200:
                return json.loads(resp.read().decode("utf-8"))
    except Exception as e:
        print(f"[Gemini RAG Service] API call failed: {e}. Falling back to Hybrid Local RAG.")
    return None


def call_gemini_api(prompt: str, system_instruction: str = "") -> Optional[str]:
    """Gọi Gemini API dạng text thuần (tương thích ngược cho Storefront Sales Chat)."""
    payload: Dict[str, Any] = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": float(_AI_CONFIG.get("temperature", 0.3)),
            "maxOutputTokens": 1024,
        },
    }
    if system_instruction:
        payload["system_instruction"] = {"parts": [{"text": system_instruction}]}

    body = _post_gemini(payload, timeout=8.0)
    if not body:
        return None
    candidates = body.get("candidates", [])
    if candidates:
        parts = candidates[0].get("content", {}).get("parts", [])
        if parts and "text" in parts[0]:
            return parts[0]["text"].strip()
    return None


# =============================================================================
# MA TRẬN PHÂN QUYỀN TRUY VẤN AI RAG THEO ROLE (RBAC POLICIES & GUARDRAILS)
# =============================================================================
ROLE_POLICIES = {
    "ADMIN": {
        "title": "Quản Trị Viên",
        "description": "Toàn quyền quản trị và tra cứu mọi dữ liệu",
        "allowed": ["FINANCE", "INVENTORY", "MATERIALS", "PRODUCTION", "BOM", "CUSTOMERS", "PRODUCTS"],
        "forbidden": [],
    },
    "GIAM_DOC": {
        "title": "Giám Đốc",
        "description": "Xem báo cáo doanh thu, đơn hàng, kho, sản xuất và khách hàng (không bao gồm lợi nhuận & giá vốn)",
        "allowed": ["FINANCE", "INVENTORY", "MATERIALS", "PRODUCTION", "BOM", "CUSTOMERS", "PRODUCTS"],
        "forbidden": [
            (
                "Lợi nhuận & Giá vốn tài chính",
                ["lợi nhuận", "lãi ròng", "lãi gộp", "biên lợi nhuận", "lãi", "lỗ", "giá vốn", "profit"],
                "Kế toán trưởng / Quản trị viên (ADMIN)",
            ),
        ],
    },
    "QUAN_LY_KHO": {
        "title": "Quản Lý Kho",
        "description": "Chỉ tra cứu Tồn kho thành phẩm, Tồn kho NVL và Nhập/Xuất",
        "allowed": ["INVENTORY", "MATERIALS", "PRODUCTS"],
        "forbidden": [
            ("Doanh thu & Lợi nhuận tài chính", ["doanh thu", "lợi nhuận", "doanh số", "tiền bán", "tài chính", "thu nhập", "lãi", "lỗ", "chi phí tổng"], "Ban Giám Đốc"),
            ("Công nợ khách hàng & đại lý", ["công nợ", "nợ của khách", "nợ đại lý", "dư nợ", "hạn mức tín dụng", "credit limit"], "Bộ phận Kế toán / Phân phối"),
            ("Bí quyết định mức sản xuất (BOM)", ["định mức", "bom", "công thức sản xuất", "tỷ lệ phối trộn", "công thức bí mật"], "Quản đốc Sản xuất"),
        ],
    },
    "QUAN_DOC_SAN_XUAT": {
        "title": "Quản Đốc Sản Xuất",
        "description": "Chỉ tra cứu Lệnh sản xuất, Định mức BOM, Xưởng và NVL tiêu hao",
        "allowed": ["PRODUCTION", "BOM", "MATERIALS", "PRODUCTS"],
        "forbidden": [
            ("Doanh thu & Lợi nhuận tài chính", ["doanh thu", "lợi nhuận", "doanh số", "tiền bán", "tài chính", "thu nhập", "giá bán sỉ", "giá bán"], "Ban Giám Đốc"),
            ("Công nợ & Hồ sơ đại lý", ["công nợ", "nợ đại lý", "danh sách đại lý", "dư nợ", "hạn mức tín dụng"], "Bộ phận Phân phối"),
        ],
    },
    "QUAN_LY_PHAN_PHOI": {
        "title": "Quản Lý Phân Phối",
        "description": "Chỉ tra cứu Đơn hàng, Tồn kho bán và Công nợ đại lý phụ trách",
        "allowed": ["INVENTORY", "CUSTOMERS", "PRODUCTS"],
        "forbidden": [
            ("Bí quyết công thức định mức BOM", ["định mức", "bom", "công thức sản xuất", "tỷ lệ phối trộn", "cách nấu", "quy trình pha"], "Quản đốc Sản xuất"),
            ("Chi phí giá vốn & Báo cáo sản xuất chi tiết", ["giá vốn", "chi phí sản xuất", "lương công nhân", "tỷ lệ hao hụt", "chi phí nguyên liệu"], "Quản đốc SX / Kế toán trưởng"),
        ],
    },
    "DAI_LY": {
        "title": "Đại Lý / Khách Hàng",
        "description": "Chỉ tra cứu Sản phẩm, Giá sỉ thùng, Công dụng và Đơn hàng cá nhân",
        "allowed": ["PRODUCTS"],
        "forbidden": [
            ("Doanh thu & Tài chính nội bộ", ["doanh thu", "lợi nhuận", "doanh số", "tài chính", "thu nhập", "báo cáo tài chính", "lãi"], "Ban Giám Đốc"),
            ("Tồn kho tổng & Kho nguyên vật liệu nhà máy", ["tồn kho tổng", "tồn kho toàn hệ thống", "tồn kho nvl", "kho nguyên vật liệu", "kho nvl", "nhập nguyên liệu", "tồn tổ yến thô"], "Bộ phận Kho"),
            ("Kế hoạch sản xuất & Định mức công thức", ["lệnh sản xuất", "kế hoạch sản xuất", "định mức", "bom", "công thức sản xuất", "công thức định mức"], "Bộ phận Sản xuất"),
            ("Dữ liệu và công nợ của đại lý khác", ["đại lý khác", "danh sách đại lý", "công nợ của ai", "danh bạ khách hàng"], "Quản trị viên"),
        ],
    },
}


def check_role_guardrails(role: str, question: str) -> Optional[Dict[str, Any]]:
    """
    Kiểm tra câu hỏi của người dùng có vi phạm phạm vi thẩm quyền của Role hay không.
    Nếu vi phạm, trả về câu từ chối chuẩn mực và lịch sự.
    """
    role = (role or "DAI_LY").upper()
    policy = ROLE_POLICIES.get(role, ROLE_POLICIES["DAI_LY"])
    q_lower = question.lower().strip()
    q_no_accent = _strip_accents(q_lower)

    for topic_name, keywords, contact_dept in policy["forbidden"]:
        matched = False
        for k in keywords:
            if k in q_lower:
                matched = True
                break
            # Chỉ khớp không dấu với từ/cụm từ đủ dài (>= 4 ký tự) để tránh nhầm 'lỗ' -> 'lo' trong 'yến lọ'
            k_na = _strip_accents(k)
            if len(k_na) >= 4 and k_na in q_no_accent:
                matched = True
                break
        if matched:
            role_title = policy["title"]
            message = (
                f"🛡️ **Thông Báo Phân Quyền AI (RBAC Security Guardrail):**\n\n"
                f"Rất tiếc, tài khoản vai trò **[{role_title}]** không có thẩm quyền truy vấn thông tin **[{topic_name}]**.\n\n"
                f"📌 *Để đảm bảo an toàn và bảo mật dữ liệu doanh nghiệp, vui lòng liên hệ **{contact_dept}** để được hỗ trợ số liệu này.*"
            )
            return {
                "answer": message,
                "sources": ["rbac_guardrail"],
                "model_used": "RBAC Security Guardrail",
                "denied": True,
                "denied_topic": topic_name,
            }
    return None


# =============================================================================
# DYNAMIC SQL RETRIEVERS (TRUY XUẤT ĐỘNG TỪ CSDL ERP CÓ KIỂM SOÁT RBAC)
# =============================================================================

def retrieve_finished_goods(db) -> List[Dict[str, Any]]:
    """Truy xuất tồn kho thành phẩm thực tế theo từng sản phẩm."""
    return db.query("""
        SELECT p.product_name, p.product_code,
               COALESCE(SUM(fg.quantity_in_stock), 0) AS total_qty,
               p.unit, p.selling_price
        FROM products p
        LEFT JOIN finished_goods_inventory fg ON p.product_id = fg.product_id
        WHERE p.status = 'ACTIVE'
        GROUP BY p.product_id, p.product_name, p.product_code, p.unit, p.selling_price
        ORDER BY p.product_id
    """)


def retrieve_materials(db) -> List[Dict[str, Any]]:
    """Truy xuất tồn kho nguyên vật liệu thời gian thực."""
    return db.query("""
        SELECT material_name, material_code, current_stock, unit, unit_cost
        FROM materials
        ORDER BY material_id
    """)


def retrieve_production_orders(db) -> List[Dict[str, Any]]:
    """Truy xuất các lệnh sản xuất đang mở/đang chạy."""
    return db.query("""
        SELECT po.order_code, p.product_name, po.target_quantity, po.status
        FROM production_orders po
        JOIN products p ON po.product_id = p.product_id
        WHERE po.status IN ('IN_PROGRESS', 'PENDING_APPROVAL', 'PENDING', 'MATERIALS_APPROVED', 'PENDING_WAREHOUSE_RECEIPT')
        ORDER BY po.order_code DESC
    """)


def retrieve_sales_summary(db, include_profit: bool = False) -> Dict[str, Any]:
    """Truy xuất tổng quan doanh thu thực tế từ bảng sales_orders (kèm lợi nhuận ròng ước tính nếu có quyền)."""
    completed = db.query("""
        SELECT COUNT(*) AS cnt, COALESCE(SUM(final_amount), 0) AS total_rev
        FROM sales_orders
        WHERE status = 'COMPLETED'
    """)
    settled = db.query("""
        SELECT COUNT(*) AS cnt, COALESCE(SUM(final_amount), 0) AS total_rev
        FROM sales_orders
        WHERE status IN ('COMPLETED', 'DELIVERED')
    """)
    all_active = db.query("""
        SELECT COUNT(*) AS cnt, COALESCE(SUM(final_amount), 0) AS total_rev
        FROM sales_orders
        WHERE status != 'CANCELLED'
    """)
    comp_row = completed[0] if completed else {"cnt": 0, "total_rev": 0}
    set_row = settled[0] if settled else {"cnt": 0, "total_rev": 0}
    act_row = all_active[0] if all_active else {"cnt": 0, "total_rev": 0}
    settled_rev = float(set_row.get("total_rev") or 0)
    res: Dict[str, Any] = {
        "completed_orders": int(comp_row.get("cnt") or 0),
        "completed_revenue": float(comp_row.get("total_rev") or 0),
        "settled_orders": int(set_row.get("cnt") or 0),
        "settled_revenue": settled_rev,
        "active_orders": int(act_row.get("cnt") or 0),
        "active_revenue": float(act_row.get("total_rev") or 0),
    }
    if include_profit:
        res["estimated_net_profit"] = round(settled_rev * 0.27, 0)
        res["profit_margin_note"] = "Lợi nhuận ròng ước tính ~27% doanh thu sau COGS & chi phí vận hành (đồng bộ Dashboard)."
    return res


def retrieve_monthly_sales_summary(
    db,
    year: Optional[int] = None,
    month: Optional[int] = None,
    up_to_month: Optional[int] = None,
    recent_months: Optional[int] = None,
    from_month: Optional[int] = None,
    include_profit: bool = False,
) -> Dict[str, Any]:
    """
    Truy xuất doanh thu theo từng tháng và lũy kế tới tháng X từ bảng sales_orders.
    Lọc theo status IN ('COMPLETED', 'DELIVERED') để đồng nhất với Dashboard.
    """
    target_year = int(year or datetime.now().year)
    is_pg = (getattr(db, "mode", "SQLITE") == "POSTGRESQL")
    ym_expr = (
        "TO_CHAR(COALESCE(order_date, CURRENT_TIMESTAMP), 'YYYY-MM')"
        if is_pg
        else "strftime('%Y-%m', COALESCE(order_date, CURRENT_TIMESTAMP))"
    )
    yr_expr = (
        "CAST(EXTRACT(YEAR FROM COALESCE(order_date, CURRENT_TIMESTAMP)) AS INTEGER)"
        if is_pg
        else "CAST(strftime('%Y', COALESCE(order_date, CURRENT_TIMESTAMP)) AS INTEGER)"
    )
    avail_rows = db.query(
        f"SELECT DISTINCT {yr_expr} AS yr FROM sales_orders WHERE status IN ('COMPLETED', 'DELIVERED') ORDER BY yr DESC"
    )
    available_years = [int(r["yr"]) for r in avail_rows if r.get("yr") is not None]
    if year is None and available_years and target_year not in available_years:
        target_year = available_years[0]

    rows = db.query(
        f"""
        SELECT {ym_expr} AS ym,
               COUNT(*) AS order_count,
               COALESCE(SUM(final_amount), 0) AS revenue
        FROM sales_orders
        WHERE status IN ('COMPLETED', 'DELIVERED')
          AND {ym_expr} LIKE %s
        GROUP BY {ym_expr}
        ORDER BY ym ASC
        """,
        (f"{target_year:04d}-%",),
    )

    monthly_breakdown: List[Dict[str, Any]] = []
    month_map: Dict[int, Dict[str, Any]] = {}
    for r in rows:
        ym = str(r.get("ym") or "")
        if len(ym) >= 7 and ym[5:7].isdigit():
            m_num = int(ym[5:7])
            rev_val = float(r.get("revenue") or 0.0)
            item = {
                "ym": ym,
                "month": m_num,
                "month_label": f"T{m_num}/{target_year}",
                "order_count": int(r.get("order_count") or 0),
                "revenue": rev_val,
            }
            if include_profit:
                item["net_profit"] = round(rev_val * 0.27, 0)
            monthly_breakdown.append(item)
            month_map[m_num] = item

    year_total_revenue = sum(x["revenue"] for x in monthly_breakdown)
    year_total_orders = sum(x["order_count"] for x in monthly_breakdown)

    result: Dict[str, Any] = {
        "year": target_year,
        "available_years": available_years,
        "monthly_breakdown": monthly_breakdown,
        "year_total_revenue": year_total_revenue,
        "year_total_orders": year_total_orders,
    }
    if include_profit:
        result["year_total_net_profit"] = round(year_total_revenue * 0.27, 0)
        result["profit_margin_note"] = "Lợi nhuận ròng ước tính ~27% doanh thu (đồng bộ Dashboard)."

    if up_to_month is not None:
        m_start = max(1, min(12, int(from_month or 1)))
        m_cap = max(m_start, min(12, int(up_to_month)))
        filtered = [x for x in monthly_breakdown if m_start <= x["month"] <= m_cap]
        cum_rev = sum(x["revenue"] for x in filtered)
        result["from_month"] = m_start
        result["up_to_month"] = m_cap
        result["filtered_breakdown"] = filtered
        result["cumulative_revenue"] = cum_rev
        result["cumulative_orders"] = sum(x["order_count"] for x in filtered)
        if include_profit:
            result["cumulative_net_profit"] = round(cum_rev * 0.27, 0)

    if recent_months is not None:
        n_recent = max(1, min(12, int(recent_months)))
        recent_slice = monthly_breakdown[-n_recent:] if monthly_breakdown else []
        rec_rev = sum(x["revenue"] for x in recent_slice)
        result["recent_months"] = n_recent
        result["recent_breakdown"] = recent_slice
        result["recent_revenue"] = rec_rev
        result["recent_orders"] = sum(x["order_count"] for x in recent_slice)
        if include_profit:
            result["recent_net_profit"] = round(rec_rev * 0.27, 0)

    if month is not None:
        m_single = max(1, min(12, int(month)))
        default_item: Dict[str, Any] = {
            "ym": f"{target_year:04d}-{m_single:02d}",
            "month": m_single,
            "month_label": f"T{m_single}/{target_year}",
            "order_count": 0,
            "revenue": 0.0,
        }
        if include_profit:
            default_item["net_profit"] = 0.0
        m_item = month_map.get(m_single, default_item)
        result["single_month"] = m_item

    return result


def _parse_sales_time_query(question: str) -> Dict[str, Any]:
    """Phân tích câu hỏi doanh thu để nhận diện năm, N tháng gần nhất, khoảng tháng, lũy kế tới tháng X, hoặc từng tháng."""
    q = (question or "").lower().strip()
    q_na = _strip_accents(q)
    now = datetime.now()

    year_match = re.search(r"\b(20\d{2})\b", q_na)
    target_year = int(year_match.group(1)) if year_match else now.year

    # 1. N tháng gần nhất (vd: "3 tháng gần nhất", "6 tháng qua", "3 tháng vừa rồi")
    recent_match = re.search(
        r"\b(\d{1,2})\s*thang\s*(?:gan nhat|qua|vua roi|tro lai day|gan day)\b",
        q_na,
    )
    if recent_match:
        n_val = max(1, min(12, int(recent_match.group(1))))
        return {"mode": "RECENT_MONTHS", "year": target_year, "month": None, "recent_months": n_val, "from_month": None}

    # 2. Khoảng từ tháng A đến/tới tháng B (vd: "từ tháng 8 tới tháng 10")
    range_match = re.search(
        r"\btu\s*(?:thang|t)\s*(\d{1,2})\s*(?:den|toi|-)\s*(?:thang|t)\s*(\d{1,2})\b",
        q_na,
    )
    if range_match:
        m_from = max(1, min(12, int(range_match.group(1))))
        m_to = max(m_from, min(12, int(range_match.group(2))))
        return {"mode": "UP_TO_MONTH", "year": target_year, "month": m_to, "recent_months": None, "from_month": m_from}

    # 3. Lũy kế tới tháng X (vd: "tổng doanh thu tới tháng 10", "đến tháng 10", "từ đầu năm tới t10")
    up_to_match = re.search(
        r"(?:toi|den|tu dau nam.*?(?:toi|den)|luy ke.*?(?:toi|den))\s*(?:thang|t)\s*(\d{1,2})\b",
        q_na,
    )
    if up_to_match:
        m_val = max(1, min(12, int(up_to_match.group(1))))
        return {"mode": "UP_TO_MONTH", "year": target_year, "month": m_val, "recent_months": None, "from_month": 1}

    # 4. Tháng hiện tại ("tháng này")
    if "thang nay" in q_na:
        return {"mode": "SINGLE_MONTH", "year": target_year, "month": now.month, "recent_months": None, "from_month": None}

    # 5. Theo từng tháng / các tháng / cả năm
    if any(k in q_na for k in ["tung thang", "cac thang", "theo thang", "moi thang", "12 thang", "ca nam"]):
        return {"mode": "MONTHLY_BREAKDOWN", "year": target_year, "month": None, "recent_months": None, "from_month": None}

    # 6. Một tháng cụ thể ("tháng 10", "t10")
    single_match = re.search(r"\b(?:thang|t)\s*(\d{1,2})\b", q_na)
    if single_match:
        m_val = max(1, min(12, int(single_match.group(1))))
        return {"mode": "SINGLE_MONTH", "year": target_year, "month": m_val, "recent_months": None, "from_month": None}

    return {"mode": "OVERALL", "year": target_year, "month": None, "recent_months": None, "from_month": None}


# =============================================================================
# CONVERSATION HISTORY CACHE (LƯU 4 CÂU GẦN NHẤT LÀM NGỮ CẢNH)
# =============================================================================
_CHAT_HISTORY_LOCK = threading.Lock()
_CHAT_HISTORY_CACHE: Dict[str, Dict[str, Any]] = {}
_CHAT_HISTORY_MAX_TURNS = 4
_CHAT_HISTORY_TTL_SEC = 1800  # 30 phút


def _get_history_cache_key(user: Optional[dict], role: str) -> str:
    uid = (user or {}).get("user_id") or (user or {}).get("username") or "anon"
    return f"{uid}:{role}"


def get_recent_chat_history(user: Optional[dict], role: str) -> List[Dict[str, Any]]:
    """Lấy tối đa 4 lượt hội thoại gần nhất còn hạn của user+role."""
    key = _get_history_cache_key(user, role)
    now_ts = time.time()
    with _CHAT_HISTORY_LOCK:
        entry = _CHAT_HISTORY_CACHE.get(key)
        if not entry or (now_ts - entry.get("updated_at", 0)) > _CHAT_HISTORY_TTL_SEC:
            if key in _CHAT_HISTORY_CACHE:
                del _CHAT_HISTORY_CACHE[key]
            return []
        return list(entry.get("turns", []))


def append_chat_history(
    user: Optional[dict],
    role: str,
    question: str,
    answer: str,
    time_ctx: Optional[Dict[str, Any]] = None,
) -> None:
    """Lưu thêm 1 lượt hỏi-đáp hợp lệ vào cache (giữ tối đa 4 lượt gần nhất)."""
    key = _get_history_cache_key(user, role)
    now_ts = time.time()
    with _CHAT_HISTORY_LOCK:
        entry = _CHAT_HISTORY_CACHE.get(key)
        if not entry or (now_ts - entry.get("updated_at", 0)) > _CHAT_HISTORY_TTL_SEC:
            turns: deque = deque(maxlen=_CHAT_HISTORY_MAX_TURNS)
        else:
            turns = entry["turns"]
        turns.append({
            "question": question,
            "answer": answer,
            "time_ctx": time_ctx,
            "ts": now_ts,
        })
        _CHAT_HISTORY_CACHE[key] = {"turns": turns, "updated_at": now_ts}


def _resolve_time_query_with_history(question: str, history: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Phân tích ngữ cảnh thời gian cho câu hỏi hiện tại; nếu là câu hỏi nối tiếp
    (vd: 'còn lợi nhuận ròng thì sao?', 'thế còn doanh thu?') thì kế thừa time_ctx gần nhất.
    """
    parsed = _parse_sales_time_query(question)
    if parsed["mode"] != "OVERALL" or not history:
        return parsed

    q_na = _strip_accents((question or "").lower().strip())
    is_followup = (
        any(k in q_na for k in ["con ", "the con", "vay ", "thang do", "giai doan do", "khoang do", "luc do", "thi sao"])
        or (len(q_na.split()) <= 7 and not any(k in q_na for k in ["tong quan", "tat ca", "toan bo", "hien tai"]))
    )
    if not is_followup:
        return parsed

    for prev in reversed(history):
        prev_t = prev.get("time_ctx")
        if prev_t and prev_t.get("mode") != "OVERALL":
            return {**prev_t, "inherited_from_history": True}
    return parsed


def retrieve_top_dealers(db, limit: int = 5) -> List[Dict[str, Any]]:
    """Truy xuất bảng xếp hạng đại lý/khách hàng theo doanh số thực tế."""
    safe_limit = max(1, min(int(limit), 20))
    return db.query(f"""
        SELECT c.customer_id, c.customer_code, c.customer_name, c.customer_type, c.region,
               COUNT(so.sales_order_id) AS order_count,
               COALESCE(SUM(so.final_amount), 0) AS total_sales,
               COALESCE(c.current_debt, 0) AS current_debt
        FROM customers c
        LEFT JOIN sales_orders so
               ON c.customer_id = so.customer_id AND so.status != 'CANCELLED'
        GROUP BY c.customer_id, c.customer_code, c.customer_name, c.customer_type, c.region, c.current_debt
        ORDER BY total_sales DESC, order_count DESC, c.customer_id ASC
        LIMIT {safe_limit}
    """)


def retrieve_dealer_debts(db, limit: int = 10) -> List[Dict[str, Any]]:
    """Truy xuất tình hình công nợ và hạn mức tín dụng của đại lý/khách hàng."""
    safe_limit = max(1, min(int(limit), 30))
    return db.query(f"""
        SELECT customer_code, customer_name, customer_type, region,
               COALESCE(current_debt, 0) AS current_debt,
               COALESCE(credit_limit, 0) AS credit_limit
        FROM customers
        ORDER BY current_debt DESC, customer_id ASC
        LIMIT {safe_limit}
    """)


def retrieve_top_products(db, limit: int = 5) -> List[Dict[str, Any]]:
    """Truy xuất top sản phẩm bán chạy dựa trên sales_order_details thực tế."""
    safe_limit = max(1, min(int(limit), 20))
    return db.query(f"""
        SELECT p.product_id, p.product_code, p.product_name, p.unit,
               COALESCE(SUM(sod.quantity), 0) AS total_sold_qty,
               COALESCE(SUM(sod.quantity * sod.unit_price), 0) AS total_product_revenue
        FROM products p
        LEFT JOIN sales_order_details sod ON p.product_id = sod.product_id
        LEFT JOIN sales_orders so ON sod.sales_order_id = so.sales_order_id AND so.status != 'CANCELLED'
        WHERE p.status = 'ACTIVE'
        GROUP BY p.product_id, p.product_code, p.product_name, p.unit
        ORDER BY total_sold_qty DESC, total_product_revenue DESC, p.product_id ASC
        LIMIT {safe_limit}
    """)


def retrieve_bom_recipes(db, limit: int = 12) -> List[Dict[str, Any]]:
    """Truy xuất định mức nguyên vật liệu sản xuất (BOM)."""
    safe_limit = max(1, min(int(limit), 30))
    return db.query(f"""
        SELECT p.product_name, m.material_name, b.quantity_required, b.unit
        FROM bill_of_materials b
        JOIN products p ON b.product_id = p.product_id
        JOIN materials m ON b.material_id = m.material_id
        LIMIT {safe_limit}
    """)


def build_erp_live_context(db, role: str = "GIAM_DOC") -> Dict[str, Any]:
    """Trích xuất dữ liệu CSDL thời gian thực làm context grounding cho RAG, lọc theo Role."""
    role = (role or "DAI_LY").upper()
    policy = ROLE_POLICIES.get(role, ROLE_POLICIES["DAI_LY"])
    allowed = policy["allowed"]

    context: Dict[str, Any] = {
        "finished_goods": [],
        "materials": [],
        "production_orders": [],
        "total_revenue": None,
        "sales_summary": None,
        "top_dealers": [],
        "dealer_debts": [],
        "top_products": [],
        "bom_recipes": [],
    }

    if "INVENTORY" in allowed or "PRODUCTS" in allowed:
        context["finished_goods"] = retrieve_finished_goods(db)

    if "MATERIALS" in allowed:
        context["materials"] = retrieve_materials(db)

    if "PRODUCTION" in allowed:
        context["production_orders"] = retrieve_production_orders(db)

    if "FINANCE" in allowed:
        include_profit = (role == "ADMIN")
        summary = retrieve_sales_summary(db, include_profit=include_profit)
        context["sales_summary"] = summary
        context["total_revenue"] = summary["settled_revenue"] or summary["active_revenue"]
        context["monthly_sales"] = retrieve_monthly_sales_summary(db, include_profit=include_profit)
        context["top_products"] = retrieve_top_products(db, limit=5)

    if "CUSTOMERS" in allowed:
        context["top_dealers"] = retrieve_top_dealers(db, limit=5)
        context["dealer_debts"] = retrieve_dealer_debts(db, limit=10)

    if "BOM" in allowed:
        context["bom_recipes"] = retrieve_bom_recipes(db, limit=12)

    return context


# =============================================================================
# INTENT SCORING & DYNAMIC ROUTER (THAY THẾ IF/ELSE ĐƠN LẺ)
# =============================================================================

def _has_any(text: str, terms: List[str]) -> int:
    """Đếm số cụm từ khớp trong văn bản (hỗ trợ cả có dấu và không dấu)."""
    text_na = _strip_accents(text)
    hits = 0
    for term in terms:
        if term in text or _strip_accents(term) in text_na:
            hits += 1
    return hits


def classify_erp_intents(question: str, allowed: List[str]) -> List[Tuple[str, float]]:
    """
    Phân loại ý định câu hỏi theo trọng số đa điều kiện (Intent Scoring).
    Trả về danh sách (intent_name, score) sắp xếp giảm dần, hỗ trợ multi-intent.
    """
    q = (question or "").lower().strip()
    scores: Dict[str, float] = {}

    dealer_terms = ["đại lý", "nhà phân phối", "khách hàng", "đối tác", "agent"]
    ranking_terms = ["nhiều nhất", "cao nhất", "lớn nhất", "đứng đầu", "top", "hàng đầu", "tốt nhất", "nhất"]
    sales_terms = ["doanh số", "doanh thu", "bán được", "mua nhiều", "giá trị đơn"]
    policy_terms = ["chính sách", "chiết khấu", "giá sỉ", "moq", "mua buôn", "b2b", "bảng giá", "ưu đãi", "giao hàng", "đổi trả"]
    debt_terms = ["công nợ", "dư nợ", "nợ", "hạn mức tín dụng", "gối đầu"]

    has_dealer = _has_any(q, dealer_terms)
    has_ranking = _has_any(q, ranking_terms)
    has_sales = _has_any(q, sales_terms)
    has_policy = _has_any(q, policy_terms)
    has_debt = _has_any(q, debt_terms)

    # 1. Top đại lý theo doanh số
    if "CUSTOMERS" in allowed and has_dealer and (has_sales or has_ranking) and not has_debt:
        scores["TOP_DEALERS_REVENUE"] = 3.0 + has_dealer + has_sales + has_ranking

    # 2. Công nợ đại lý
    if "CUSTOMERS" in allowed and has_debt and not has_policy:
        scores["DEALER_DEBT"] = 3.0 + has_debt + has_dealer

    # 3. Top sản phẩm bán chạy
    if ("FINANCE" in allowed or "PRODUCTS" in allowed) and _has_any(q, ["bán chạy", "chủ lực", "sản phẩm bán", "mặt hàng bán", "top sản phẩm"]):
        scores["TOP_PRODUCTS"] = 3.5 + has_ranking

    # 4. Doanh thu tổng quan & theo tháng
    time_query = _parse_sales_time_query(q)
    has_time_sales = time_query["mode"] != "OVERALL"
    if ("FINANCE" in allowed) and (
        _has_any(q, ["doanh thu", "lợi nhuận", "lãi ròng", "tiền bán", "thu nhập", "báo cáo tài chính"])
        or (has_sales and has_time_sales)
    ):
        if not (has_dealer and has_ranking):
            scores["SALES_REVENUE"] = 3.0 + _has_any(q, ["doanh thu", "lợi nhuận", "tháng này", "từng tháng", "tổng quan"]) + (1.5 if has_time_sales else 0.0)

    # 5. Tồn kho thành phẩm
    if ("INVENTORY" in allowed or "PRODUCTS" in allowed) and (
        _has_any(q, ["trong kho có gì", "còn tồn", "tồn kho", "thành phẩm", "hàng tồn", "trong kho", "còn hàng", "sắp hết", "cảnh báo tồn"])
        or ("kho" in q and _has_any(q, ["có", "tồn", "còn"]) > 0 and _has_any(q, ["nguyên liệu", "nvl", "vật tư"]) == 0)
    ):
        scores["FINISHED_GOODS"] = 3.2

    # 6. Tồn kho nguyên vật liệu
    if "MATERIALS" in allowed and _has_any(q, ["nguyên vật liệu", "nguyên liệu", "vật tư", "nvl", "tổ yến thô", "đường phèn", "bao bì", "vỏ lọ"]):
        scores["MATERIALS"] = 3.5

    # 7. Tiến độ lệnh sản xuất
    if "PRODUCTION" in allowed and _has_any(q, ["lệnh sản xuất", "đang sản xuất", "tiến độ sản xuất", "xưởng sản xuất", "nhà máy đang làm", "tiến độ"]):
        scores["PRODUCTION_ORDERS"] = 3.2

    # 8. Định mức BOM
    if "BOM" in allowed and _has_any(q, ["định mức", "bom", "công thức", "nguyên liệu cần để làm"]):
        scores["BOM_RECIPES"] = 3.5

    # 9. Kiến thức chính sách B2B (chỉ ưu tiên cao khi hỏi về chính sách/chiết khấu/giá sỉ, không tranh chỗ với doanh số/công nợ)
    if has_policy:
        scores["KNOWLEDGE_B2B_POLICY"] = 3.0 + has_policy * 1.2
    elif has_dealer and not has_sales and not has_ranking and not has_debt:
        scores["KNOWLEDGE_B2B_POLICY"] = 2.0

    # 10. Kiến thức công dụng sản phẩm & hướng dẫn sử dụng
    if _has_any(q, ["công dụng", "tác dụng", "sức khỏe", "cách dùng", "uống lúc nào", "bổ gì", "hướng dẫn", "cách pha"]):
        scores["KNOWLEDGE_HEALTH"] = 3.2

    ranked = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    return ranked


def _execute_intent_retrieval(
    intent: str,
    question: str,
    context: Dict[str, Any],
    role: str,
    db=None,
    time_override: Optional[Dict[str, Any]] = None,
) -> Optional[Dict[str, Any]]:
    """Thực thi truy xuất & tạo câu trả lời chuẩn xác theo từng Intent."""
    if intent == "TOP_DEALERS_REVENUE":
        dealers = context.get("top_dealers") or []
        if not dealers:
            return {
                "answer": "📊 Hiện chưa có dữ liệu đại lý hoặc đơn hàng bán ra trong cơ sở dữ liệu.",
                "sources": ["customers", "sales_orders"],
            }
        top1 = dealers[0]
        lines = []
        for idx, d in enumerate(dealers[:5], start=1):
            lines.append(
                f"{idx}. **{d['customer_name']}** (`{d['customer_code']}`"
                f"{' - ' + d['region'] if d.get('region') else ''}): "
                f"**{float(d['total_sales']):,.0f} ₫** ({int(d['order_count'])} đơn hàng)"
            )
        dealers_str = "\n".join(lines)
        if float(top1["total_sales"]) > 0:
            headline = (
                f"🏆 **Đại lý có doanh số cao nhất hiện tại:** **{top1['customer_name']}** "
                f"với tổng doanh số **{float(top1['total_sales']):,.0f} ₫** "
                f"({int(top1['order_count'])} đơn hàng)."
            )
        else:
            headline = "📊 Các đại lý hiện chưa phát sinh doanh số đơn hàng hoàn tất/hoạt động trên hệ thống."
        reply = (
            f"{headline}\n\n"
            f"📋 **Bảng xếp hạng Top Đại Lý theo doanh số thực tế:**\n"
            f"{dealers_str}"
        )
        return {"answer": reply, "sources": ["customers", "sales_orders"]}

    if intent == "DEALER_DEBT":
        debts = context.get("dealer_debts") or []
        active_debts = [d for d in debts if float(d.get("current_debt") or 0) > 0]
        total_debt = sum(float(d.get("current_debt") or 0) for d in debts)
        if not debts:
            return {"answer": "💳 Hiện chưa có dữ liệu công nợ đại lý trong hệ thống.", "sources": ["customers"]}
        rows = active_debts[:5] if active_debts else debts[:5]
        lines = "\n".join([
            f"- **{d['customer_name']}** (`{d['customer_code']}`): "
            f"Dư nợ **{float(d['current_debt']):,.0f} ₫** / Hạn mức {float(d['credit_limit']):,.0f} ₫"
            for d in rows
        ])
        reply = (
            f"💳 **Báo Cáo Công Nợ Đại Lý (Real-Time ERP):**\n"
            f"• **Tổng dư nợ toàn hệ thống:** **{total_debt:,.0f} ₫**\n\n"
            f"{lines}"
        )
        return {"answer": reply, "sources": ["customers"]}

    if intent == "TOP_PRODUCTS":
        prods = context.get("top_products") or []
        if not prods:
            return {"answer": "📈 Chưa có dữ liệu bán hàng chi tiết theo sản phẩm.", "sources": ["sales_order_details", "products"]}
        lines = "\n".join([
            f"{idx}. **{p['product_name']}**: Đã bán **{int(p['total_sold_qty']):,}** {p['unit']} "
            f"(Doanh thu: **{float(p['total_product_revenue']):,.0f} ₫**)"
            for idx, p in enumerate(prods[:5], start=1)
        ])
        reply = f"🔥 **Top Sản Phẩm Bán Chạy Nhất (Dữ Liệu Đơn Hàng Thực Tế):**\n\n{lines}"
        return {"answer": reply, "sources": ["sales_order_details", "sales_orders", "products"]}

    if intent == "SALES_REVENUE":
        time_q = time_override or _parse_sales_time_query(question)
        mode = time_q["mode"]
        target_year = time_q["year"]
        target_month = time_q.get("month")
        recent_n = time_q.get("recent_months")
        from_month = time_q.get("from_month") or 1
        include_profit = (role == "ADMIN")

        monthly_ctx = context.get("monthly_sales")
        if db is not None and (not monthly_ctx or monthly_ctx.get("year") != target_year):
            monthly_ctx = retrieve_monthly_sales_summary(
                db,
                year=target_year,
                month=target_month if mode == "SINGLE_MONTH" else None,
                up_to_month=target_month if mode == "UP_TO_MONTH" else None,
                recent_months=recent_n if mode == "RECENT_MONTHS" else None,
                from_month=from_month if mode == "UP_TO_MONTH" else None,
                include_profit=include_profit,
            )

        if mode == "RECENT_MONTHS" and monthly_ctx and recent_n:
            all_months = monthly_ctx.get("monthly_breakdown", [])
            recent_slice = all_months[-recent_n:] if all_months else []
            rec_rev = sum(x["revenue"] for x in recent_slice)
            rec_cnt = sum(x["order_count"] for x in recent_slice)
            rec_profit = round(rec_rev * 0.27, 0)
            if recent_slice:
                rows_str = "\n".join([
                    f"- **{x['month_label']}**: **{x['revenue']:,.0f} ₫**"
                    + (f" | Lợi nhuận ròng: **{round(x['revenue'] * 0.27, 0):,.0f} ₫**" if include_profit else "")
                    + f" ({x['order_count']} đơn)"
                    for x in recent_slice
                ])
                range_label = f"{recent_slice[0]['month_label']} – {recent_slice[-1]['month_label']}"
            else:
                rows_str = f"- Chưa có dữ liệu đơn hàng hoàn tất/đã giao trong {recent_n} tháng gần nhất."
                range_label = f"{recent_n} tháng gần nhất"
            profit_line = (
                f"- **Tổng lợi nhuận ròng ước tính (27%):** **{rec_profit:,.0f} ₫**\n"
                if include_profit
                else ""
            )
            reply = (
                f"📈 **Doanh Thu {recent_n} Tháng Gần Nhất ({range_label} - Đơn COMPLETED & DELIVERED):**\n"
                f"- **Tổng doanh thu {recent_n} tháng gần nhất:** **{rec_rev:,.0f} ₫** ({rec_cnt} đơn hàng)\n"
                f"{profit_line}\n"
                f"📋 **Chi Tiết Từng Tháng:**\n"
                f"{rows_str}"
            )
            return {"answer": reply, "sources": ["sales_orders"]}

        if mode == "UP_TO_MONTH" and monthly_ctx and target_month:
            breakdown = [x for x in monthly_ctx.get("monthly_breakdown", []) if from_month <= x["month"] <= target_month]
            cum_rev = sum(x["revenue"] for x in breakdown)
            cum_cnt = sum(x["order_count"] for x in breakdown)
            cum_profit = round(cum_rev * 0.27, 0)
            if breakdown:
                rows_str = "\n".join([
                    f"- **{x['month_label']}**: **{x['revenue']:,.0f} ₫**"
                    + (f" | Lợi nhuận ròng: **{round(x['revenue'] * 0.27, 0):,.0f} ₫**" if include_profit else "")
                    + f" ({x['order_count']} đơn)"
                    for x in breakdown
                ])
            else:
                rows_str = f"- Chưa có đơn hàng hoàn tất/đã giao từ tháng {from_month} đến tháng {target_month}/{target_year}."
            profit_line = (
                f"- **Lợi nhuận ròng ước tính (27%):** **{cum_profit:,.0f} ₫**\n"
                if include_profit
                else ""
            )
            reply = (
                f"📈 **Tổng Doanh Thu Lũy Kế Từ Tháng {from_month} Tới Tháng {target_month}/{target_year} (Đơn COMPLETED & DELIVERED):**\n"
                f"- **Tổng doanh thu lũy kế (T{from_month}–T{target_month}/{target_year}):** **{cum_rev:,.0f} ₫** ({cum_cnt} đơn hàng)\n"
                f"{profit_line}\n"
                f"📋 **Chi Tiết Từng Tháng:**\n"
                f"{rows_str}"
            )
            return {"answer": reply, "sources": ["sales_orders"]}

        if mode == "SINGLE_MONTH" and monthly_ctx and target_month:
            m_map = {x["month"]: x for x in monthly_ctx.get("monthly_breakdown", [])}
            m_item = m_map.get(target_month)
            m_rev = float(m_item["revenue"]) if m_item else 0.0
            m_cnt = int(m_item["order_count"]) if m_item else 0
            m_profit = round(m_rev * 0.27, 0)
            year_total = float(monthly_ctx.get("year_total_revenue") or 0.0)
            profit_line = (
                f"- **Lợi nhuận ròng ước tính (27%):** **{m_profit:,.0f} ₫**\n"
                if include_profit
                else ""
            )
            share_line = (
                f"- **Tỷ trọng trong năm {target_year}:** **{(m_rev / year_total * 100):.1f}%** (Tổng năm: {year_total:,.0f} ₫)\n"
                if year_total > 0 and m_rev > 0
                else ""
            )
            reply = (
                f"📈 **Doanh Thu Tháng {target_month}/{target_year} (Đơn COMPLETED & DELIVERED):**\n"
                f"- **Doanh thu tháng {target_month}/{target_year}:** **{m_rev:,.0f} ₫** ({m_cnt} đơn hàng)\n"
                f"{profit_line}"
                f"{share_line}"
            )
            return {"answer": reply, "sources": ["sales_orders"]}

        if mode == "MONTHLY_BREAKDOWN" and monthly_ctx:
            breakdown = monthly_ctx.get("monthly_breakdown", [])
            year_total = float(monthly_ctx.get("year_total_revenue") or 0.0)
            year_orders = int(monthly_ctx.get("year_total_orders") or 0)
            year_profit = round(year_total * 0.27, 0)
            if breakdown:
                rows_str = "\n".join([
                    f"- **{x['month_label']}**: **{x['revenue']:,.0f} ₫**"
                    + (f" | Lợi nhuận ròng: **{round(x['revenue'] * 0.27, 0):,.0f} ₫**" if include_profit else "")
                    + f" ({x['order_count']} đơn)"
                    for x in breakdown
                ])
            else:
                rows_str = f"- Chưa có dữ liệu doanh thu trong năm {target_year}."
            profit_line = (
                f"- **Tổng lợi nhuận ròng ước tính năm {target_year} (27%):** **{year_profit:,.0f} ₫**\n"
                if include_profit
                else ""
            )
            reply = (
                f"📊 **Doanh Thu Từng Tháng Năm {target_year} (Đơn COMPLETED & DELIVERED):**\n"
                f"- **Tổng doanh thu năm {target_year}:** **{year_total:,.0f} ₫** ({year_orders} đơn hàng)\n"
                f"{profit_line}\n"
                f"{rows_str}"
            )
            return {"answer": reply, "sources": ["sales_orders"]}

        summary = context.get("sales_summary") or {}
        top_prods = context.get("top_products") or []
        settled_rev = float(summary.get("settled_revenue") or context.get("total_revenue") or 0)
        settled_cnt = int(summary.get("settled_orders") or 0)
        comp_rev = float(summary.get("completed_revenue") or 0)
        active_rev = float(summary.get("active_revenue") or 0)
        active_cnt = int(summary.get("active_orders") or 0)
        est_profit = round(settled_rev * 0.27, 0)
        profit_line = (
            f"- **Lợi nhuận ròng ước tính (27%):** **{est_profit:,.0f} ₫**\n"
            if include_profit
            else ""
        )
        top_prod_line = ""
        if top_prods and int(top_prods[0].get("total_sold_qty") or 0) > 0:
            tp = top_prods[0]
            top_prod_line = f"- **Sản phẩm bán chạy nhất:** **{tp['product_name']}** ({int(tp['total_sold_qty']):,} {tp['unit']})\n"
        reply = (
            f"📈 **Phân Tích Doanh Thu & Chỉ Số Bán Hàng (Real-Time ERP):**\n"
            f"- **Doanh thu thực tế (COMPLETED & DELIVERED - {settled_cnt} đơn):** **{settled_rev:,.0f} ₫**\n"
            f"{profit_line}"
            f"- **Doanh thu đã hoàn tất (COMPLETED):** **{comp_rev:,.0f} ₫**\n"
            f"- **Tổng giá trị đơn hàng đang hoạt động ({active_cnt} đơn):** **{active_rev:,.0f} ₫**\n"
            f"{top_prod_line}"
            f"- **Tình trạng thanh toán:** Áp dụng chính sách gối đầu 30 ngày cho đối tác Đại lý B2B đạt hạn mức tín dụng."
        )
        return {"answer": reply, "sources": ["sales_orders", "sales_order_details"]}

    if intent == "FINISHED_GOODS":
        fgs = context.get("finished_goods") or []
        if role == "DAI_LY":
            items_str = "\n".join([
                f"- **{s['product_name']}**: Quy cách chuẩn, giá niêm yết **{float(s['selling_price']):,.0f} ₫/{s['unit']}** (Có hỗ trợ chiết khấu sỉ theo thùng)."
                for s in fgs
            ])
            reply = (
                f"🛍️ **Danh Mục Sản Phẩm Đang Phân Phối (Dành Cho Đại Lý & Khách Hàng):**\n\n"
                f"{items_str}\n\n"
                f"💡 *Bạn có thể bấm trực tiếp vào Cổng Đặt Hàng để chọn mua sỉ hoặc tạo yêu cầu nhập hàng bổ sung.*"
            )
        else:
            items_str = "\n".join([
                f"- **{s['product_name']}**: **{int(s['total_qty']):,}** {s['unit']} (Giá niêm yết: {float(s['selling_price']):,.0f} ₫)"
                for s in fgs
            ])
            total_qty = sum(int(s["total_qty"]) for s in fgs)
            reply = (
                f"📊 **Báo cáo Tồn Kho Thành Phẩm Thực Tế (Real-Time ERP):**\n"
                f"Tổng số lượng thành phẩm sẵn sàng xuất kho hiện tại là **{total_qty:,} đơn vị**:\n\n"
                f"{items_str}\n\n"
                f"💡 *Tất cả các lô hàng đều đạt chuẩn kiểm định an toàn ISO 22000 & HACCP.*"
            )
        return {"answer": reply, "sources": ["finished_goods_inventory", "products"]}

    if intent == "MATERIALS":
        mats = context.get("materials") or []
        mats_str = "\n".join([
            f"- **{m['material_name']}**: **{float(m['current_stock']):,.1f}** {m['unit']} (Đơn giá nhập TB: {float(m.get('unit_cost') or 0):,.0f} ₫)"
            for m in mats
        ])
        reply = (
            f"📦 **Tồn Kho Nguyên Vật Liệu Thời Gian Thực:**\n\n"
            f"{mats_str}\n\n"
            f"📌 *Hệ thống tự động đồng bộ số lượng khi Trưởng kho phê duyệt Phiếu yêu cầu xuất kho.*"
        )
        return {"answer": reply, "sources": ["materials"]}

    if intent == "PRODUCTION_ORDERS":
        pos = context.get("production_orders") or []
        if pos:
            pos_str = "\n".join([
                f"- Lệnh **{p['order_code']}** ({p['product_name']}): Số lượng {p['target_quantity']} - Trạng thái: **{p['status']}**"
                for p in pos
            ])
            reply = f"🏭 **Các Lệnh Sản Xuất Đang Hoạt Động:**\n\n{pos_str}"
        else:
            reply = "🏭 Hiện tại không có lệnh sản xuất nào đang chạy dở dang. Toàn bộ các lô thành phẩm theo kế hoạch đã hoàn thành nhập kho."
        return {"answer": reply, "sources": ["production_orders"]}

    if intent == "BOM_RECIPES":
        boms = context.get("bom_recipes") or []
        bom_str = "\n".join([
            f"- {b['product_name']}: {b['quantity_required']} {b['unit']} {b['material_name']}"
            for b in boms[:8]
        ])
        reply = (
            f"🥣 **Định Mức Sản Xuất Tiêu Chuẩn (BOM):**\n\n"
            f"{bom_str}\n\n"
            f"*(Định mức BOM được chuẩn hóa theo quy trình chế biến thanh trùng của Nhà máy Yến Sào Khánh Hòa & Cà Phê Cầu Đất)*"
        )
        return {"answer": reply, "sources": ["bill_of_materials", "materials"]}

    if intent == "KNOWLEDGE_B2B_POLICY":
        chunks = knowledge_retriever.search(question, category="B2B_POLICY", top_k=3, min_score=0.1)
        if not chunks:
            chunks = knowledge_retriever.get_by_category("B2B_POLICY")
        body = "\n".join([f"• {c['content']}" for c in chunks])
        reply = f"🤝 **Chính Sách Chiết Khấu Sỉ & Hợp Tác Đại Lý B2B:**\n{body}"
        return {"answer": reply, "sources": ["price_policies", "customers"]}

    if intent == "KNOWLEDGE_HEALTH":
        chunks = knowledge_retriever.search(question, category="PRODUCT_HEALTH", top_k=5, min_score=0.1)
        # Nếu câu hỏi hỏi chung chung về nhiều sản phẩm, đảm bảo trả đủ các dòng liên quan
        if len(chunks) < 2:
            chunks = knowledge_retriever.get_by_category("PRODUCT_HEALTH")
        body = "\n".join([f"• {c['content']}" for c in chunks])
        reply = f"🌿 **Cẩm Nang Sức Khỏe & Công Dụng Yến Sào - Cà Phê Đặc Sản:**\n{body}"
        return {"answer": reply, "sources": ["products"]}

    return None


def semantic_erp_fallback(
    question: str,
    context: Dict[str, Any],
    role: str = "GIAM_DOC",
    db=None,
    history: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """
    Hybrid Local RAG Engine:
    - Phân loại ý định theo trọng số (Intent Scoring) + BM25 Knowledge Retrieval.
    - Hỗ trợ Multi-Intent (khi hỏi kết hợp nhiều chủ đề như tồn kho + doanh thu).
    - Tuân thủ nghiêm ngặt RBAC theo Role.
    """
    role = (role or "DAI_LY").upper()
    policy = ROLE_POLICIES.get(role, ROLE_POLICIES["DAI_LY"])
    allowed = policy["allowed"]

    time_override = _resolve_time_query_with_history(question, history or [])
    ranked_intents = classify_erp_intents(question, allowed)
    if ranked_intents:
        top_score = ranked_intents[0][1]
        # Chọn các intent có điểm cao (hỗ trợ tối đa 2 intent nếu người dùng hỏi ghép 2 vế)
        selected_intents = [ranked_intents[0][0]]
        if len(ranked_intents) > 1 and ranked_intents[1][1] >= 3.0:
            selected_intents.append(ranked_intents[1][0])

        answers: List[str] = []
        sources: List[str] = []
        for intent in selected_intents:
            res = _execute_intent_retrieval(intent, question, context, role, db=db, time_override=time_override)
            if res:
                answers.append(res["answer"])
                for s in res["sources"]:
                    if s not in sources:
                        sources.append(s)

        if answers:
            return {
                "answer": "\n\n---\n\n".join(answers),
                "sources": sources,
                "model_used": "Hybrid RAG Engine (BM25 + Dynamic SQL)",
            }

    # Thử tìm tự do trong BM25 Knowledge Base nếu không khớp intent cố định
    bm25_hits = knowledge_retriever.search(question, top_k=3, min_score=1.2)
    if bm25_hits:
        body = "\n".join([f"• {c['content']}" for c in bm25_hits])
        sources = []
        for c in bm25_hits:
            for s in c.get("sources", []):
                if s not in sources:
                    sources.append(s)
        return {
            "answer": f"📚 **Thông Tin Liên Quan Từ Tri Thức Hệ Thống:**\n{body}",
            "sources": sources or ["knowledge_base"],
            "model_used": "Hybrid RAG Engine (BM25 Knowledge Base)",
        }

    # Fallback mặc định theo Role khi câu hỏi quá chung chung
    role_title = policy["title"]
    if role in ["ADMIN", "GIAM_DOC"]:
        total_fg_qty = sum(int(s["total_qty"]) for s in context.get("finished_goods", []))
        rev_val = context.get("total_revenue") or 0
        dealers = context.get("top_dealers") or []
        top_dealer_note = (
            f"• **Đại Lý Dẫn Đầu:** **{dealers[0]['customer_name']}** ({float(dealers[0]['total_sales']):,.0f} ₫).\n"
            if dealers and float(dealers[0].get("total_sales") or 0) > 0
            else ""
        )
        reply = (
            f"🤖 **Trợ Lý AI Doanh Nghiệp (Dành Cho {role_title}):**\n"
            f"Tôi chưa xác định rõ ý định cụ thể từ câu hỏi, dưới đây là tóm tắt các chỉ số trọng yếu từ CSDL ERP:\n"
            f"• **Kho Thành Phẩm:** Sẵn sàng **{total_fg_qty:,}** đơn vị thành phẩm xuất xưởng.\n"
            f"• **Kho Nguyên Vật Liệu:** Có đủ {len(context.get('materials', []))} nhóm nguyên vật liệu chính.\n"
            f"• **Doanh Thu Hoạt Động:** Đạt **{rev_val:,.0f} ₫**.\n"
            f"{top_dealer_note}\n"
            f"👉 Bạn có thể hỏi: *'đại lý có doanh số nhiều nhất'*, *'trong kho có gì'*, *'tiến độ lệnh sản xuất'*, hoặc *'sản phẩm bán chạy'*!"
        )
    elif role == "QUAN_LY_KHO":
        total_fg_qty = sum(int(s["total_qty"]) for s in context.get("finished_goods", []))
        reply = (
            f"🤖 **Trợ Lý AI Phân Hệ Kho (Dành Cho {role_title}):**\n"
            f"• **Kho Thành Phẩm:** **{total_fg_qty:,}** đơn vị hàng có sẵn.\n"
            f"• **Kho Nguyên Vật Liệu:** Đang theo dõi {len(context.get('materials', []))} danh mục NVL.\n\n"
            f"👉 Bạn có thể hỏi: *'trong kho có gì'*, *'kiểm tra tồn kho nguyên vật liệu'*, hoặc *'hàng nào sắp hết'*."
        )
    elif role == "QUAN_DOC_SAN_XUAT":
        pos_cnt = len(context.get("production_orders", []))
        reply = (
            f"🤖 **Trợ Lý AI Quản Đốc Sản Xuất (Dành Cho {role_title}):**\n"
            f"• **Lệnh Sản Xuất Đang Chạy:** {pos_cnt} lệnh đang thực hiện.\n"
            f"• **Định Mức BOM:** Sẵn sàng kiểm tra công thức và NVL tiêu hao.\n\n"
            f"👉 Bạn có thể hỏi: *'lệnh sản xuất đang chạy'*, *'định mức yến lọ'*, hoặc *'tồn kho nguyên liệu cho mẻ tới'*."
        )
    elif role == "QUAN_LY_PHAN_PHOI":
        total_fg_qty = sum(int(s["total_qty"]) for s in context.get("finished_goods", []))
        reply = (
            f"🤖 **Trợ Lý AI Kênh Phân Phối (Dành Cho {role_title}):**\n"
            f"• **Thành Phẩm Có Thể Giao:** **{total_fg_qty:,}** đơn vị hàng.\n"
            f"• **Chính Sách & Đại Lý:** Sẵn sàng tra cứu doanh số đại lý, công nợ và chính sách sỉ MOQ.\n\n"
            f"👉 Bạn có thể hỏi: *'đại lý có doanh số nhiều nhất'*, *'công nợ đại lý'*, hoặc *'chính sách đại lý'*."
        )
    else:  # DAI_LY
        reply = (
            f"🤖 **Trợ Lý AI Đối Tác Đại Lý & Mua Hàng:**\n"
            f"Chào mừng bạn đến với Hệ thống Yến Sào Khánh Hòa & Cà Phê Cầu Đất!\n"
            f"• **Sản Phẩm:** Yến lọ chưng sẵn, Yến chai collagen, Nước yến lon, Cháo yến ST25, Cà phê phin giấy.\n"
            f"• **Ưu Đãi:** Chiết khấu sỉ theo thùng đến 18%, chính sách đại lý VIP đến 22%.\n\n"
            f"👉 Bạn có thể hỏi: *'chính sách đại lý'*, *'công dụng yến lọ'*, hoặc *'giá sản phẩm'*!"
        )

    return {
        "answer": reply,
        "sources": ["finished_goods_inventory", "products"],
        "model_used": "Hybrid RAG Engine (Local CSDL Grounding)",
    }


# =============================================================================
# GEMINI FUNCTION CALLING (TOOL CALLING) CÓ BỌC RBAC
# =============================================================================

def _get_allowed_tool_declarations(allowed: List[str], role: str = "DAI_LY") -> List[Dict[str, Any]]:
    """Khai báo các hàm Retriever mà Gemini được phép gọi tương ứng với quyền Role."""
    tools: List[Dict[str, Any]] = []
    if "CUSTOMERS" in allowed:
        tools.append({
            "name": "get_top_dealers_by_revenue",
            "description": "Truy xuất danh sách các đại lý/khách hàng có doanh số cao nhất từ cơ sở dữ liệu bán hàng.",
            "parameters": {
                "type": "OBJECT",
                "properties": {"limit": {"type": "INTEGER", "description": "Số lượng đại lý cần lấy (mặc định 5)."}},
            },
        })
        tools.append({
            "name": "get_dealer_debts",
            "description": "Truy xuất tình hình công nợ hiện tại và hạn mức tín dụng của các đại lý.",
            "parameters": {"type": "OBJECT", "properties": {}},
        })
    if "FINANCE" in allowed:
        is_admin = (role == "ADMIN")
        profit_desc = (
            "và lợi nhuận ròng ước tính (~27% doanh thu, đồng bộ Dashboard)"
            if is_admin
            else "(chỉ doanh thu, không bao gồm lợi nhuận)"
        )
        tools.append({
            "name": "get_sales_revenue_summary",
            "description": f"Truy xuất tổng doanh thu đơn hàng thực tế {profit_desc} và top sản phẩm bán chạy nhất.",
            "parameters": {"type": "OBJECT", "properties": {}},
        })
        tools.append({
            "name": "get_monthly_sales_revenue",
            "description": f"Truy xuất doanh thu {profit_desc} theo từng tháng, N tháng gần nhất, một tháng cụ thể, khoảng tháng, hoặc lũy kế tới tháng X (lọc đơn COMPLETED và DELIVERED).",
            "parameters": {
                "type": "OBJECT",
                "properties": {
                    "year": {"type": "INTEGER", "description": f"Năm cần tra cứu (Mặc định năm hiện tại {datetime.now().year}; chỉ truyền nếu người dùng nêu rõ năm)."},
                    "month": {"type": "INTEGER", "description": "Tháng cụ thể (1-12) nếu hỏi riêng một tháng."},
                    "up_to_month": {"type": "INTEGER", "description": "Tháng kết thúc (1-12) nếu hỏi tổng doanh thu lũy kế tới tháng X (ví dụ: tới tháng 10 -> 10)."},
                    "from_month": {"type": "INTEGER", "description": "Tháng bắt đầu (1-12) nếu hỏi khoảng từ tháng A tới tháng B (mặc định 1)."},
                    "recent_months": {"type": "INTEGER", "description": "Số tháng gần nhất cần tổng hợp (ví dụ: '3 tháng gần nhất' -> 3, '6 tháng gần nhất' -> 6)."},
                },
            },
        })
    if "INVENTORY" in allowed or "PRODUCTS" in allowed:
        tools.append({
            "name": "get_finished_goods_inventory",
            "description": "Truy xuất danh sách sản phẩm và số lượng tồn kho thành phẩm thực tế.",
            "parameters": {"type": "OBJECT", "properties": {}},
        })
    if "MATERIALS" in allowed:
        tools.append({
            "name": "get_materials_inventory",
            "description": "Truy xuất tồn kho nguyên vật liệu (tổ yến thô, đường phèn, bao bì...).",
            "parameters": {"type": "OBJECT", "properties": {}},
        })
    if "PRODUCTION" in allowed:
        tools.append({
            "name": "get_active_production_orders",
            "description": "Truy xuất các lệnh sản xuất đang thực hiện hoặc chờ duyệt.",
            "parameters": {"type": "OBJECT", "properties": {}},
        })
    if "BOM" in allowed:
        tools.append({
            "name": "get_bom_recipes",
            "description": "Truy xuất định mức nguyên vật liệu tiêu chuẩn (BOM) của sản phẩm.",
            "parameters": {"type": "OBJECT", "properties": {}},
        })
    tools.append({
        "name": "search_knowledge_base",
        "description": "Tìm kiếm chính sách chiết khấu đại lý B2B, giao hàng, đổi trả và công dụng sức khỏe sản phẩm.",
        "parameters": {
            "type": "OBJECT",
            "properties": {"query": {"type": "STRING", "description": "Từ khóa hoặc câu hỏi cần tìm."}},
            "required": ["query"],
        },
    })
    return tools


def _execute_tool_call(name: str, args: Dict[str, Any], db, allowed: List[str], role: str = "DAI_LY") -> Tuple[Any, List[str]]:
    """Thực thi hàm Retriever theo tên tool với kiểm tra RBAC lần 2."""
    if name == "get_top_dealers_by_revenue" and "CUSTOMERS" in allowed:
        limit = int(args.get("limit") or 5)
        return retrieve_top_dealers(db, limit=limit), ["customers", "sales_orders"]
    if name == "get_dealer_debts" and "CUSTOMERS" in allowed:
        return retrieve_dealer_debts(db, limit=10), ["customers"]
    if name == "get_sales_revenue_summary" and "FINANCE" in allowed:
        return {
            "sales_summary": retrieve_sales_summary(db, include_profit=(role == "ADMIN")),
            "top_products": retrieve_top_products(db, limit=5),
        }, ["sales_orders", "sales_order_details"]
    if name == "get_monthly_sales_revenue" and "FINANCE" in allowed:
        return retrieve_monthly_sales_summary(
            db,
            year=args.get("year"),
            month=args.get("month"),
            up_to_month=args.get("up_to_month"),
            recent_months=args.get("recent_months"),
            from_month=args.get("from_month"),
            include_profit=(role == "ADMIN"),
        ), ["sales_orders"]
    if name == "get_finished_goods_inventory" and ("INVENTORY" in allowed or "PRODUCTS" in allowed):
        return retrieve_finished_goods(db), ["finished_goods_inventory", "products"]
    if name == "get_materials_inventory" and "MATERIALS" in allowed:
        return retrieve_materials(db), ["materials"]
    if name == "get_active_production_orders" and "PRODUCTION" in allowed:
        return retrieve_production_orders(db), ["production_orders"]
    if name == "get_bom_recipes" and "BOM" in allowed:
        return retrieve_bom_recipes(db, limit=12), ["bill_of_materials", "materials"]
    if name == "search_knowledge_base":
        q = str(args.get("query") or "")
        hits = knowledge_retriever.search(q, top_k=4, min_score=0.1)
        return [{"title": h["title"], "content": h["content"]} for h in hits], ["price_policies", "products"]
    return {"error": "Tool không được phép hoặc không tồn tại."}, ["rbac_guardrail"]


def _call_gemini_with_tools(
    question: str,
    system_instruction: str,
    db,
    allowed: List[str],
    role: str = "DAI_LY",
    history: Optional[List[Dict[str, Any]]] = None,
) -> Optional[Tuple[str, List[str]]]:
    """Thực thi vòng lặp Gemini Function Calling (tối đa 3 lượt) có theo dõi sources và lịch sử hội thoại."""
    tools = _get_allowed_tool_declarations(allowed, role=role)
    contents: List[Dict[str, Any]] = []
    for turn in (history or [])[-_CHAT_HISTORY_MAX_TURNS:]:
        q_prev = (turn.get("question") or "").strip()
        a_prev = (turn.get("answer") or "").strip()
        if q_prev and a_prev:
            contents.append({"role": "user", "parts": [{"text": q_prev}]})
            contents.append({"role": "model", "parts": [{"text": a_prev[:1200]}]})
    contents.append({"role": "user", "parts": [{"text": question}]})
    used_sources: List[str] = []

    for _ in range(3):
        payload: Dict[str, Any] = {
            "contents": contents,
            "tools": [{"functionDeclarations": tools}],
            "system_instruction": {"parts": [{"text": system_instruction}]},
            "generationConfig": {
                "temperature": float(_AI_CONFIG.get("temperature", 0.3)),
                "maxOutputTokens": 1024,
            },
        }
        body = _post_gemini(payload, timeout=10.0)
        if not body:
            return None

        candidates = body.get("candidates", [])
        if not candidates:
            return None

        model_content = candidates[0].get("content", {})
        parts = model_content.get("parts", [])
        if not parts:
            return None

        function_calls = [p["functionCall"] for p in parts if "functionCall" in p]
        if not function_calls:
            text_parts = [p["text"] for p in parts if "text" in p]
            if text_parts:
                return "\n".join(text_parts).strip(), used_sources
            return None

        contents.append({"role": "model", "parts": parts})
        response_parts: List[Dict[str, Any]] = []
        for fc in function_calls:
            fn_name = fc.get("name", "")
            fn_args = fc.get("args") or {}
            tool_result, tool_sources = _execute_tool_call(fn_name, fn_args, db, allowed, role=role)
            for s in tool_sources:
                if s not in used_sources:
                    used_sources.append(s)
            response_parts.append({
                "functionResponse": {
                    "name": fn_name,
                    "response": {"result": json.loads(json.dumps(tool_result, ensure_ascii=False, default=str))},
                }
            })
        contents.append({"role": "user", "parts": response_parts})

    return None


def ask_erp_copilot(question: str, db, user: Optional[dict] = None) -> Dict[str, Any]:
    """Hàm trung tâm xử lý truy vấn AI Copilot cho ERP nội bộ với Hybrid RAG + RBAC Guardrail."""
    role = (user.get("role") if user else "DAI_LY") or "DAI_LY"
    role = role.upper()

    # 1. Kiểm tra Guardrail RBAC (Nếu hỏi vượt quyền -> từ chối lịch sự)
    guardrail_res = check_role_guardrails(role, question)
    if guardrail_res:
        return guardrail_res

    policy = ROLE_POLICIES.get(role, ROLE_POLICIES["DAI_LY"])
    allowed = policy["allowed"]
    role_title = policy["title"]
    history = get_recent_chat_history(user, role)
    resolved_time_ctx = _resolve_time_query_with_history(question, history)

    # 2. Nếu có Gemini API Key -> dùng Gemini Function Calling + BM25 Knowledge Base
    if _AI_CONFIG.get("api_key", "").strip():
        kb_hits = knowledge_retriever.search(question, top_k=3, min_score=0.3)
        kb_context = "\n".join([f"- {h['title']}: {h['content']}" for h in kb_hits]) if kb_hits else "Không có."

        now_dt = datetime.now()
        today_str = now_dt.strftime("%d/%m/%Y")
        current_year = now_dt.year
        role_extra_rule = (
            "3. Vai trò Giám Đốc KHÔNG được phép xem số liệu lợi nhuận, lãi/lỗ hay giá vốn; nếu được hỏi phải từ chối lịch sự.\n"
            if role == "GIAM_DOC"
            else ""
        )
        system_instruction = (
            f"Bạn là Trợ lý AI ERP thông minh phục vụ người dùng có vai trò: [{role_title}].\n"
            f"Ngày hiện tại của hệ thống là {today_str} (năm {current_year}).\n"
            "Hãy chủ động gọi các công cụ (tools) được cấp để truy xuất dữ liệu thực tế từ CSDL ERP trước khi trả lời.\n"
            f"Khi gọi tool doanh thu theo tháng mà người dùng không nêu rõ năm (ví dụ: 'tháng 9', 'doanh thu tháng 11', 'tới tháng 10', '3 tháng gần nhất'), "
            f"BẮT BUỘC dùng năm hiện tại {current_year} hoặc bỏ trống tham số year (tuyệt đối không tự đoán năm 2024).\n"
            "Nếu câu hỏi là câu nối tiếp (ví dụ: 'còn lợi nhuận thì sao?', 'thế còn tháng đó?'), hãy dựa vào lịch sử 3-4 câu gần nhất để giữ đúng ngữ cảnh thời gian.\n"
            f"Tài liệu tri thức liên quan (BM25):\n{kb_context}\n\n"
            "QUY TẮC AN TOÀN VÀ BẢO MẬT (RBAC):\n"
            "1. Chỉ trả lời dựa trên dữ liệu thực tế từ tools hoặc tài liệu được cung cấp. Tuyệt đối không bịa đặt số liệu.\n"
            f"2. Nếu câu hỏi yêu cầu dữ liệu ngoài phạm vi vai trò [{role_title}], hãy từ chối lịch sự.\n"
            f"{role_extra_rule}"
            "4. Trả lời bằng tiếng Việt rõ ràng, súc tích, gạch đầu dòng các số liệu quan trọng.\n"
        )

        gemini_res = _call_gemini_with_tools(question, system_instruction, db, allowed, role=role, history=history)
        if gemini_res:
            gemini_text, tool_sources = gemini_res
            if not tool_sources:
                tool_sources = ["knowledge_base"] if kb_hits else ["products"]
            runtime_model = _resolve_runtime_model(_AI_CONFIG.get("model"))
            append_chat_history(user, role, question, gemini_text, time_ctx=resolved_time_ctx)
            return {
                "answer": gemini_text,
                "sources": tool_sources,
                "model_used": f"Google Gemini ({runtime_model} Tool-Calling Hybrid RAG)",
            }

    # 3. Offline / Fallback -> Hybrid Local RAG (Intent Scoring + Dynamic SQL + BM25)
    context = build_erp_live_context(db, role)
    local_res = semantic_erp_fallback(question, context, role, db=db, history=history)
    append_chat_history(user, role, question, local_res.get("answer", ""), time_ctx=resolved_time_ctx)
    return local_res
