import unittest
import os
import sys
import time

sys.path.insert(0, os.path.dirname(__file__))

from main import (
    auth_login,
    LoginRequest,
    dev_switch_role,
    DevSwitchRoleRequest,
    create_user,
    UserCreateRequest,
    get_users,
    create_customer,
    CustomerCreate,
    get_customers,
    create_campaign,
    CampaignCreate,
    get_campaigns,
    get_store_products,
    get_materials,
    create_material_purchase_request,
    MaterialPurchaseRequestCreate,
    get_material_purchase_requests,
    approve_material_purchase_request,
    MaterialPurchaseApproveBody,
    get_material_receipts,
    create_product,
    ProductCreateUpdate,
    update_product_bom,
    BOMUpdatePayload,
    BOMItemSave,
    get_bom_version_history,
    create_production_order,
    ProductionOrderCreate,
    get_production_orders,
    get_material_requisitions,
    decide_material_requisition,
    RequisitionDecisionRequest,
    inspect_and_complete_production_order,
    ProductionInspectCompleteRequest,
    get_warehouses,
    receive_finished_goods,
    FinishedGoodsReceiveRequest,
    get_received_production_orders,
    get_finished_goods,
    create_dealer_purchase_request,
    DealerRequestCreate,
    forward_dealer_request_to_warehouse,
    warehouse_dispatch_dealer_request,
    agent_request_return,
    AgentReturnRequest,
    decide_order_return,
    ReturnDecisionRequest,
    create_order_return,
    OrderReturnCreate,
    inspect_order_return,
    get_order_returns,
    ReturnInspectRequest,
    get_warehouse_loss_logs,
    settle_customer_debt,
    CustomerDebtSettleRequest,
    get_system_notifications,
    store_checkout,
    StoreCheckoutRequest,
    StoreOrderItem,
    get_sales_orders,
    get_dashboard_stats,
    get_bi_customer_financials,
    get_bi_stock_demand_forecast,
    ai_chatbot,
    ChatQuery,
)


