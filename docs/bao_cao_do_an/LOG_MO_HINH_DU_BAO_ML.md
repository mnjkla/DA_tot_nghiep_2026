# NHẬT KÝ KỸ THUẬT: MÔ HÌNH MÁY HỌC DỰ BÁO NHU CẦU 30 NGÀY (`GD_09`)

**Ngày cập nhật:** 2026-12-17  
**Phiên bản hệ thống:** Version 2.5.0  
**Module chính:** `backend/forecast_service.py` | **API:** `GET /api/bi/stock-demand-forecast`, `POST /api/bi/forecast/retrain`

---

## 1. Công nghệ & Thư viện sử dụng

| Thành phần | Công nghệ / Phiên bản | Vai trò trong mô-đun dự báo |
| :--- | :--- | :--- |
| **Ngôn ngữ & Runtime** | Python 3.14 (`backend/`) | Xử lý dữ liệu, huấn luyện, suy luận và phục vụ API |
| **Framework ML** | `scikit-learn 1.9.0` | Xây dựng `Pipeline`, `ColumnTransformer` (`OneHotEncoder`, `StandardScaler`) và huấn luyện 3 thuật toán đối chứng |
| **Thuật toán chính (được chọn)** | `HistGradientBoostingRegressor` | Mô hình Gradient Boosting dạng histogram (kiến trúc tương đương LightGBM), chạy offline 100% |
| **Thuật toán đối chứng** | `RandomForestRegressor`, `Ridge` | Đối chứng hiệu năng giữa mô hình cây phi tuyến và mô hình tuyến tính chuẩn hóa |
| **Xử lý dữ liệu chuỗi thời gian** | `pandas 3.0.5`, `numpy 2.5.1` | Tổng hợp chuỗi ngày liên tục, tạo biến trễ (`lag`), cửa sổ trượt (`rolling`), biến mùa vụ (`sin/cos`) |
| **Lưu trữ & Cache mô hình** | `joblib 1.5.3` | Tuần tự hóa pipeline + profile từng SKU ra `backend/models/demand_forecast.joblib` và `demand_forecast_metrics.json` |
| **Backend API & RBAC** | `FastAPI`, `Pydantic` | Cung cấp dữ liệu dự báo thời gian thực và chặn quyền `POST /api/bi/forecast/retrain` cho vai trò `ADMIN` / `GIAM_DOC` |
| **Frontend hiển thị** | `React 19`, `Vite 8.3.4`, `lucide-react` | Hiển thị banner mô hình (`MAE`, `RMSE`, `MAPE`), chỉ số `SS / ROP` theo sản phẩm và nút *Huấn luyện lại ML* trên `Dashboard.jsx` |
| **Kiểm thử tự động** | `unittest` (Python), `Vitest 5.0.4` + `@testing-library/react` | Kiểm thử huấn luyện, suy luận ML, fallback cold-start, RBAC `403` và giao diện Dashboard |

---

## 2. Nguồn dữ liệu đầu vào (Data Sources)

### 2.1. Dữ liệu huấn luyện lịch sử (`erp_dataset_csv/`)
* **Nguồn tệp CSV thực nghiệm trong repo:**
  * `erp_dataset_csv/sales_orders.csv`: **6.617 đơn hàng** từ `2024-01-01` đến `2025-12-31` (lọc các đơn `order_status == 'COMPLETED'`).
  * `erp_dataset_csv/sales_order_details.csv`: **13.306 dòng chi tiết đơn hàng** phân bổ trên 5 SKU chủ lực (`SP01`–`SP05`).
  * `erp_dataset_csv/products.csv`: thông số sản phẩm và thời gian giao hàng/sản xuất (`lead_time_days`: `2` ngày cho `SP01`–`SP03`, `3` ngày cho `SP04`–`SP05`).
