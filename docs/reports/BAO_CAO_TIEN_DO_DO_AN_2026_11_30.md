# BÁO CÁO TIẾN ĐỘ THỰC HIỆN ĐỒ ÁN TỐT NGHIỆP
**Đợt báo cáo:** Định kỳ Tháng 11/2026  
**Ngày báo cáo:** 30/11/2026  
**Đề tài:** Hệ thống Quản trị Doanh nghiệp (ERP & BI) Ngành Yến Sào & Cà Phê Tích hợp Trí tuệ Nhân tạo (Semantic RAG, AI Demand Forecasting, B2B/B2C Commerce & Multi-Tier RBAC)  
**Nhóm sinh viên thực hiện:**
- **Trần Quốc Bảo** — MSSV: [Điền MSSV]
- **Nguyễn Hồ Quang Minh** — MSSV: [Điền MSSV]  
**Giảng viên hướng dẫn:** [Điền tên Giảng viên hướng dẫn]  
**Phiên bản hệ thống hiện tại:** `v2.3.0` (Cập nhật ngày 01/12/2026 - Sẵn sàng bảo vệ tốt nghiệp)

---

## I. MỤC TIÊU & TỔNG QUAN TIẾN ĐỘ HỆ THỐNG

### 1. Phạm Vi Nghiệp Vụ Chuỗi Cung Ứng
Hệ thống giải quyết bài toán quản trị vận hành toàn diện cho doanh nghiệp sản xuất và phân phối 05 dòng sản phẩm chiến lược:
1. **Yến Lọ Chưng Đường Phèn (70ml)** (Thùng 24 lọ - Định hướng tiêu thụ Miền Bắc)
2. **Yến Chai Nguyên Chất (300ml)** (Thùng 12 chai - Dòng quà biếu cao cấp Miền Trung)
3. **Yến Lon Uống Liền (190ml)** (Thùng 24 lon - Giải nhiệt thể thao Miền Nam)
4. **Cháo Yến Thịt Bằm (50g)** (Thùng 30 gói - Bữa sáng dinh dưỡng)
5. **Cà Phê Phin Giấy Premium (15g)** (Thùng 20 hộp - Cà phê nguyên chất Cầu Đất)

**Chuỗi cung ứng số hóa khép kín:**
$$\text{Thu mua NVL} \longrightarrow \text{Khai báo BOM \& Lệnh SX} \longrightarrow \text{Kiểm soát Xưởng \& Kho Lô} \longrightarrow \text{Phân phối Đại lý 6 Bước} \longrightarrow \text{Storefront VietQR} \longrightarrow \text{BI Dashboard \& AI Forecasting}$$

### 2. Tóm Tắt Đánh Giá Tiến Độ Chung
* **Khối lượng công việc hoàn thành:** Đạt **100%** khối lượng đề tài theo yêu cầu chuẩn hóa luồng nghiệp vụ.
* **Cơ sở dữ liệu:** Hoàn thiện 27 bảng quan hệ chuẩn hóa trên PostgreSQL container (hỗ trợ SQLite Hybrid Fallback), mở rộng quản lý Lô NVL, Lịch sử BOM, Phiếu thiếu NVL và Sổ theo dõi hao hụt.
* **Kiểm thử tự động (TDD):** **47/47 bài kiểm thử Backend PASS 100%**; **17/17 bài kiểm thử Frontend Component PASS 100%**.
* **Đóng gói sản phẩm:** Bản build SPA hoàn tất tối ưu hóa chỉ trong **1.02s**.

---

## II. BÁO CÁO CHI TIẾT TỪNG CHỨC NĂNG THEO TỪNG LOẠI TÁC NHÂN