class TestDirectorEndToEndRolePlay(unittest.TestCase):
    """
    Kiểm thử tích hợp End-to-End (TDD):
    Giám đốc (ADMIN) trực tiếp điều phối toàn bộ nhân viên chạy khép kín 7 Seams:
    Cấp tài khoản -> Quảng cáo Flash Sale -> Mua hàng & Nhập NVL -> Sản xuất & BOM ->
    Nghiệm thu & Nhập kho TP -> Bán hàng B2B 6 bước + Đổi trả tách lỗi + B2C Storefront -> BI & AI.
    """

    def test_director_full_enterprise_e2e_flow(self):
        from main import DBContext
        ts = int(time.time() * 1000) % 1000000
        e2e_pid = None
        new_cust_id = None
        camp_title = f"Flash Sale Khai Trương E2E {ts}"
        staff_uname = f"nv_e2e_{ts}"
        dealer_uname = f"dl_e2e_{ts}"
        b2c_phone = f"0977{ts % 1000000:06d}"

        try:
            self._run_director_e2e(ts, camp_title, staff_uname, dealer_uname, b2c_phone)
        finally:
            # Tự động dọn sạch dữ liệu giả lập E2E theo đúng thứ tự khóa ngoại để không làm bẩn CSDL demo
            with DBContext() as db:
                p_cond = "SELECT product_id FROM products WHERE product_code LIKE %s"
                c_cond = "SELECT customer_id FROM customers WHERE customer_code LIKE %s OR customer_name LIKE %s"
                so_cond = (
                    f"SELECT sales_order_id FROM sales_orders WHERE sales_order_id IN "
                    f"(SELECT sales_order_id FROM sales_order_details WHERE product_id IN ({p_cond})) "
                    f"OR customer_id IN ({c_cond})"
                )
                cleanup_queries = [
                    (f"DELETE FROM warehouse_loss_logs WHERE product_id IN ({p_cond});", ("SP_E2E_%",)),
                    (f"DELETE FROM order_returns WHERE product_id IN ({p_cond}) OR customer_id IN ({c_cond});", ("SP_E2E_%", "DL_E2E_%", "Khách Lẻ E2E%")),
                    (f"DELETE FROM inventory_dispatches WHERE sales_order_id IN ({so_cond});", ("SP_E2E_%", "DL_E2E_%", "Khách Lẻ E2E%")),
                    (f"DELETE FROM payments WHERE customer_id IN ({c_cond});", ("DL_E2E_%", "Khách Lẻ E2E%")),
                    (f"DELETE FROM dealer_purchase_requests WHERE product_id IN ({p_cond}) OR customer_id IN ({c_cond});", ("SP_E2E_%", "DL_E2E_%", "Khách Lẻ E2E%")),
                    (f"DELETE FROM sales_order_details WHERE product_id IN ({p_cond}) OR sales_order_id IN ({so_cond});", ("SP_E2E_%", "SP_E2E_%", "DL_E2E_%", "Khách Lẻ E2E%")),
                    (f"DELETE FROM sales_orders WHERE sales_order_id IN ({so_cond});", ("SP_E2E_%", "DL_E2E_%", "Khách Lẻ E2E%")),
                    (f"DELETE FROM finished_goods_inventory WHERE product_id IN ({p_cond});", ("SP_E2E_%",)),
                    (f"DELETE FROM material_requisitions WHERE product_id IN ({p_cond});", ("SP_E2E_%",)),
                    (f"DELETE FROM material_purchase_requests WHERE prod_order_id IN (SELECT order_id FROM production_orders WHERE product_id IN ({p_cond})) OR notes LIKE %s;", ("SP_E2E_%", f"%{ts}%")),
                    (f"DELETE FROM production_orders WHERE product_id IN ({p_cond});", ("SP_E2E_%",)),
                    (f"DELETE FROM bom_version_history WHERE product_id IN ({p_cond});", ("SP_E2E_%",)),
                    (f"DELETE FROM bill_of_materials WHERE product_id IN ({p_cond});", ("SP_E2E_%",)),
                    (f"DELETE FROM price_policies WHERE product_id IN ({p_cond});", ("SP_E2E_%",)),
                    (f"DELETE FROM product_reviews WHERE product_id IN ({p_cond});", ("SP_E2E_%",)),
                    (f"DELETE FROM campaigns WHERE title LIKE %s OR product_id IN ({p_cond});", ("Flash Sale Khai Trương E2E%", "SP_E2E_%")),
                    (f"DELETE FROM staff_agent_assignments WHERE customer_id IN ({c_cond});", ("DL_E2E_%", "Khách Lẻ E2E%")),
                    ("DELETE FROM users WHERE username LIKE %s OR username LIKE %s;", ("nv_e2e_%", "dl_e2e_%")),
                    ("DELETE FROM customers WHERE customer_code LIKE %s OR customer_name LIKE %s;", ("DL_E2E_%", "Khách Lẻ E2E%")),
                    ("DELETE FROM products WHERE product_code LIKE %s;", ("SP_E2E_%",)),
                ]
                for sql, params in cleanup_queries:
                    db.execute(sql, params)

    def _run_director_e2e(self, ts, camp_title, staff_uname, dealer_uname, b2c_phone):

        # =====================================================================
        # SEAM 1: GIÁM ĐỐC ĐĂNG NHẬP, CHUYỂN VAI & CẤP TÀI KHOẢN (NHÂN SỰ + ĐẠI LÝ)
        # =====================================================================
        admin_login = auth_login(LoginRequest(username="admin", password="admin123"))
        self.assertTrue(admin_login["success"])
        admin_token = admin_login["token"]

        # 1a. Giám đốc cấp mới 1 tài khoản nhân sự (Kiểm thử create_user + get_users)
        staff_res = create_user(
            UserCreateRequest(
                username=staff_uname,
                password="staff123",
                full_name=f"Nhân Sự E2E {ts}",
                role="QUAN_LY_PHAN_PHOI",
                email=f"{staff_uname}@yencaphe.vn",
            ),
            authorization=admin_token,
        )
        self.assertTrue(staff_res["success"])
        all_users = get_users()["data"]
        self.assertTrue(any(u["username"] == staff_uname for u in all_users))

        # 1b. Giám đốc chuyển vai sang Nhân viên phân phối (phanphoi)
        sw_pp = dev_switch_role(DevSwitchRoleRequest(target_role="QUAN_LY_PHAN_PHOI"), authorization=admin_token)
        self.assertEqual(sw_pp["user"]["role"], "QUAN_LY_PHAN_PHOI")
        pp_token = sw_pp["token"]

        # 1c. Nhân viên phân phối tạo mới Đại lý & Cấp tài khoản B2B tự động (auto_provision=True)
        dealer_code = f"DL_E2E_{ts}"
        cust_res = create_customer(
            CustomerCreate(
                customer_code=dealer_code,
                customer_name=f"Đại Lý E2E {ts}",
                customer_type="AGENT",
                phone=f"0988{ts % 1000000:06d}",
                email=f"{dealer_uname}@dealer.vn",
                address="Số 10 Nguyễn Huệ, Quận 1, TP.HCM",
                credit_limit=100000000.0,
                discount_rate=0.0,
                region="SOUTH",
                auto_provision=True,
                username=dealer_uname,
                password="daily123",
            ),
            authorization=pp_token,
        )
        self.assertTrue(cust_res["success"])
        new_cust_id = cust_res["data"]["customer_id"]
        self.assertIsNotNone(cust_res["account_provisioned"])

        # Kiểm tra tài khoản đại lý vừa cấp đăng nhập được thật và phân phối thấy đại lý này
        dl_login = auth_login(LoginRequest(username=dealer_uname, password="daily123"))
        self.assertTrue(dl_login["success"])
        self.assertEqual(dl_login["user"]["customer_id"], new_cust_id)
        dl_token = dl_login["token"]

        pp_custs = get_customers(authorization=pp_token)["data"]
        self.assertTrue(any(c["customer_id"] == new_cust_id for c in pp_custs))

        # =====================================================================
        # SEAM 2: QUẢNG CÁO & CHIẾN DỊCH FLASH SALE (ADMIN CMS -> STOREFRONT)
        # =====================================================================
        camp_res = create_campaign(
            CampaignCreate(
                title=camp_title,
                campaign_type="FLASHSALE",
                target_region="NORTH",
                discount_percentage=25.0,
                product_id=1,
                notes="Chiến dịch kiểm thử E2E",
            )
        )
        self.assertTrue(camp_res["success"])

        active_camps = get_campaigns(region="NORTH", active_only=True)["data"]
        self.assertTrue(any(c["title"] == camp_title for c in active_camps))

        store_cat = get_store_products(region="NORTH")
        self.assertGreaterEqual(len(store_cat["data"]), 5)
        sp1_store = next(p for p in store_cat["data"] if p["product_id"] == 1)
        self.assertIsNotNone(sp1_store.get("flash_sale"))
        self.assertEqual(sp1_store["flash_sale"]["title"], camp_title)
        self.assertEqual(sp1_store["flash_sale"]["discount_percentage"], 25.0)

        # =====================================================================
        # SEAM 3: QUẢN LÝ KHO - MUA HÀNG & NHẬP KHO NGUYÊN VẬT LIỆU
        # =====================================================================
        sw_kho = dev_switch_role(DevSwitchRoleRequest(target_role="QUAN_LY_KHO"), authorization=admin_token)
        self.assertEqual(sw_kho["user"]["role"], "QUAN_LY_KHO")

        mats_before = get_materials()["data"]
        yen_before = float(next(m for m in mats_before if m["material_id"] == 1)["current_stock"])

        # Tạo lệnh mua NVL từ Nhà cung cấp -> Duyệt mua & nhập kho (+500g Tổ yến thô)
        pr_res = create_material_purchase_request(
            MaterialPurchaseRequestCreate(
                material_id=1,
                supplier_name="Nhà Yến Khánh Hòa Nguồn Việt",
                quantity_needed=500.0,
                unit_price=21000.0,
                notes=f"Lệnh mua NVL E2E {ts}",
                requested_by="kho",
            )
        )
        self.assertTrue(pr_res["success"])
        pr_id = pr_res["purchase_req_id"]

        app_pr = approve_material_purchase_request(
            pr_id,
            MaterialPurchaseApproveBody(supplier_name="Nhà Yến Khánh Hòa Nguồn Việt", unit_price=21000.0, approved_by="kho"),
        )
        self.assertTrue(app_pr["success"])

        mats_after_buy = get_materials()["data"]
        yen_after_buy = float(next(m for m in mats_after_buy if m["material_id"] == 1)["current_stock"])
        self.assertAlmostEqual(yen_after_buy, yen_before + 500.0, places=2)

        receipts = get_material_receipts()["data"]
        self.assertTrue(any(r["receipt_code"] == app_pr["receipt_code"] for r in receipts))

        # =====================================================================
        # SEAM 4: QUẢN ĐỐC SX - TẠO SP, CẬP NHẬT BOM VERSION, LẬP LỆNH SX & XUẤT NVL
        # =====================================================================
        sw_sx = dev_switch_role(DevSwitchRoleRequest(target_role="QUAN_DOC_SAN_XUAT"), authorization=admin_token)
        self.assertEqual(sw_sx["user"]["role"], "QUAN_DOC_SAN_XUAT")

        # 4a. Tạo sản phẩm riêng cho E2E (initial_stock=0 để đo chính xác lượng nhập kho TP từ SX)
        prod_code = f"SP_E2E_{ts}"
        prod_res = create_product(
            ProductCreateUpdate(
                product_code=prod_code,
                product_name=f"Yến Chưng E2E Test {ts}",
                unit="lọ",
                packaging_spec="Thùng 24 lọ",
                cost_price=25000.0,
                selling_price=50000.0,
                target_region="SOUTH",
                initial_stock=0,
            )
        )
        self.assertTrue(prod_res["success"])
        e2e_pid = prod_res["product_id"]

        # 4b. Cập nhật BOM cho sản phẩm E2E (2g Tổ yến thô + 5g Đường phèn cho mỗi SP)
        bom_res = update_product_bom(
            e2e_pid,
            BOMUpdatePayload(
                items=[
                    BOMItemSave(material_id=1, quantity_required=2.0, notes="Tổ yến chuẩn E2E"),
                    BOMItemSave(material_id=2, quantity_required=5.0, notes="Đường phèn E2E"),
                ]
            ),
        )
        self.assertTrue(bom_res["success"])
        bom_hist = get_bom_version_history(e2e_pid)["data"]
        self.assertGreaterEqual(len(bom_hist), 1)
        self.assertEqual(bom_hist[0]["version_code"], bom_res["bom_version"])

        # 4c. Lập Lệnh SX 50 lọ -> cần 100g Tổ yến (2.0 * 50) & 250g Đường phèn (5.0 * 50)
        from datetime import datetime, timedelta
        _today = datetime.now()
        po_res = create_production_order(
            ProductionOrderCreate(
                product_id=e2e_pid,
                target_quantity=50,
                workshop_id=1,
                start_time=_today.strftime("%Y-%m-%d"),
                end_time=(_today + timedelta(days=6)).strftime("%Y-%m-%d"),
                bom_version=bom_res["bom_version"],
                notes=f"Lệnh SX E2E {ts}",
            )
        )
        po_id = po_res["id"]

        # Đảm bảo Đường phèn đủ trước khi duyệt xuất (nếu thiếu có thể test nhánh Hẹn bổ sung NVL trước)
        sugar_stock = float(next(m for m in get_materials()["data"] if m["material_id"] == 2)["current_stock"])
        if sugar_stock < 250.0:
            pr_s = create_material_purchase_request(
                MaterialPurchaseRequestCreate(material_id=2, supplier_name="Nhà máy Đường Quảng Ngãi", quantity_needed=500.0, unit_price=35.0)
            )
            approve_material_purchase_request(pr_s["purchase_req_id"])

        reqs = get_material_requisitions()["data"]
        target_req = next(r for r in reqs if r["prod_order_id"] == po_id)

        mats_before_issue = get_materials()["data"]
        yen_pre_issue = float(next(m for m in mats_before_issue if m["material_id"] == 1)["current_stock"])

        # 4d. Thủ kho duyệt xuất NVL cho lệnh SX
        dec_nvl = decide_material_requisition(
            target_req["req_id"],
            RequisitionDecisionRequest(action="APPROVE", approved_by="kho"),
        )
        self.assertTrue(dec_nvl["success"])

        mats_post_issue = get_materials()["data"]
        yen_post_issue = float(next(m for m in mats_post_issue if m["material_id"] == 1)["current_stock"])
        self.assertAlmostEqual(yen_post_issue, yen_pre_issue - 100.0, places=2)

        po_list = get_production_orders()["data"]
        po_row = next(p for p in po_list if p["order_id"] == po_id)
        self.assertEqual(po_row["status"], "MATERIALS_APPROVED")

        # 4e. Quản đốc bấm Bắt đầu sản xuất sau khi Kho đã duyệt NVL -> IN_PROGRESS
        from main import start_production_order
        start_res = start_production_order(po_id)
        self.assertEqual(start_res["status"], "IN_PROGRESS")
        po_list = get_production_orders()["data"]
        po_row = next(p for p in po_list if p["order_id"] == po_id)
        self.assertEqual(po_row["status"], "IN_PROGRESS")

        # =====================================================================
        # SEAM 5: NGHIỆM THU SX & THỦ KHO CHỌN KHO DUYỆT NHẬP KHO THÀNH PHẨM
        # =====================================================================
        # 5a. Quản đốc nghiệm thu: 48 lọ đạt chuẩn, 2 lọ lỗi hao hụt -> 96.0% đạt chuẩn
        ins_po = inspect_and_complete_production_order(
            po_id,
            ProductionInspectCompleteRequest(good_quantity=48, defect_quantity=2, notes="Nghiệm thu mẻ E2E", inspected_by="sanxuat"),
        )
        self.assertTrue(ins_po["success"])
        self.assertEqual(ins_po["yield_rate"], 96.0)
        self.assertEqual(ins_po["receipt_status"], "CHO_NHAP_KHO")

        # 5b. Thủ kho chọn kho thành phẩm từ danh mục kho -> duyệt nhập kho 48 lọ
        whs = get_warehouses()["data"]
        fg_wh = next((w for w in whs if w["warehouse_type"] == "KHO_THANH_PHAM"), whs[0])

        rec_fg = receive_finished_goods(
            FinishedGoodsReceiveRequest(
                order_id=po_id,
                batch_number=f"LOT-E2E-{ts}",
                received_quantity=48,
                warehouse_id=fg_wh["warehouse_id"],
                approved_by="kho",
            )
        )
        self.assertTrue(rec_fg["success"])
        self.assertEqual(rec_fg["warehouse_name"], fg_wh["warehouse_name"])

        # Kiểm tra xuất hiện trong Lịch sử Lệnh SX đã nhập kho và Tồn kho TP = 48
        rec_hist = get_received_production_orders()["data"]
        self.assertTrue(any(h["order_id"] == po_id and h["warehouse_name"] == fg_wh["warehouse_name"] for h in rec_hist))

        fgs = get_finished_goods()["data"]
        e2e_fg_stock = sum(int(f["quantity_in_stock"]) for f in fgs if f["product_id"] == e2e_pid)
        self.assertEqual(e2e_fg_stock, 48)

        # =====================================================================
        # SEAM 6: BÁN HÀNG B2B 6 BƯỚC, ĐỔI TRẢ TÁCH LỖI, THU NỢ & B2C VIETQR + CHUÔNG RBAC
        # =====================================================================
        # 6a. Đại lý mới lập yêu cầu nhập 10 lọ SP E2E (đơn giá 50,000 => 500,000 ₫)
        dlr_req = create_dealer_purchase_request(
            DealerRequestCreate(
                customer_id=new_cust_id,
                product_id=e2e_pid,
                quantity_requested=10,
                notes=f"Đặt hàng B2B E2E {ts}",
            )
        )
        self.assertTrue(dlr_req["success"])
        dlr_req_id = dlr_req["request_id"]

        # 6b. Phân phối kiểm tra tồn & chuyển Kho xuất hàng
        fwd = forward_dealer_request_to_warehouse(dlr_req_id)
        self.assertEqual(fwd["status"], "CHO_KHO_XUAT")

        # 6c. Kho xuất hàng giao đại lý -> tồn TP giảm từ 48 xuống 38, công nợ đại lý +500,000 ₫
        disp = warehouse_dispatch_dealer_request(dlr_req_id)
        self.assertEqual(disp["status"], "DANG_GIAO_HANG")

        fgs_after_b2b = get_finished_goods()["data"]
        e2e_fg_after_b2b = sum(int(f["quantity_in_stock"]) for f in fgs_after_b2b if f["product_id"] == e2e_pid)
        self.assertEqual(e2e_fg_after_b2b, 38)

        # 6d. Đại lý báo trả 3 lọ bị vấn đề (150,000 ₫ cấn trừ nợ) -> Kho phân loại: 2 đạt chuẩn (cộng lại kho thành 40) + 1 lỗi (hao hụt)
        ret_res = agent_request_return(
            dlr_req_id,
            AgentReturnRequest(quantity_returned=3, reason="Kiểm định E2E: 1 lọ móp nắp, 2 lọ nguyên vẹn", evidence_image="data:image/jpeg;base64,test"),
        )
        self.assertTrue(ret_res["success"])
        ret_code = ret_res["return_code"]

        all_rets = get_order_returns()["data"]
        target_ret = next(r for r in all_rets if r["return_code"] == ret_code)
        self.assertEqual(target_ret["inspection_status"], "PENDING_DISTRIBUTION")

        # Phân phối duyệt phiếu trả hàng -> trừ công nợ & chuyển Kho kiểm định
        dec_ret = decide_order_return(
            target_ret["return_id"],
            ReturnDecisionRequest(decision="APPROVE", decided_by="phanphoi"),
        )
        self.assertTrue(dec_ret["success"])

        ins_ret = inspect_order_return(
            target_ret["return_id"],
            ReturnInspectRequest(good_quantity=2, defect_quantity=1, warehouse_id=fg_wh["warehouse_id"], inspected_by="kho"),
        )
        self.assertTrue(ins_ret["success"])

        # Kiểm tra tồn kho sau phân loại: chỉ +2 đạt chuẩn (38 + 2 = 40), KHÔNG cộng nhầm hàng lỗi!
        fgs_after_ret = get_finished_goods()["data"]
        e2e_fg_after_ret = sum(int(f["quantity_in_stock"]) for f in fgs_after_ret if f["product_id"] == e2e_pid)
        self.assertEqual(e2e_fg_after_ret, 40)

        # Kiểm tra hàng lỗi đã tách riêng vào Sổ hao hụt
        losses = get_warehouse_loss_logs()["data"]
        self.assertTrue(any(l["reference_code"] == ret_code and l["quantity"] == 1 for l in losses))

        # 6d2. Kiểm chứng thêm nhánh Phân phối lập phiếu đổi trả trực tiếp (create_order_return) tương thích PostgreSQL
        manual_ret = create_order_return(
            OrderReturnCreate(
                customer_id=new_cust_id,
                product_id=e2e_pid,
                quantity_returned=1,
                reason=f"Đổi trả thủ công E2E {ts}",
                resolution_type="TRU_CONG_NO",
            )
        )
        self.assertTrue(manual_ret["success"])

        # 6e. Phân phối thu hết 300,000 ₫ công nợ còn lại (500,000 - 150,000 - 50,000)
        debt_res = settle_customer_debt(new_cust_id, CustomerDebtSettleRequest(amount=300000.0, notes="Tất toán E2E"))
        self.assertTrue(debt_res["success"])
        self.assertEqual(debt_res["remaining_debt"], 0.0)

        # 6f. Kiểm tra chuông thông báo của Đại lý mới (phải cách ly hoàn toàn cảnh báo NVL/SX nội bộ!)
        notis_dl = get_system_notifications(authorization=dl_token)["data"]
        self.assertGreaterEqual(len(notis_dl), 1)
        for n in notis_dl:
            self.assertIn("DAI_LY", n.get("target_roles") or "")
            self.assertNotIn("nhập hàng NVL", n["title"])

        # 6g. Khách B2C mua 2 lọ SP E2E qua Storefront Checkout với VietQR
        b2c_res = store_checkout(
            StoreCheckoutRequest(
                customer_name=f"Khách Lẻ E2E {ts}",
                phone=b2c_phone,
                address="Hà Nội",
                customer_type="RETAIL",
                payment_method="VIETQR",
                items=[StoreOrderItem(product_id=e2e_pid, quantity=2)],
            )
        )
        self.assertIn("order_code", b2c_res)
        self.assertIn("vietqr_url", b2c_res)

        all_sos = get_sales_orders()["data"]
        self.assertTrue(any(s["order_code"] == b2c_res["order_code"] for s in all_sos))

        # =====================================================================
        # SEAM 7: GIÁM ĐỐC KIỂM TRA BÁO CÁO BI, DỰ BÁO AI & AI COPILOT
        # =====================================================================
        stats = get_dashboard_stats()
        self.assertGreater(float(stats["monthly_revenue"]), 0)
        self.assertGreater(int(stats["finished_goods_count"]), 0)

        cust_fin = get_bi_customer_financials()["data"]
        e2e_fin = next((c for c in cust_fin if c["customer_id"] == new_cust_id), None)
        self.assertIsNotNone(e2e_fin)

        forecast = get_bi_stock_demand_forecast()["data"]
        self.assertTrue(any(f["product_id"] == e2e_pid for f in forecast))

        ai_res = ai_chatbot(ChatQuery(question="Tổng quan tồn kho và doanh thu hiện tại"), authorization=admin_token)
        self.assertFalse(ai_res["denied"])
        self.assertGreater(len(ai_res["answer"]), 10)


if __name__ == "__main__":
    unittest.main()