* **Chuỗi ngày sau chuẩn hóa:** Lưới liên tục **731 ngày × 5 sản phẩm**, sau khi tạo biến trễ 30 ngày (`lag_30`) và mục tiêu tổng nhu cầu 30 ngày tiếp theo (`target_next_30d`) thu được **3.355 mẫu hợp lệ** (`2.895` mẫu huấn luyện trước `2025-09-01` và `460` mẫu kiểm định thời gian từ `2025-09-01` trở đi).

### 2.2. Dữ liệu vận hành thời gian thực (Live Database — `PostgreSQL 15` / `SQLite WAL`)
* **Tồn kho thành phẩm hiện tại:** Truy vấn bảng `finished_goods_inventory` (`SUM(quantity_in_stock)` theo `product_id`).
* **Sản lượng bán thực tế 30 ngày gần nhất:** Truy vấn bảng `sales_orders` + `sales_order_details` (`WHERE status = 'COMPLETED'`) trong DB đang chạy (`database/enterprise_erp.db` khi ở chế độ SQLite dự phòng hoặc PostgreSQL container cổng `5434`).
* **Cơ chế kết hợp khi suy luận (`predict_product_30d_demand`):**
  * Với 5 SKU đã huấn luyện (`SP01`–`SP05`): nếu DB live có từ `>= 10` ngày phát sinh đơn trong 30 ngày gần nhất (`LIVE_DB_SERIES`) thì lấy trực tiếp chuỗi 30 ngày từ DB live; nếu DB live là bản seed nhỏ ít đơn (hiện tại `database/enterprise_erp.db` có 48 đơn trong năm 2026) thì dùng cửa sổ mùa vụ cùng kỳ từ hồ sơ CSV kết hợp lượng đơn mới phát sinh trong DB live (`CSV_SEASONAL_BASELINE_PLUS_LIVE`).
  * Với sản phẩm mới chưa có dữ liệu lịch sử (`COLD_START`, ví dụ `e2e_pid` tạo mới trong test E2E): tự động chuyển về công thức dự phòng `HEURISTIC_FALLBACK` (`max(baseline, sold_qty * 1.25)`).

---

## 3. Đặc trưng đầu vào & Công thức kiểm soát tồn kho

* **Bài toán dự báo:** Direct 30-day Horizon (`target_next_30d` = tổng sản lượng bán trong `[t+1 .. t+30]`).
* **21 đặc trưng đầu vào:**
  * Định danh SKU: `product_code` (`OneHotEncoder`).
  * Lịch & mùa vụ Việt Nam: `month`, `dayofweek`, `dayofyear`, `quarter`, `is_weekend`, `is_tet_season` (tháng 1, 2, 12), `is_mid_autumn` (tháng 8, 9), `month_sin`, `month_cos`, `dow_sin`, `dow_cos`.
  * Trễ & xu hướng trượt nhân quả: `lag_1`, `lag_7`, `lag_14`, `lag_30`, `rolling_mean_7`, `rolling_mean_14`, `rolling_mean_30`, `rolling_std_30`, `trend_ratio`.
* **Công thức tồn kho an toàn & điểm đặt hàng lại (mức phục vụ 95%, $Z = 1,65$):**
  * Tồn kho an toàn: `SS = round(1.65 * sigma_d * sqrt(lead_time_days))`
  * Điểm đặt hàng lại: `ROP = round(d_tb * lead_time_days + SS)`

---

## 4. Kết quả huấn luyện & Đối chứng mô hình (Hold-out `2025-09-01` → `2025-12-01`)

| Mô hình | MAE (đơn vị/30 ngày) | RMSE (đơn vị/30 ngày) | MAPE (%) | R² | Trạng thái |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **`HistGradientBoostingRegressor`** | **2.571,32** | **3.333,22** | **14,84%** | **0,5894** | **Được chọn (Best RMSE)** |
| `RandomForestRegressor` | 2.572,08 | 3.349,52 | 14,72% | 0,5854 | Đối chứng |
| `Ridge` (Baseline tuyến tính) | 3.705,00 | 5.236,32 | 21,86% | -0,0132 | Đối chứng |