```mermaid
flowchart TD
    subgraph Tác Nhân Điều Hành & Khai Thác
        A["1. Ban Giám Đốc / Admin\n(BI Dashboard & AI Forecasting)"]
    end
    subgraph Tác Nhân Vận Hành Nội Bộ
        B["2. Quản Lý Kho & Logistics\n(Đa kho, NCC, Nghiệm thu TP)"]
        C["3. Quản Đốc Sản Xuất\n(Xưởng, Phiên bản BOM, Lệnh SX)"]
        D["4. Quản Lý Phân Phối / Tiếp Thị\n(Data Isolation, Bàn giao địa bàn)"]
    end
    subgraph Tác Nhân Thị Trường & Thương Mại
        E["5. Đại Lý Phân Phối B2B\n(Cổng B2B, 6 bước đặt hàng, Chuông riêng)"]
        F["6. Khách Hàng B2C\n(Storefront, Cá nhân hóa, VietQR)"]
    end
    A --- B
    B <--> C
    B <--> D
    D <--> E
    D --- F
```

---

### 1. TÁC NHÂN: BAN GIÁM ĐỐC / ADMIN CẤP CAO (`GIAM_DOC`, `ADMIN`)
*Tài khoản thử nghiệm:* `admin` / `admin123` hoặc `giamdoc` / `giamdoc123`

| Mã Chức Năng | Tên Chức Năng | Tình Trạng Thực Hiện | Chi Tiết Nghiệp Vụ & Kết Quả Đạt Được |
| :--- | :--- | :---: | :--- |
| **GD_01** | **Toàn quyền giám sát hệ thống (Read-Only)** | **Hoàn thành 100%** | Truy cập toàn bộ 7 phân hệ (`/`, `/production`, `/inventory`, `/bom`, `/sales`, `/customers`, `/dealer-portal`) để kiểm tra dữ liệu mà không làm sai lệch số liệu vận hành. |
| **GD_02** | **Quản lý danh mục nhân sự & phân quyền RBAC** | **Hoàn thành 100%** | Tab "Nhân Sự & Phân Quyền Nội Bộ" tại trang Khách hàng: tra cứu danh sách 9 tài khoản nhân sự, phân quyền vai trò, mở/khóa tài khoản và đặt lại mật khẩu. |
| **GD_06** | **Bộ lọc thời gian động cho chỉ số KPI tài chính** | **Hoàn thành 100%** | Bộ lọc Ngày bắt đầu - Ngày kết thúc trên Dashboard: tự động cập nhật doanh thu thuần, chi phí giá vốn, lợi nhuận gộp và tỷ suất biên lợi nhuận. |
| **GD_07** | **Bảng theo dõi Lợi nhuận & Công nợ từng khách hàng** | **Hoàn thành 100%** | Phân tích chi tiết doanh thu, giá vốn, lãi gộp và dư nợ tín dụng thực tế của từng đại lý, có ô tìm kiếm tức thì. |
| **GD_08** | **Trợ lý Semantic RAG AI Copilot** | **Hoàn thành 100%** | Drawer AI hỗ trợ hỏi đáp tự nhiên, trích xuất số liệu trực tiếp từ CSDL CSDL nội bộ, phản hồi kèm nguồn dữ liệu kiểm chứng. |
| **GD_09** | **AI Dự báo Nhu cầu & Cảnh báo Tồn kho 30 ngày** | **Hoàn thành 100%** | Mô hình dự báo chuỗi thời gian đối soát tồn kho với nhu cầu 30 ngày: phân loại nhãn cảnh báo Đỏ (Thiếu hàng), Vàng (An toàn), Xanh (Dư thừa) kèm nút 1-chạm *"Lập Lệnh Sản Xuất Ngay"*. |

---

### 2. TÁC NHÂN: QUẢN LÝ KHO (TRƯỞNG KHO - `QUAN_LY_KHO`)
*Tài khoản thử nghiệm:* `kho` / `kho123` — *Bố cục Sidebar 4 phân mục chuyên trách (đã loại bỏ `Sản xuất & Xưởng`, `Cổng Bán Hàng`, và bỏ chức năng `Lập đơn bán hàng mới`)*

