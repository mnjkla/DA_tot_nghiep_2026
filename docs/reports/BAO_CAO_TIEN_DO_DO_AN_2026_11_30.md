# BÁO CÁO TIẾN ĐỘ THỰC HIỆN ĐỒ ÁN TỐT NGHIỆP
**Đợt báo cáo:** Định kỳ Tháng 11/2026  
**Ngày báo cáo:** 30/11/2026  
**Đề tài:** Hệ thống Quản trị Doanh nghiệp (ERP & BI) Ngành Yến Sào & Cà Phê Tích hợp Trí tuệ Nhân tạo (Semantic RAG, AI Demand Forecasting, B2B/B2C Commerce & Multi-Tier RBAC)  
**Nhóm sinh viên thực hiện:**
- **Trần Quốc Bảo** — MSSV: [Điền MSSV]
- **Nguyễn Hồ Quang Minh** — MSSV: [Điền MSSV]  
**Giảng viên hướng dẫn:** [Điền tên Giảng viên hướng dẫn]  
**Phiên bản hệ thống hiện tại:** `v2.2.5` (Sẵn sàng bảo vệ tốt nghiệp)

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
* **Khối lượng công việc hoàn thành:** Đạt **98%** tổng khối lượng đề tài.
* **Cơ sở dữ liệu:** Hoàn thiện 25 bảng quan hệ chuẩn hóa trên PostgreSQL container (hỗ trợ SQLite Hybrid Fallback).
* **Kiểm thử tự động (TDD):** **43/43 bài kiểm thử Backend PASS 100%**; **15/15 bài kiểm thử Frontend Component PASS 100%**.
* **Đóng gói sản phẩm:** Bản build SPA hoàn tất tối ưu hóa chỉ trong **1.36s**, độ trễ API dưới 50ms.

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

### 2. TÁC NHÂN: QUẢN LÝ KHO & LOGISTICS (`QUAN_LY_KHO`)
*Tài khoản thử nghiệm:* `kho` / `kho123`

| Mã Chức Năng | Tên Chức Năng | Tình Trạng Thực Hiện | Chi Tiết Nghiệp Vụ & Kết Quả Đạt Được |
| :--- | :--- | :---: | :--- |
| **QLK_01** | **Quản lý danh mục Nhà cung cấp NVL** | **Hoàn thành 100%** | Tab Quản lý Nhà cung cấp: CRUD thông tin nhà cung ứng, theo dõi mã số thuế, đánh giá độ tin cậy và trạng thái hợp tác. |
| **QLK_02** | **Quản lý Danh mục Các Kho Hàng** | **Hoàn thành 100%** | Quản lý đa kho (Kho NVL trung tâm, Kho thành phẩm), phân công thủ kho quản lý, theo dõi số điện thoại liên hệ và lịch sử giao dịch. |
| **QLK_04** | **Phiếu nhập kho mua NVL chuẩn hóa** | **Hoàn thành 100%** | Tạo phiếu nhập kho mua nguyên vật liệu từ nhà cung cấp (chọn dropdown trực tiếp), tự động tính chi phí và tăng tồn kho NVL. |
| **QLK_05** | **Duyệt cấp phát NVL cho Lệnh sản xuất** | **Hoàn thành 100%** | Quy trình kiểm soát 2 bước: Xưởng yêu cầu -> Thủ kho kiểm tra thực tế và bấm duyệt xuất NVL theo định mức BOM. |
| **QLK_06** | **Nghiệm thu nhập kho Thành phẩm sau sản xuất** | **Hoàn thành 100%** | Sau khi xưởng hoàn thành lệnh SX, Thủ kho kiểm tra quy cách và bấm *"Duyệt Nhập Kho Thành Phẩm"*, ghi nhận mã Lô, NSX, HSD vào kho thành phẩm. |
| **QLK_08** | **Menu nghiệp vụ Xuất Kho & Đổi Trả** | **Hoàn thành 100%** | Tự động đổi tên menu `/sales` thành "Xuất Kho & Đổi Trả" khi đăng nhập tài khoản Kho; ẩn các chức năng thương mại không thuộc phạm vi. |
| **QLK_10** | **In & Xuất báo cáo tồn kho PDF tiêu chuẩn** | **Hoàn thành 100%** | Tích hợp nút xuất báo cáo kiểm kê tồn kho dạng PDF chuẩn in ấn ký duyệt bên cạnh file Excel `.xlsx`. |

---

### 3. TÁC NHÂN: QUẢN ĐỐC SẢN XUẤT (`QUAN_DOC_SAN_XUAT`)
*Tài khoản thử nghiệm:* `sanxuat` / `sanxuat123`

