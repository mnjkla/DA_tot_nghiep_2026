# -*- coding: utf-8 -*-
"""
Script nạp dữ liệu bán hàng & tồn kho demo 12 tháng (2026-01-01 -> hôm nay)
- Idempotent: tự động dọn dữ liệu có tiền tố DEMO26 trước khi nạp lại, không ảnh hưởng dữ liệu gốc.
- Tương thích cả PostgreSQL (VPS Production) và SQLite (Local).
- Tạo doanh thu mùa vụ thực tế 12 tháng (T1-T12/2026) để lọc Dashboard, biểu đồ 6 tháng,
  bảng công nợ/lãi gộp (GD_07) và mô hình ML dự báo 30 ngày (GD_09, LIVE_DB_SERIES) khớp thực tế.
"""

import os
import random
import sys
from datetime import date, datetime, timedelta

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
if CURRENT_DIR not in sys.path:
    sys.path.insert(0, CURRENT_DIR)

from main import DBContext, get_bi_stock_demand_forecast

# Hệ số mùa vụ 12 tháng ngành Yến Sào & Cà Phê (khớp 4 giai đoạn chiến lược)
MONTHLY_SEASON_FACTOR = {
    1: 0.78,   # Sau Tết / Xả kho
    2: 0.70,   # Xả kho
    3: 0.80,   # Ổn định
    4: 0.85,   # Chuyển mùa
    5: 0.90,   # Tích trữ NVL
    6: 0.96,   # Hè ổn định
    7: 1.02,   # Chuẩn bị Trung Thu
    8: 1.22,   # Đón Trung Thu
    9: 1.38,   # Cao điểm Trung Thu
    10: 1.26,  # Chuẩn bị Tết
    11: 1.55,  # Bùng nổ cuối năm
    12: 1.72,  # Cao điểm cận Tết
}

# Sản lượng trung bình mỗi đơn hàng theo từng SKU (khớp quy mô SME ~500-900tr/tháng)
SKU_BASE_ORDER_QTY = {
    "SP01": 190,  # Yến Lọ 70ml (45,000đ)
    "SP02": 145,  # Yến Chai 150ml (45,000đ)
    "SP03": 320,  # Yến Lon 190ml (18,000đ)
    "SP04": 220,  # Cháo Yến 50g (16,000đ)
    "SP05": 85,   # Cà Phê Phin Giấy (75,000đ)
}

# Tỷ lệ tồn kho mục tiêu so với dự báo 30 ngày để demo đủ cả 4 ngưỡng cảnh báo (Đỏ / Vàng / Xanh lá / Xanh dương)
DEMO_TARGET_STOCK_RATIO = {
    "SP01": 0.33,  # CRITICAL_SHORTAGE (Đỏ, ~10 ngày tồn)
    "SP02": 0.72,  # LOW_STOCK (Vàng, ~21 ngày tồn)
    "SP03": 1.45,  # SAFE (Xanh lá, ~43 ngày tồn)
    "SP04": 1.32,  # SAFE (Xanh lá, ~40 ngày tồn)
    "SP05": 2.75,  # OVERSTOCK (Xanh dương, ~82 ngày tồn)
}