| Mã Chức Năng | Tên Chức Năng | Tình Trạng Thực Hiện | Chi Tiết Nghiệp Vụ & Kết Quả Đạt Được |
| :--- | :--- | :---: | :--- |
| **QLK_01** | **Kho và Nhà cung cấp** | **Hoàn thành 100%** | Quản lý đa kho (`warehouses`) và danh sách nhà cung cấp (`suppliers`): thêm mới, chỉnh sửa thông tin kho/NCC, xem lịch sử nhập xuất từng kho. |
| **QLK_02** | **Danh mục NVL có trong kho & Nhập mua NVL** | **Hoàn thành 100%** | Hiển thị đầy đủ Số lượng, **Số lô**, **Ngày nhập**, **Hạn sử dụng**, **Vị trí kho**. Tạo lệnh mua NVL trực tiếp từ NCC. |
| **QLK_03** | **Xét duyệt xuất kho NVL theo Lệnh SX (3 nhánh)** | **Hoàn thành 100%** | Mở xem chi tiết danh sách NVL theo BOM; hỗ trợ 3 nút quyết định: **Chấp nhận duyệt xuất**, **Hẹn để bổ sung NVL** (kèm ngày dự kiến) và **Từ chối**. |
| **QLK_04** | **Xét duyệt mua thêm NVL thiếu từ Lệnh SX** | **Hoàn thành 100%** | Tiếp nhận tự động danh sách NVL thiếu khi hẹn bổ sung; duyệt mua thêm để cộng tồn kho và mở khóa cho Lệnh SX tiếp tục. |
| **QLK_05** | **Danh mục TP & Xét duyệt nhập kho TP** | **Hoàn thành 100%** | Xem tồn kho TP theo Lô/NSX/HSD/Kho lưu trữ. Khi xưởng gửi lệnh nhập kho TP, Thủ kho **chọn trực tiếp Kho lưu trữ**, cấp Lô/NSX/HSD và duyệt. |
| **QLK_06** | **Lịch sử các Lệnh SX đã được nhập kho** | **Hoàn thành 100%** | Lưu danh sách các Lệnh SX đã nhập kho (thay thế hoàn toàn menu Sản xuất & Xưởng): thông tin cơ bản lệnh SX, **Ngày duyệt nhập kho TP** và **Kho đang lưu trữ TP**. |
| **QLK_07** | **Xuất kho TP theo đơn đại lý** | **Hoàn thành 100%** | Tiếp nhận lệnh yêu cầu xuất kho từ Phân phối; kiểm tra tồn kho và lập phiếu xuất kho (`DISP-DLR-...`). Không tham gia tạo đơn bán hàng. |
| **QLK_08** | **Xử lý Đổi trả hàng & Theo dõi hao hụt** | **Hoàn thành 100%** | Kiểm định phân loại hàng trả: **SL đạt chuẩn** (cộng lại kho bán) và **SL lỗi/hỏng** (tách riêng ghi vào `warehouse_loss_logs` theo dõi hao hụt). |
| **QLK_09** | **Tạo báo cáo & Cảnh báo AI** | **Hoàn thành 100%** | Xuất báo cáo tồn kho PDF / bản in tiêu chuẩn, lịch sử phiếu xuất nhập và cảnh báo thiếu/dư hàng 30 ngày từ AI. |

---

### 3. TÁC NHÂN: QUẢN ĐỐC SẢN XUẤT (`QUAN_DOC_SAN_XUAT`)
*Tài khoản thử nghiệm:* `sanxuat` / `sanxuat123` — *Bố cục Sidebar 5 phân mục chuẩn hóa theo quy trình xưởng*

