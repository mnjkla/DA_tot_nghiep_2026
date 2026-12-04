# NOTE GHI NHẬN CÁC VẤN ĐỀ PHÁT HIỆN KHI CHẠY TEST TDD TOÀN LUỒNG (E2E)
**Ngày kiểm thử:** 01/12/2026  
**Kịch bản chạy:** Đóng vai **Giám Đốc (`ADMIN`)** điều phối toàn bộ nhân viên chạy khép kín 7 Seams từ: *Cấp tài khoản $\rightarrow$ Quảng cáo Flash Sale $\rightarrow$ Mua hàng & Nhập NVL $\rightarrow$ Sản xuất & BOM $\rightarrow$ Nghiệm thu & Nhập kho TP $\rightarrow$ Bán hàng B2B 6 bước + Đổi trả tách lỗi + B2C VietQR $\rightarrow$ Báo cáo BI & AI Copilot*.  
**Bộ kiểm thử áp dụng:** [backend/test_director_e2e_tdd.py](file:///d:/Đồ%20Án%20tốt%20nghiệp/backend/test_director_e2e_tdd.py) & [backend/test_backend.py](file:///d:/Đồ%20Án%20tốt%20nghiệp/backend/test_backend.py) trên CSDL **PostgreSQL (`localhost:5434`)**.

---

## I. CÁC LỖI NGHIÊM TRỌNG ĐÃ BẮT ĐƯỢC & XỬ LÝ TRIỆT ĐỂ TRONG LÚC CHẠY E2E

### 1. Lỗi sập API Trả hàng trên PostgreSQL (`MAX(numeric, numeric)` không tồn tại)
- **Hiện tượng (Seam 6):** Khi đại lý gửi yêu cầu trả hàng (`POST /api/distribution/dealer-requests/{id}/agent-request-return`), PostgreSQL báo lỗi `500 Internal Server Error` (`psycopg2.errors.UndefinedFunction: function max(numeric, numeric) does not exist`).
- **Nguyên nhân gốc:** Trong [backend/main.py](file:///d:/Đồ%20Án%20tốt%20nghiệp/backend/main.py), câu lệnh `UPDATE customers SET current_debt = MAX(0.0, current_debt - %s)` dùng hàm `MAX(a, b)` chỉ chạy được trên SQLite nhưng không hợp lệ trên PostgreSQL.
- **Cách khắc phục:** Tính toán `new_debt = max(0.0, round(curr_debt - refund_amount, 2))` bằng Python trước khi cập nhật CSDL, tương thích 100% cả PostgreSQL lẫn SQLite.

### 2. Lỗi cộng trùng tồn kho & cộng nhầm hàng lỗi khi Đổi trả hàng
- **Hiện tượng (Seam 6):** Đại lý trả 3 sản phẩm (trong đó có 1 sản phẩm bị lỗi/móp nắp và 2 sản phẩm còn nguyên vẹn). Nếu chỉ cộng tổng khi trả rồi lại phân loại ở kho, tổng tồn kho thành phẩm bị cộng sai lệch (+5 thay vì +2).
- **Nguyên nhân gốc:** Hàm `agent_request_return` trước đó cộng thẳng toàn bộ số lượng trả về `finished_goods_inventory` ngay khi đại lý vừa tạo phiếu trả, làm trùng với bước Thủ kho kiểm định tách hàng đạt chuẩn (`inspect_order_return`).
- **Cách khắc phục:** Bỏ thao tác cộng thẳng ở `agent_request_return`; chỉ tạo phiếu `order_returns` với trạng thái `inspection_status = 'PENDING_INSPECTION'`. Chỉ khi Thủ kho kiểm định phân loại tại `inspect_order_return` thì `good_quantity` (2 SP đạt chuẩn) mới cộng lại kho bán, còn `defect_quantity` (1 SP lỗi) tách riêng vào sổ `warehouse_loss_logs`.

### 3. Lỗi rớt xác thực Bearer Token cho toàn bộ tài khoản có dấu gạch dưới `_` (`dl_...`, `nv_...`)
- **Hiện tượng (Seam 1 & Seam 6):** Đại lý mới được hệ thống tự động cấp tài khoản qua `create_customer(auto_provision=True)` (mã đăng nhập mặc định dạng `dl_custcode` hoặc `dl_e2e_...`) đăng nhập thành công ở `POST /api/auth/login` nhưng khi gọi `GET /api/notifications` lại trả về rỗng (`0` thông báo).
- **Nguyên nhân gốc:** Token được sinh dưới dạng `token_{role}_{user_id}_{username}` (ví dụ `token_dai_ly_25_dl_e2e_123456`). Khi cắt chuỗi bằng `split("_")`, hàm `extract_user_from_token` trước đây lấy `parts[-1]` (`123456`) hoặc `parts[3:]` (`25_dl_e2e_123456`) vì tưởng `role` không chứa dấu `_` (trong khi `dai_ly`, `quan_ly_kho`, `quan_ly_phan_phoi` đều có dấu `_`). Kết quả là mọi tài khoản có dấu `_` trong username đều xác thực token thất bại!
- **Cách khắc phục:** Nâng cấp `extract_user_from_token` trong [backend/main.py](file:///d:/Đồ%20Án%20tốt%20nghiệp/backend/main.py) để tự động định vị đúng phần tử số `user_id` nằm giữa `role` và `username`, ghép toàn bộ phần sau làm `username` và đối chiếu cả `user_id` lẫn `LOWER(username)`.

### 4. Lỗi trùng mã chứng từ (`UniqueViolation`) do sinh số ngẫu nhiên 4 chữ số
- **Hiện tượng (Seam 4 & Seam 6):** Khi chạy nhiều luồng liên tiếp trên PostgreSQL, xuất hiện lỗi `psycopg2.errors.UniqueViolation: duplicate key value violates unique constraint "material_requisitions_req_code_key"` (tương tự với `order_code`, `receipt_code`).
- **Nguyên nhân gốc:** Nhiều API dùng `random.randint(1000, 9999)` (chỉ có 9.000 giá trị có thể sinh), gây xác suất trùng lặp rất cao theo hiệu ứng nghịch lý ngày sinh khi dữ liệu tăng dần. Ngoài ra khi thay thế 1 điểm bằng `uuid`, từng phát sinh sót tham chiếu `random` ở hàm `import_material_stock`.
- **Cách khắc phục:** Chuyển toàn bộ mã chứng từ (`PO-2026-`, `REQ-NVL-`, `SO-2026-`, `SO-STORE-`, `CUST-`, `PR-NVL-`, `PO-NVL-`, `IMP-NVL-`, `PAY-DEBT-`, `LOT-NVL-`) sang sử dụng `uuid.uuid4().hex[:6].upper()` (~16,7 triệu tổ hợp duy nhất) và xóa hoàn toàn `NameError` của `random`.

### 5. Thiếu trường `target_roles` khi Đại lý gửi yêu cầu nhập hàng mới
- **Hiện tượng (Seam 6):** Thông báo từ sự kiện `create_dealer_purchase_request` không khai báo `target_roles`, dẫn tới mặc định chỉ gửi cho `ADMIN,GIAM_DOC,DEV` mà bỏ sót `QUAN_LY_PHAN_PHOI` (người duyệt đơn trực tiếp).
- **Cách khắc phục:** Gán tường minh `"target_roles": "ADMIN,GIAM_DOC,QUAN_LY_PHAN_PHOI"` cho thông báo tạo yêu cầu nhập hàng đại lý.

---

## II. CÁC VẤN ĐỀ MỞ RỘNG ĐÃ ĐƯỢC XỬ LÝ TRIỆT ĐỂ SAU RÀ SOÁT SÂU (VÒNG 2)

1. **Xử lý nốt lỗi `MAX(...)` & phân loại kho trong `create_order_return` ([backend/main.py](file:///d:/Đồ%20Án%20tốt%20nghiệp/backend/main.py)):**
   - **Vấn đề:** Trước đó mới sửa `agent_request_return`, còn `create_order_return` (dùng khi nhân viên phân phối lập phiếu đổi trả bên `/sales`) vẫn gọi `MAX(0.0, current_debt - %s)` gây lỗi 500 trên PostgreSQL và thiếu trạng thái `PENDING_INSPECTION`.
   - **Đã khắc phục:** Chuyển sang tính `new_debt_val = max(0.0, round(curr_debt_val - amount_comp, 2))` bằng Python, dùng mã `RET-YYYYMMDD-<6 ký tự uuid>`, và đặt `inspection_status = 'PENDING_INSPECTION'`. Đã bổ sung kiểm chứng trực tiếp nhánh này trong [test_director_e2e_tdd.py](file:///d:/Đồ%20Án%20tốt%20nghiệp/backend/test_director_e2e_tdd.py).
2. **Xử lý tận gốc lỗi `Gemini AI HTTP 400 Bad Request` ([test_backend.py](file:///d:/Đồ%20Án%20tốt%20nghiệp/backend/test_backend.py) & [backend/.ai_config.json](file:///d:/Đồ%20Án%20tốt%20nghiệp/backend/.ai_config.json)):**
   - **Vấn đề:** Bài kiểm thử `test_v180_gemini_ai_configuration_api` ghi đè chuỗi key giả `"AIzaSyTestMockKeyForTddVerification123"` vào tệp cấu hình thật `backend/.ai_config.json` mà không khôi phục, khiến hệ thống báo Online giả và gặp HTTP 400 mỗi lần chat AI.
   - **Đã khắc phục:** Bọc khối `try ... finally` trong `test_v180_gemini_ai_configuration_api` để sao lưu và khôi phục nguyên trạng cấu hình; đồng thời xóa key giả khỏi `backend/.ai_config.json` về trạng thái sạch `SEMANTIC_RAG_OFFLINE`.
3. **Thay thế toàn bộ 6 chỗ sinh mã 4 số `random.randint` còn sót sang `uuid`:**
   - **Đã khắc phục:** Cập nhật hết các hàm `execute_ai_strategy`, `save_customer_profile`, `import_tabular_data_file` và `upload_or_register_cloud_image` trong [backend/main.py](file:///d:/Đồ%20Án%20tốt%20nghiệp/backend/main.py) dùng `uuid.uuid4().hex[:6].upper()`, triệt tiêu hoàn toàn nguy cơ trùng khóa `UNIQUE`.
4. **Dọn sạch dữ liệu rác E2E trên PostgreSQL & Tự động cleanup sau test:**
   - **Đã khắc phục:** Dọn sạch toàn bộ bản ghi `SP_E2E_...` cũ khỏi PostgreSQL đưa về đúng **5 sản phẩm gốc chuẩn** (`SP01`–`SP05`), đồng thời bổ sung khối `finally:` dọn sạch theo đúng thứ tự khóa ngoại ngay trong [test_director_e2e_tdd.py](file:///d:/Đồ%20Án%20tốt%20nghiệp/backend/test_director_e2e_tdd.py).
5. **Đồng bộ hiển thị trạng thái Kiểm định Kho trên giao diện Phân phối ([Sales.jsx](file:///d:/Đồ%20Án%20tốt%20nghiệp/frontend/src/pages/Sales.jsx)):**
   - **Đã khắc phục:** Bổ sung badge `⏳ Chờ kho kiểm định phân loại` hoặc `Kho: +X Đạt / Y Lỗi` tại tab Đổi trả của `/sales` để bộ phận Phân phối theo dõi đồng bộ với Thủ kho.

---

## III. KẾT QUẢ XÁC THỰC SAU KHI XỬ LÝ TOÀN BỘ

- **Backend Unit + Director E2E Tests:** **48/48 tests PASS 100%** trên PostgreSQL container trong **7.067s** ([test_backend.py](file:///d:/Đồ%20Án%20tốt%20nghiệp/backend/test_backend.py) + [test_director_e2e_tdd.py](file:///d:/Đồ%20Án%20tốt%20nghiệp/backend/test_director_e2e_tdd.py)) — không còn cảnh báo HTTP 400 Gemini mock key.
- **Trạng thái CSDL & Cấu hình sau test:** Còn đúng **5 sản phẩm gốc chuẩn**, `.ai_config.json` sạch (`engine_mode = SEMANTIC_RAG_OFFLINE`).
- **Frontend Component Tests (Vitest):** **17/17 tests PASS 100%** (5/5 test files).
- **Production Build (Vite):** Hoàn tất thành công trong **1.35s**.