| Mã Chức Năng | Tên Chức Năng | Tình Trạng Thực Hiện | Chi Tiết Nghiệp Vụ & Kết Quả Đạt Được |
| :--- | :--- | :---: | :--- |
| **QDSX_02** | **Quản lý Định mức BOM & Đánh số phiên bản** | **Hoàn thành 100%** | Cho phép điều chỉnh định mức kỹ thuật tiêu hao; khi lưu, hệ thống tự động sinh mã phiên bản dạng `BOM_SPxx_DDMMYY_vX`. Bảo toàn định mức cũ cho lệnh SX lịch sử. |
| **QDSX_03** | **Quản lý Phân Xưởng Sản Xuất** | **Hoàn thành 100%** | Chuẩn hóa thông tin phân xưởng (Xưởng Chưng Cất Yến, Xưởng Cà Phê), người đại diện, số điện thoại, năng suất thiết kế và lịch sử các lệnh sản xuất phụ trách. |
| **QDSX_04** | **Xem chi tiết Lệnh Sản Xuất** | **Hoàn thành 100%** | Modal hiển thị phiên bản BOM áp dụng, bảng bóc tách nguyên vật liệu tiêu hao, chi phí giá thành tạm tính và phân xưởng chịu trách nhiệm. |
| **QDSX_05** | **Khởi tạo Lệnh Sản Xuất chuẩn quy trình** | **Hoàn thành 100%** | Bắt buộc chọn Phân xưởng phụ trách, Ngày bắt đầu và Hạn hoàn thành (Deadline); thiết lập trạng thái ban đầu là `CHO_DUYET_NVL`. |
| **QDSX_06** | **Điều phối vòng đời sản xuất tuần tự** | **Hoàn thành 100%** | Luân chuyển trạng thái: Chờ duyệt NVL $\rightarrow$ Đang sản xuất $\rightarrow$ Chờ kiểm tra $\rightarrow$ Hoàn thành (sẵn sàng chờ thủ kho nghiệm thu). |
| **QDSX_09** | **Bảng Tổng Kết Sản Lượng Sản Xuất Theo Tháng** | **Hoàn thành 100%** | Bảng thống kê theo Tháng/Năm: tổng số lệnh sản xuất, tổng sản lượng hoàn thành và tỷ lệ hao hụt trung bình (đảm bảo kiểm soát chất lượng). |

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

### 7. QUY TRÌNH PHỐI HỢP: THU MUA NGUYÊN VẬT LIỆU & HOẠCH ĐỊNH SẢN XUẤT (PROCUREMENT & PRODUCTION)

Quy trình luân chuyển khép kín giữa **Ban Thu Mua (`thumua`)**, **Quản Lý Kho (`kho`)** và **Quản Đốc Sản Xuất (`sanxuat`)** nhằm đảm bảo không bao giờ đứt gãy chuỗi cung ứng, kiểm soát hao hụt và chất lượng ISO 22000:

```mermaid
sequenceDiagram
    autonumber
    actor TM as Ban Thu Mua (thumua)
    actor QLK as Quản Lý Kho (kho)
    actor QDSX as Quản Đốc Sản Xuất (sanxuat)
    actor GD as Giám Đốc / AI Engine (admin)

    Note over GD,TM: Bước 1: Kích hoạt nhu cầu & Thu mua NVL
    GD->>TM: 1a. Cảnh báo tồn kho an toàn / AI dự báo thiếu hụt NVL
    TM->>QLK: 1b. Lập "Phiếu nhập mua NVL" (IMP-NVL-xxx) từ Nhà cung cấp
    QLK->>QLK: 1c. Kiểm nhận hàng, cộng tồn kho nguyên vật liệu

    Note over QDSX: Bước 2: Hoạch định định mức & Lập lệnh SX
    QDSX->>QDSX: 2a. Khai báo/Cập nhật định mức BOM, tự động sinh mã phiên bản (BOM_SPxx_vX)
    QDSX->>QDSX: 2b. Lập "Lệnh sản xuất" (PO-xxx): Gán xưởng, ngày bắt đầu, deadline (CHO_DUYET_NVL)
    QDSX->>QLK: 2c. Gửi "Phiếu yêu cầu xuất kho NVL 2 bước" (REQ-NVL-xxx)

    Note over QLK,QDSX: Bước 3: Duyệt xuất kho NVL & Tiến hành sản xuất
    QLK->>QLK: 3a. Thủ kho đối soát số lượng tồn kho NVL thực tế
    QLK->>QDSX: 3b. Duyệt xuất kho NVL: Hệ thống tự động trừ tồn kho NVL theo BOM
    QDSX->>QDSX: 3c. Xưởng nhận NVL -> Chuyển trạng thái lệnh SX sang "Đang sản xuất" (IN_PROGRESS)

    Note over QDSX,QLK: Bước 4: Nghiệm thu thành phẩm & Nhập kho theo Lô
    QDSX->>QLK: 4a. Xưởng hoàn thành chế biến -> Báo "Hoàn thành Lệnh SX" kèm tỷ lệ hao hụt
    QLK->>QLK: 4b. Thủ kho kiểm tra chất lượng mẻ hàng (Quy cách, số lượng thực tế)
    QLK->>QLK: 4c. Bấm "Duyệt Nhập Kho Thành Phẩm": Khai báo mã Lô (BATCH-xxx), NSX, HSD
    QLK->>GD: 4d. Cộng tồn kho thành phẩm sẵn sàng xuất bán, đẩy thông báo chuông hoàn tất
```