| Mã Chức Năng | Tên Chức Năng | Tình Trạng Thực Hiện | Chi Tiết Nghiệp Vụ & Kết Quả Đạt Được |
| :--- | :--- | :---: | :--- |
| **QDSX_01** | **Sản phẩm & Định mức BOM (Lưu lịch sử phiên bản)** | **Hoàn thành 100%** | Thêm/Sửa thông tin sản phẩm (mã SP, ĐVT, quy cách, giá vốn, giá bán); thiết lập BOM và tự động lưu lịch sử phiên bản (`ddmmyy_vX`) để không sai lệch lệnh cũ. |
| **QDSX_02** | **Xưởng sản xuất & Lịch sử xưởng** | **Hoàn thành 100%** | Thêm/Sửa/Xem thông tin xưởng (ID xưởng, tên xưởng, người đại diện, liên hệ — loại bỏ quản lý công nhân). Tab Lịch sử sản xuất xem các lệnh đã hoàn thành & tỷ lệ đạt chuẩn từng xưởng. |
| **QDSX_03** | **Tạo lệnh SX & Dự toán NVL theo BOM** | **Hoàn thành 100%** | Đăng ký lệnh SX mới gán phân xưởng, ngày bắt đầu, deadline, tự tính tổng NVL dự kiến và gửi yêu cầu xuất NVL sang Quản lý Kho. |
| **QDSX_04** | **Theo dõi 1 chiều, Form Nghiệm thu & Tạo lệnh nhập kho** | **Hoàn thành 100%** | Luồng trạng thái 1 chiều: Chờ duyệt NVL $\rightarrow$ Đang sản xuất $\rightarrow$ Hoàn thành / Hủy. Khi chọn Hoàn thành, mở **Form Nghiệm thu** nhập SL đạt chuẩn, SL hao hụt (tự tính tỷ lệ đạt) và bấm **"Tạo lệnh nhập kho"** gửi sang Thủ kho. |
| **QDSX_05** | **Yêu cầu lệnh SX bổ sung từ Đại lý** | **Hoàn thành 100%** | Hiển thị các đơn đại lý thiếu tồn kho từ Phân phối chuyển sang; Quản đốc bấm **Duyệt SX & Hẹn ngày giao** (đẩy vào Các lệnh hiện tại) hoặc **Từ chối**. |
| **QDSX_06** | **Báo cáo tổng kết sản lượng & Hao hụt** | **Hoàn thành 100%** | Bảng thống kê sản lượng hoàn thành, tỷ lệ thành phẩm đạt chuẩn / hao hụt theo tháng và theo từng sản phẩm, hỗ trợ xuất PDF. |

---

### 4. TÁC NHÂN: QUẢN LÝ PHÂN PHỐI / TIẾP THỊ B2B (`QUAN_LY_PHAN_PHOI`)
*Tài khoản thử nghiệm:* `phanphoi` / `phanphoi123` (Miền Nam), `tiepthi1` / `tiepthi123` (Miền Bắc)

| Mã Chức Năng | Tên Chức Năng | Tình Trạng Thực Hiện | Chi Tiết Nghiệp Vụ & Kết Quả Đạt Được |
| :--- | :--- | :---: | :--- |
| **PP_01** | **Bật/Tắt trạng thái kinh doanh sản phẩm** | **Hoàn thành 100%** | Quản lý chuyển đổi trạng thái "Đang bán / Ngừng bán"; tự động ẩn sản phẩm ngừng bán trên giao diện lập đơn hàng. |
| **PP_02** | **Chính sách giá theo nhóm khách hàng** | **Hoàn thành 100%** | Thiết lập bảng giá phân tầng: Giá bán lẻ đề xuất, Giá bán sỉ đại lý B2B, Giá phân phối cấp 1. |
| **PP_03** | **Quản lý chi tiết & chỉnh sửa hồ sơ đối tác** | **Hoàn thành 100%** | Xem hồ sơ đầy đủ, cập nhật thông tin liên hệ, điều chỉnh hạn mức tín dụng công nợ và địa chỉ giao hàng. |
| **PP_04** | **Bảo mật phân quyền dữ liệu đại lý (Data Isolation)** | **Hoàn thành 100%** | Nhân viên tiếp thị khu vực nào chỉ nhìn thấy và quản lý đại lý thuộc địa bàn của mình qua bảng `staff_agent_assignments`. |
| **PP_05** | **Khởi tạo đại lý & cấp tài khoản B2B tự động** | **Hoàn thành 100%** | Tiếp thị chủ động thêm đại lý, tự động nhận diện khu vực theo nhân viên tạo và cấp ngay tài khoản portal với mật khẩu mặc định. |
| **PP_06** | **Chuyển giao quyền tiếp quản đại lý (`transfer-manager`)** | **Hoàn thành 100%** | Bàn giao đại lý cho nhân sự khác phụ trách kèm tùy chọn tự động cập nhật lại vùng miền địa bàn; chặn HTTP 403 nếu tài khoản khác can thiệp trái phép. |
| **PP_07** | **Thu hồi và tất toán công nợ B2B** | **Hoàn thành 100%** | Ghi nhận phiếu thu `PAY-DEBT-...`, tự động cấn trừ dư nợ và đẩy thông báo xác nhận thanh toán trực tiếp cho đại lý. |