def seed_demo_2026_data(end_day: date | None = None) -> dict:
    rng = random.Random(20261221)
    today = end_day or date.today()
    start_day = date(today.year, 1, 1)

    with DBContext() as db:
        # 1. Dọn dữ liệu DEMO26 cũ để đảm bảo idempotent (dùng %s để tương thích psycopg2 + SQLite)
        old_orders = db.query("SELECT sales_order_id FROM sales_orders WHERE order_code LIKE %s", ("SO-DEMO26-%",))
        if old_orders:
            for row in old_orders:
                soid = row["sales_order_id"]
                db.execute("DELETE FROM payments WHERE sales_order_id = %s", (soid,))
                db.execute("DELETE FROM sales_order_details WHERE sales_order_id = %s", (soid,))
            db.execute("DELETE FROM sales_orders WHERE order_code LIKE %s", ("SO-DEMO26-%",))
        db.execute("DELETE FROM payments WHERE payment_code LIKE %s", ("PAY-DEMO26-%",))
        db.execute("DELETE FROM finished_goods_inventory WHERE lot_number LIKE %s", ("LOT-DEMO26-%",))

        products = db.query(
            "SELECT product_id, product_code, product_name, selling_price FROM products WHERE status = 'ACTIVE' ORDER BY product_id"
        )
        customers = db.query(
            "SELECT customer_id, customer_code, customer_type FROM customers ORDER BY customer_id"
        )
        if not products or not customers:
            raise RuntimeError("Thiếu dữ liệu products hoặc customers trong CSDL.")

        prod_by_code = {str(p["product_code"]): p for p in products}
        sku_codes = [c for c in ["SP01", "SP02", "SP03", "SP04", "SP05"] if c in prod_by_code]

        # 2. Sinh đơn hàng phân bổ đều qua 12 tháng (từ 01/01 đến hôm nay, ~20 ngày có đơn/tháng)
        order_seq = 0
        total_revenue_inserted = 0.0
        cur = start_day

        while cur <= today:
            # Khoảng ~65% số ngày trong tháng có phát sinh đơn (đảm bảo >15 ngày/30 ngày gần nhất)
            is_recent_30d = (today - cur).days < 30
            prob = 0.80 if is_recent_30d else 0.62
            if rng.random() <= prob:
                order_seq += 1
                month_factor = MONTHLY_SEASON_FACTOR.get(cur.month, 1.0)
                cust = rng.choice(customers)
                is_retail = str(cust.get("customer_type") or "").upper() == "RETAIL"
                disc_rate = 0.0 if is_retail else rng.choice([0.10, 0.12, 0.15])

                # Chọn 3-5 sản phẩm trong mỗi ngày có đơn (đủ phủ cả 5 SKU trong 30 ngày gần nhất)
                chosen_skus = sku_codes if is_recent_30d else rng.sample(sku_codes, k=min(len(sku_codes), rng.randint(2, 4)))

                lines = []
                total_amt = 0.0
                for code in chosen_skus:
                    p = prod_by_code[code]
                    base_q = SKU_BASE_ORDER_QTY.get(code, 100)
                    # Nâng +50% sản lượng/doanh thu các tháng trước (T1-T11) để biểu đồ 6 tháng cân đối & sát thực tế
                    if cur.month < today.month:
                        scale = 1.08
                    else:
                        scale = 0.72
                    qty = max(12, int(round(base_q * month_factor * scale * rng.uniform(0.78, 1.24))))
                    unit_price = float(p["selling_price"] or 0.0)
                    line_gross = round(qty * unit_price, 2)
                    line_disc = round(line_gross * disc_rate, 2)
                    line_sub = round(line_gross - line_disc, 2)
                    total_amt += line_gross
                    lines.append((p["product_id"], qty, unit_price, line_disc, line_sub))

                discount_amt = round(sum(l[3] for l in lines), 2)
                final_amt = round(total_amt - discount_amt, 2)
                order_code = f"SO-DEMO26-{cur.strftime('%Y%m%d')}-{order_seq:03d}"
                order_ts = f"{cur.strftime('%Y-%m-%d')} {rng.randint(8, 17):02d}:{rng.randint(0, 59):02d}:00"
                channel = "B2C_STOREFRONT" if is_retail else "B2B_PORTAL"
                pay_method = "VIETQR" if is_retail else "BANK_TRANSFER"

                so_id = db.execute(
                    """
                    INSERT INTO sales_orders
                        (order_code, customer_id, order_date, total_amount, discount_amount, final_amount, status, payment_method, payment_status, channel_type, notes)
                    VALUES (%s, %s, %s, %s, %s, %s, 'COMPLETED', %s, 'PAID', %s, %s)
                    """,
                    (
                        order_code,
                        cust["customer_id"],
                        order_ts,
                        total_amt,
                        discount_amt,
                        final_amt,
                        pay_method,
                        channel,
                        f"Đơn hàng demo mùa vụ T{cur.month}/{cur.year}",
                    ),
                )

                for pid, qty, uprice, ldisc, lsub in lines:
                    db.execute(
                        """
                        INSERT INTO sales_order_details
                            (sales_order_id, product_id, quantity, unit_price, discount, subtotal)
                        VALUES (%s, %s, %s, %s, %s, %s)
                        """,
                        (so_id, pid, qty, uprice, ldisc, lsub),
                    )

                pay_code = f"PAY-DEMO26-{order_seq:04d}"
                db.execute(
                    """
                    INSERT INTO payments
                        (payment_code, sales_order_id, customer_id, amount_paid, payment_method, payment_date, notes)
                    VALUES (%s, %s, %s, %s, %s, %s, %s)
                    """,
                    (
                        pay_code,
                        so_id,
                        cust["customer_id"],
                        final_amt,
                        pay_method,
                        order_ts,
                        f"Thanh toán đơn {order_code}",
                    ),
                )

                total_revenue_inserted += final_amt
            cur += timedelta(days=1)

    # 3. Chạy dự báo ML LIVE_DB_SERIES để căn chỉnh tồn kho thành phẩm demo khớp đủ 4 ngưỡng cảnh báo
    forecast_now = get_bi_stock_demand_forecast()["data"]
    with DBContext() as db:
        mfg_date = (today - timedelta(days=10)).strftime("%Y-%m-%d")
        exp_date = (today + timedelta(days=355)).strftime("%Y-%m-%d")
        stock_adjustments = {}

        for item in forecast_now:
            code = str(item["product_code"])
            if code not in DEMO_TARGET_STOCK_RATIO:
                continue
            pid = item["product_id"]
            pred_30d = int(item["forecast_demand_30d"])
            cur_stock = int(item["current_stock"])
            target_stock = max(200, int(round(pred_30d * DEMO_TARGET_STOCK_RATIO[code])))

            if target_stock > cur_stock:
                add_qty = target_stock - cur_stock
                lot_code = f"LOT-DEMO26-{code}"
                db.execute(
                    """
                    INSERT INTO finished_goods_inventory
                        (product_id, lot_number, quantity_in_stock, manufactured_date, expiry_date, warehouse_location, warehouse_id, warehouse_name)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                    """,
                    (pid, lot_code, add_qty, mfg_date, exp_date, "Kho Thành Phẩm Trung Tâm - Khu A", 2, "Kho Thành Phẩm Miền Nam"),
                )
            elif target_stock < cur_stock:
                # Thu nhỏ các lô hiện có theo tỷ lệ nếu đang vượt ngưỡng mục tiêu demo
                rows = db.query(
                    "SELECT inventory_id, quantity_in_stock FROM finished_goods_inventory WHERE product_id = %s ORDER BY inventory_id ASC",
                    (pid,),
                )
                remaining_to_cut = cur_stock - target_stock
                for r in rows:
                    if remaining_to_cut <= 0:
                        break
                    q_row = int(r["quantity_in_stock"] or 0)
                    cut = min(q_row, remaining_to_cut)
                    db.execute(
                        "UPDATE finished_goods_inventory SET quantity_in_stock = %s WHERE inventory_id = %s",
                        (q_row - cut, r["inventory_id"]),
                    )
                    remaining_to_cut -= cut

            stock_adjustments[code] = {"pred_30d": pred_30d, "target_stock": target_stock}

    # 4. Đọc lại kết quả dự báo cuối cùng sau khi cân chỉnh kho
    final_forecast = get_bi_stock_demand_forecast()["data"]
    summary_rows = [
        {
            "code": f["product_code"],
            "stock": f["current_stock"],
            "demand_30d": f["forecast_demand_30d"],
            "days_of_supply": f["days_of_supply"],
            "status": f["status"],
            "mode": f.get("inference_data_mode"),
        }
        for f in final_forecast
    ]
    return {
        "orders_inserted": order_seq,
        "date_range": f"{start_day} -> {today}",
        "total_revenue_inserted": round(total_revenue_inserted, 2),
        "forecast_summary": summary_rows,
    }


if __name__ == "__main__":
    import json
    res = seed_demo_2026_data()
    print(json.dumps(res, ensure_ascii=False, indent=2))