**Bảng tóm tắt các mốc kiểm soát cốt lõi:**
1. **Thu mua nguyên vật liệu (`material_receipts`):** Phân loại theo mùa vụ (Mùa Hè giá đáy tích trữ, Mùa Thu Trung Thu tăng cao), chọn trực tiếp từ danh mục Nhà cung cấp được kiểm định (`suppliers`).
2. **Quản lý phiên bản định mức (`bill_of_materials`):** Đảm bảo tính nhất quán của giá thành. Mọi thay đổi tỷ lệ thành phần đều sinh phiên bản mới `BOM_SPxx_DDMMYY_vX`, không làm sai lệch chi phí của các lệnh SX đã chạy trước đó.
3. **Cấp phát NVL 2 bước (`material_requisitions`):** Xưởng không thể tùy ý lấy NVL; bắt buộc phải có lệnh PO và được Thủ kho bấm duyệt xuất kho trên hệ thống để trừ tồn thực tế.
4. **Nghiệm thu thành phẩm vào kho (`finished_goods_inventory`):** Quản đốc báo hoàn thành chưa đủ để xuất bán; bắt buộc Thủ kho phải nghiệm thu, cấp mã Lô, NSX, HSD theo tiêu chuẩn quản lý chất lượng thực phẩm.

---

## III. KẾT QUẢ KIỂM THỬ HỆ THỐNG & ĐỘ ỔN ĐỊNH

### 1. Kiểm Thử Backend TDD ([backend/test_backend.py](file:///d:/Đồ%20Án%20tốt%20nghiệp/backend/test_backend.py))
- **Tổng số test cases:** **43/43 tests PASS 100%** (Thời gian thực thi: **10.82 giây** trên PostgreSQL container).
- Các kịch bản kiểm thử trọng yếu:
  - `test_role_based_notification_isolation`: Xác thực đại lý không bao giờ nhận được cảnh báo nhập hàng nội bộ.
  - `test_transfer_customer_manager_and_ownership_isolation`: Xác thực phân quyền dữ liệu đại lý và bàn giao tiếp quản.
  - `test_seam1_system_notifications_list_and_mark_read`: Xác thực chuông thông báo và đánh dấu đã đọc.
  - `test_seam3_web_load_and_concurrency_stress_benchmark`: Kiểm thử chịu tải 100 request đồng thời đạt 100% thành công.

### 2. Kiểm Thử Giao Diện Frontend ([Storefront.test.jsx](file:///d:/Đồ%20Án%20tốt%20nghiệp/frontend/src/pages/Storefront.test.jsx))
- **Tổng số test cases:** **15/15 tests PASS 100%** (Vitest + Testing Library).
- Bao phủ đầy đủ luồng: Điều hướng danh mục sản phẩm, tính toán giỏ hàng, mở modal chi tiết sản phẩm, sinh mã VietQR.

### 3. Đóng Gói Ứng Dụng (Production Build)
```bash
vite build
✓ 2509 modules transformed.
dist/index.html                   0.68 kB │ gzip: 0.42 kB
dist/assets/index-DU8T98_S.css   11.82 kB │ gzip: 3.09 kB
dist/assets/index-DHwlR8tq.js  1,105.84 kB │ gzip: 288.56 kB
✓ built in 1.36s
```

---

## IV. KẾ HOẠCH BẢO VỆ ĐỒ ÁN & CÔNG VIỆC TIẾP THEO

1. **Chuẩn bị Slide Thuyết Trình:** Hoàn thiện slide báo cáo dựa trên kịch bản 6 tác nhân và chuỗi quy trình 6 bước đại lý.
2. **Kịch bản Demo Trực Tiếp:** Sử dụng tài liệu [Kịch Bản Báo Cáo 6 Tác Nhân](file:///C:/Users/minhy/.gemini/antigravity/brain/0c257973-ae9c-4e13-a1ba-22540ac316da/kich_ban_bao_cao_tung_tac_nhan.md) để phân công vai diễn giữa các thành viên khi trình diễn trước Hội đồng.
3. **Đóng Gói Triển Khai:** Chuẩn bị sẵn môi trường Docker Compose (PostgreSQL, n8n, FastAPI, React) trên laptop cá nhân phục vụ demo ngoại tuyến (Offline) mượt mà với cơ chế SQLite Fallback.