---

### 5. TÁC NHÂN: ĐẠI LÝ PHÂN PHỐI B2B (`DAI_LY`)
*Tài khoản thử nghiệm:* `daily1` / `daily123`

| Mã Chức Năng | Tên Chức Năng | Tình Trạng Thực Hiện | Chi Tiết Nghiệp Vụ & Kết Quả Đạt Được |
| :--- | :--- | :---: | :--- |
| **DL_01** | **Cổng B2B Portal chuyên biệt (`/dealer-portal`)** | **Hoàn thành 100%** | Đăng nhập chuyển thẳng vào cổng đặt hàng B2B; giao diện tối giản tập trung vào danh mục sỉ, hạn mức tín dụng và dư nợ. |
| **DL_02** | **Chuông thông báo cách ly 100% (Version 2.2.5)** | **Hoàn thành 100%** | Khắc phục triệt để lỗi rò rỉ: Chặn hoàn toàn các cảnh báo nhập kho NVL, kiểm kê, lệnh sản xuất nội bộ. Đại lý chỉ nhận thông báo giao vận đơn hàng, phiếu thu nợ và phiếu đổi trả của riêng mình. |
| **DL_03** | **Quy trình 6 bước: Khởi tạo yêu cầu nhập hàng (B1)** | **Hoàn thành 100%** | Đại lý chọn quy cách thùng, số lượng cần nhập, kiểm tra thành tiền và gửi yêu cầu (`CHO_PHAN_PHOI_DUYET`). |
| **DL_04** | **Quy trình 6 bước: Theo dõi tiến độ duyệt & xuất kho (B2-B4)**| **Hoàn thành 100%** | Xem tiến độ theo thời gian thực: Phân phối duyệt chuyển kho (`CHO_KHO_XUAT`), Kho duyệt xuất hàng (`DANG_GIAO_HANG`). |
| **DL_05** | **Quy trình 6 bước: Xác nhận nhận hàng thành công (B5)** | **Hoàn thành 100%** | Khi nhận đủ hàng, đại lý bấm *"Xác nhận nhận hàng"* để hoàn tất đơn hàng (`HOAN_THANH`). |
| **DL_06** | **Quy trình 6 bước: Phiếu yêu cầu đổi trả hàng lỗi (B6)** | **Hoàn thành 100%** | Nếu hàng bị lỗi/vỡ, đại lý gửi phiếu trả hàng: hệ thống tự động cấn trừ hoàn lại công nợ đại lý và hoàn nhập hàng về kho. |

---

### 6. TÁC NHÂN: KHÁCH HÀNG MUA SẮM B2C (STOREFRONT)
*Truy cập trực tiếp tại:* `/store`

| Mã Chức Năng | Tên Chức Năng | Tình Trạng Thực Hiện | Chi Tiết Nghiệp Vụ & Kết Quả Đạt Được |
| :--- | :--- | :---: | :--- |
| **SF_01** | **Cá nhân hóa vùng miền ngầm tinh tế (Version 2.2.4)** | **Hoàn thành 100%** | Gỡ bỏ hoàn toàn thanh chọn vùng miền thủ công và nút kích hoạt B2B gây chia rẽ vùng miền. Tự động nhận diện ưu tiên sản phẩm theo tài khoản khách hàng (Bắc: yến chưng mùa đông; Trung: quà biếu; Nam: yến lon giải nhiệt). |
| **SF_02** | **Thông tin khách hàng tinh gọn 1-chạm** | **Hoàn thành 100%** | Gỡ bỏ khung viền to choán màn hình; thay bằng badge nhỏ gọn `● Tên (SĐT)` cạnh Giỏ hàng; chỉ hỏi thông tin một lần khi thanh toán. |
| **SF_03** | **Thanh toán tự động mã VietQR Napas247** | **Hoàn thành 100%** | Tự động sinh mã VietQR chuẩn ngân hàng với đúng số tài khoản, số tiền và cú pháp mã đơn hàng duy nhất để đối soát tự động. |
| **SF_04** | **Tra cứu đánh giá người mua & Chatbot tư vấn** | **Hoàn thành 100%** | Xem đánh giá thực tế của khách hàng đã mua; Chatbot AI tư vấn sản phẩm và hỗ trợ mua hàng 1-click. |

---

### 7. QUY TRÌNH PHỐI HỢP: THU MUA NGUYÊN VẬT LIỆU & HOẠCH ĐỊNH SẢN XUẤT (PROCUREMENT & PRODUCTION - v2.3.0)

Quy trình luân chuyển khép kín giữa **Quản Lý Kho (`kho`)** và **Quản Đốc Sản Xuất (`sanxuat`)** (hỗ trợ xử lý thiếu NVL tự động, nghiệm thu tỷ lệ tiêu hao tại xưởng và phân loại hàng đổi trả):

```mermaid
sequenceDiagram
    autonumber
    actor QDSX as Quản Đốc Sản Xuất (sanxuat)
    actor QLK as Quản Lý Kho (kho)
    actor DL as Đại Lý / Phân Phối

    Note over QDSX: Bước 1: Định mức BOM & Lập Lệnh SX
    QDSX->>QDSX: 1a. Cập nhật sản phẩm / BOM -> Lưu lịch sử phiên bản (ddmmyy_vX)
    QDSX->>QLK: 1b. Tạo "Lệnh SX" (kèm Xưởng, Deadline) -> Gửi "Yêu cầu xuất NVL"

    Note over QLK: Bước 2: Thủ kho xét duyệt xuất NVL (3 nhánh)
    QLK->>QLK: 2a. Mở xem chi tiết danh sách NVL đối chiếu tồn kho
    alt Thiếu NVL
        QLK->>QLK: 2b. Bấm "Hẹn để bổ sung NVL" -> Tự động sinh lệnh mua thêm NVL thiếu
        QLK->>QLK: 2c. Duyệt mua thêm NVL từ NCC -> Cộng tồn kho NVL theo Lô/HSD
    end
    QLK->>QDSX: 2d. Chấp nhận duyệt xuất NVL -> Lệnh chuyển ĐANG SẢN XUẤT

    Note over QDSX,QLK: Bước 3: Nghiệm thu xưởng & Nhập kho thành phẩm
    QDSX->>QDSX: 3a. Bấm "Hoàn thành" -> Nhập Form Nghiệm thu (Đạt chuẩn vs Hao hụt, tính % đạt)
    QDSX->>QLK: 3b. Bấm "Tạo lệnh nhập kho TP" gửi sang Quản Lý Kho
    QLK->>QLK: 3c. Chọn trực tiếp Kho lưu trữ TP, cấp Số Lô/NSX/HSD -> Trạng thái "Đã nhập kho"
    QLK->>QLK: 3d. Lưu vào "Lịch sử lệnh SX đã nhập kho" (kèm ngày duyệt & kho lưu trữ)

    Note over DL,QLK: Bước 4: Xuất kho Đại lý & Kiểm định đổi trả
    DL->>QLK: 4a. Phân phối chuyển lệnh xuất kho -> Kho lập phiếu xuất kho giao đại lý
    DL->>QLK: 4b. Hàng lỗi trả về -> Thủ kho phân loại: Đạt chuẩn (cộng kho bán) / Lỗi (Sổ hao hụt)
```

---

## III. KẾT QUẢ KIỂM THỬ HỆ THỐNG & ĐỘ ỔN ĐỊNH

### 1. Kiểm Thử Backend TDD ([backend/test_backend.py](file:///d:/Đồ%20Án%20tốt%20nghiệp/backend/test_backend.py))
- **Tổng số test cases:** **47/47 tests PASS 100%** (Thời gian thực thi: **7.03 giây** trên PostgreSQL container).
- Các kịch bản kiểm thử mới bổ sung trong Version 2.3.0:
  - `test_v230_warehouse_defer_and_purchase_shortage_workflow`: Hẹn bổ sung NVL $\rightarrow$ Tự động sinh phiếu mua thêm NVL thiếu $\rightarrow$ Duyệt nhập kho NVL.
  - `test_v230_production_inspect_receive_warehouse_history`: Nghiệm thu xưởng tính tỷ lệ đạt chuẩn $\rightarrow$ Thủ kho chọn kho duyệt nhập kho $\rightarrow$ Ghi nhận lịch sử kèm tên kho & ngày duyệt.
  - `test_v230_return_inspection_split_good_and_defect`: Kiểm định đổi trả tách hàng đạt chuẩn (cộng tồn kho) và hàng lỗi (ghi sổ hao hụt `warehouse_loss_logs`).
  - `test_v230_dealer_shortage_decision_by_production_manager`: Quản đốc duyệt yêu cầu SX bổ sung từ đại lý, hẹn ngày giao & lập Lệnh SX.

### 2. Kiểm Thử Giao Diện Frontend ([App.test.jsx](file:///d:/Đồ%20Án%20tốt%20nghiệp/frontend/src/App.test.jsx), [Production.test.jsx](file:///d:/Đồ%20Án%20tốt%20nghiệp/frontend/src/pages/Production.test.jsx), [Storefront.test.jsx](file:///d:/Đồ%20Án%20tốt%20nghiệp/frontend/src/pages/Storefront.test.jsx))
- **Tổng số test cases:** **17/17 tests PASS 100%** (5/5 test files).
- Bao phủ: Tách biệt Sidebar 4 mục của Quản lý kho (ẩn Sản xuất & Cổng bán hàng), Sidebar 5 mục của Quản đốc SX, luồng Production & Sales & Storefront.

### 3. Đóng Gói Ứng Dụng (Production Build)
```bash
vite build
✓ 2509 modules transformed.
dist/index.html                   0.68 kB │ gzip: 0.42 kB
dist/assets/index-DU8T98_S.css   11.82 kB │ gzip: 3.09 kB
dist/assets/index-QncMP_Ge.js  1,126.47 kB │ gzip: 294.50 kB
✓ built in 1.02s
```

---

## IV. KẾ HOẠCH BẢO VỆ ĐỒ ÁN & CÔNG VIỆC TIẾP THEO

1. **Chuẩn bị Slide Thuyết Trình:** Hoàn thiện slide báo cáo dựa trên kịch bản 6 tác nhân và chuỗi quy trình 6 bước đại lý.
2. **Kịch bản Demo Trực Tiếp:** Sử dụng tài liệu [Kịch Bản Báo Cáo 6 Tác Nhân](file:///C:/Users/minhy/.gemini/antigravity/brain/0c257973-ae9c-4e13-a1ba-22540ac316da/kich_ban_bao_cao_tung_tac_nhan.md) để phân công vai diễn giữa các thành viên khi trình diễn trước Hội đồng.
3. **Đóng Gói Triển Khai:** Chuẩn bị sẵn môi trường Docker Compose (PostgreSQL, n8n, FastAPI, React) trên laptop cá nhân phục vụ demo ngoại tuyến (Offline) mượt mà với cơ chế SQLite Fallback.
