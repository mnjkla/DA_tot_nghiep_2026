import React, { useEffect, useState } from 'react'
import {
  Package,
  Feather,
  AlertTriangle,
  CheckCircle,
  ClipboardCheck,
  ShoppingBag,
  Plus,
  Download,
  Upload,
  Building2,
  Printer,
  Search,
  CheckCircle2,
  XCircle,
  Edit2,
  Inbox,
  Calendar,
  X,
  Warehouse,
  History,
  Eye,
  Truck,
  RotateCcw,
  FileBarChart,
  Sparkles,
  Clock,
  Boxes,
} from 'lucide-react'
import { api } from '../services/api'
import SortableHeader, { useTableSort, sortArrayByField } from '../components/SortableHeader'
import { exportForecastPdfReport } from '../utils/exportForecastPdf'

const SECTION_DEFAULT_TAB = {
  warehouses_suppliers: 'warehouses',
  materials_io: 'materials',
  finished_goods_io: 'finished_goods',
  reports: 'export_history',
}

export default function Inventory({ addToast, currentUser, activeSectionProp }) {
  const searchSection =
    activeSectionProp ||
    (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('section') : null)
  const defaultSection =
    searchSection ||
    (currentUser?.role === 'PROCUREMENT' ? 'materials_io' : 'warehouses_suppliers')

  const [activeSection, setActiveSection] = useState(defaultSection)
  const [activeTab, setActiveTab] = useState(SECTION_DEFAULT_TAB[defaultSection] || 'warehouses')

  // Đồng bộ section khi điều hướng từ Sidebar (?section=...)
  useEffect(() => {
    const sec =
      activeSectionProp ||
      (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('section') : null)
    if (sec && SECTION_DEFAULT_TAB[sec]) {
      setActiveSection(sec)
      setActiveTab(SECTION_DEFAULT_TAB[sec])
    }
  }, [activeSectionProp])

  // Data States
  const [materials, setMaterials] = useState([])
  const [finishedGoods, setFinishedGoods] = useState([])
  const [requisitions, setRequisitions] = useState([])
  const [receipts, setReceipts] = useState([])
  const [purchaseRequests, setPurchaseRequests] = useState([])
  const [suppliers, setSuppliers] = useState([])
  const [warehouses, setWarehouses] = useState([])
  const [pendingFinishedGoods, setPendingFinishedGoods] = useState([])
  const [receivedProdOrders, setReceivedProdOrders] = useState([])
  const [dealerRequests, setDealerRequests] = useState([])
  const [orderReturns, setOrderReturns] = useState([])
  const [lossLogs, setLossLogs] = useState([])
  const [aiForecast, setAiForecast] = useState([])
  const [aiModelInfo, setAiModelInfo] = useState(null)
  const [loading, setLoading] = useState(true)
  const [uploadingFile, setUploadingFile] = useState(false)

  // Sorts
  const { sortConfig: matSort, handleSort: handleMatSort } = useTableSort('material_id', 'asc')
  const { sortConfig: fgSort, handleSort: handleFgSort } = useTableSort('inventory_id', 'desc')
  const { sortConfig: supSort, handleSort: handleSupSort } = useTableSort('supplier_id', 'asc')

  // Form Tạo Lệnh Mua NVL / Nhập kho NVL
  const [selectedMatId, setSelectedMatId] = useState(1)
  const [importQty, setImportQty] = useState(1000)
  const [importUnitPrice, setImportUnitPrice] = useState(20500)
  const [supplierName, setSupplierName] = useState('Nhà Yến Khánh Hòa Nguồn Việt')
  const [marketSeason, setMarketSeason] = useState('LOW_SEASON_MAY_JUL')
  const [importBatch, setImportBatch] = useState('')
  const [importWarehouseLoc, setImportWarehouseLoc] = useState('Kho NVL Trung Tâm Khánh Hòa')
  const [importNotes, setImportNotes] = useState('Nhập mua NVL bổ sung theo kế hoạch kho')

  // Modal Chi tiết Phiếu xuất NVL (Xem BOM & Hẹn bổ sung / Từ chối / Duyệt)
  const [inspectReq, setInspectReq] = useState(null)
  const [deferDate, setDeferDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + 3)
    return d.toISOString().split('T')[0]
  })
  const [rejectReason, setRejectReason] = useState('')

  // Modal Nhà Cung Cấp
  const [supplierSearch, setSupplierSearch] = useState('')
  const [supplierModalOpen, setSupplierModalOpen] = useState(false)
  const [editingSupplier, setEditingSupplier] = useState(null)
  const [supplierForm, setSupplierForm] = useState({
    supplier_code: '',
    supplier_name: '',
    contact_name: '',
    phone: '',
    email: '',
    address: '',
    status: 'ACTIVE',
  })

  // Modal Kho hàng
  const [warehouseModalOpen, setWarehouseModalOpen] = useState(false)
  const [editingWarehouse, setEditingWarehouse] = useState(null)
  const [warehouseForm, setWarehouseForm] = useState({
    warehouse_code: '',
    warehouse_name: '',
    warehouse_type: 'KHO_THANH_PHAM',
    manager_name: '',
    contact_phone: '',
    location: '',
    capacity: '',
    status: 'ACTIVE',
  })
  const [historyWarehouse, setHistoryWarehouse] = useState(null)
  const [warehouseHistory, setWarehouseHistory] = useState({ inbounds: [], outbounds: [] })
  const [loadingWhHistory, setLoadingWhHistory] = useState(false)

  // Modal Duyệt Nhập Kho Thành Phẩm (chọn kho lưu trữ)
  const [receivingOrder, setReceivingOrder] = useState(null)
  const [receiveForm, setReceiveForm] = useState({
    lot_number: '',
    quantity: 0,
    manufactured_date: new Date().toISOString().split('T')[0],
    expiry_date: '',
    warehouse_id: 2,
  })

  // Modal Kiểm định Phân loại Hàng Đổi Trả (Đạt chuẩn vs Lỗi hao hụt)
  const [inspectingReturn, setInspectingReturn] = useState(null)
  const [returnInspectForm, setReturnInspectForm] = useState({
    good_quantity: 0,
    defect_quantity: 0,
    warehouse_id: 2,
    notes: '',
  })

  const fetchInventoryData = () => {
    setLoading(true)
    Promise.all([
      api.getMaterials(),
      api.getFinishedGoods(),
      api.getMaterialRequisitions ? api.getMaterialRequisitions().catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      api.getMaterialReceipts ? api.getMaterialReceipts().catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      api.getMaterialPurchaseRequests ? api.getMaterialPurchaseRequests().catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      api.getSuppliers ? api.getSuppliers().catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      api.getPendingFinishedGoods ? api.getPendingFinishedGoods().catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      api.getReceivedProductionOrders ? api.getReceivedProductionOrders().catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      api.getWarehouses ? api.getWarehouses().catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      api.getDealerRequests ? api.getDealerRequests().catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      api.getOrderReturns ? api.getOrderReturns().catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      api.getWarehouseLossLogs ? api.getWarehouseLossLogs().catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      api.getStockDemandForecast ? api.getStockDemandForecast().catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
    ])
      .then(([matRes, fgRes, reqRes, recRes, prRes, supRes, pfgRes, rpoRes, whRes, drRes, retRes, lossRes, aiRes]) => {
        const mats = matRes.data || []
        const sups = supRes.data || []
        setMaterials(mats)
        setFinishedGoods(fgRes.data || [])
        setRequisitions(reqRes.data || [])
        setReceipts(recRes.data || [])
        setPurchaseRequests(prRes.data || [])
        setSuppliers(sups)
        setPendingFinishedGoods(pfgRes.data || [])
        setReceivedProdOrders(rpoRes.data || [])
        setWarehouses(whRes.data || [])
        setDealerRequests(drRes.data || [])
        setOrderReturns(retRes.data || [])
        setLossLogs(lossRes.data || [])
        setAiForecast(aiRes.data || [])
        setAiModelInfo(aiRes.model_info || null)

        if (mats.length > 0 && !selectedMatId) {
          setSelectedMatId(mats[0].material_id)
        }
        if (sups.length > 0 && (!supplierName || supplierName === 'Nhà Yến Khánh Hòa Nguồn Việt')) {
          setSupplierName(sups[0].supplier_name)
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    fetchInventoryData()
  }, [])

  // Helpers: Kho
  const handleOpenAddWarehouse = () => {
    setEditingWarehouse(null)
    setWarehouseForm({
      warehouse_code: `KHO_${String(warehouses.length + 1).padStart(2, '0')}`,
      warehouse_name: '',
      warehouse_type: 'KHO_THANH_PHAM',
      manager_name: currentUser?.full_name || 'Nguyễn Văn Kho',
      contact_phone: '0901000005',
      location: '',
      capacity: '50.000 đơn vị',
      status: 'ACTIVE',
    })
    setWarehouseModalOpen(true)
  }

  const handleOpenEditWarehouse = (w) => {
    setEditingWarehouse(w)
    setWarehouseForm({
      warehouse_code: w.warehouse_code || '',
      warehouse_name: w.warehouse_name || '',
      warehouse_type: w.warehouse_type || 'KHO_THANH_PHAM',
      manager_name: w.manager_name || '',
      contact_phone: w.contact_phone || '',
      location: w.location || '',
      capacity: w.capacity || '',
      status: w.status || 'ACTIVE',
    })
    setWarehouseModalOpen(true)
  }

  const handleSaveWarehouse = async (e) => {
    e.preventDefault()
    try {
      const res = editingWarehouse
        ? await api.updateWarehouse(editingWarehouse.warehouse_id, warehouseForm)
        : await api.createWarehouse(warehouseForm)
      addToast && addToast(res.message, 'success')
      setWarehouseModalOpen(false)
      fetchInventoryData()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  const handleViewWarehouseHistory = async (w) => {
    setHistoryWarehouse(w)
    setLoadingWhHistory(true)
    try {
      const res = await api.getWarehouseTransactions(w.warehouse_id)
      setWarehouseHistory(res || { inbounds: [], outbounds: [] })
    } catch (err) {
      addToast && addToast(err.message, 'error')
    } finally {
      setLoadingWhHistory(false)
    }
  }

  // Helpers: Nhà cung cấp
  const handleOpenAddSupplier = () => {
    setEditingSupplier(null)
    setSupplierForm({
      supplier_code: `NCC_${String(suppliers.length + 1).padStart(3, '0')}`,
      supplier_name: '',
      contact_name: '',
      phone: '',
      email: '',
      address: '',
      status: 'ACTIVE',
    })
    setSupplierModalOpen(true)
  }

  const handleOpenEditSupplier = (sup) => {
    setEditingSupplier(sup)
    setSupplierForm({
      supplier_code: sup.supplier_code || '',
      supplier_name: sup.supplier_name || '',
      contact_name: sup.contact_name || '',
      phone: sup.phone || '',
      email: sup.email || '',
      address: sup.address || '',
      status: sup.status || 'ACTIVE',
    })
    setSupplierModalOpen(true)
  }

  const handleSaveSupplier = async (e) => {
    e.preventDefault()
    try {
      const res = editingSupplier
        ? await api.updateSupplier(editingSupplier.supplier_id, supplierForm)
        : await api.createSupplier(supplierForm)
      addToast && addToast(res.message, 'success')
      setSupplierModalOpen(false)
      fetchInventoryData()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  const handleToggleSupplierStatus = async (sup) => {
    const nextStatus = sup.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    try {
      const res = await api.updateSupplier(sup.supplier_id, { ...sup, status: nextStatus })
      addToast && addToast(res.message, 'success')
      fetchInventoryData()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  // Helpers: Nhập & Mua NVL
  const handleImportMaterial = async (e) => {
    e.preventDefault()
    try {
      const res = await api.importMaterialStock({
        material_id: Number(selectedMatId),
        quantity: Number(importQty),
        unit_price: Number(importUnitPrice),
        supplier_name: supplierName,
        market_season: marketSeason,
        batch_number: importBatch || undefined,
        warehouse_location: importWarehouseLoc || undefined,
        imported_by: currentUser ? `${currentUser.username} (${currentUser.full_name})` : 'kho',
        notes: importNotes,
      })
      addToast && addToast(res.message, 'success')
      fetchInventoryData()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  const handleQuickFileImport = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingFile(true)
    const reader = new FileReader()
    reader.onload = async (ev) => {
      try {
        const res = await api.importTabularFile({
          target: 'MATERIALS',
          filename: file.name,
          file_base64: ev.target?.result,
          imported_by: currentUser?.username || 'kho',
        })
        addToast && addToast(res.message, 'success')
        fetchInventoryData()
      } catch (err) {
        addToast && addToast(err.message || 'Lỗi xử lý file Excel/CSV', 'error')
      } finally {
        setUploadingFile(false)
        e.target.value = ''
      }
    }
    reader.readAsDataURL(file)
  }

  // Helpers: Duyệt xuất kho NVL theo Lệnh SX (3 nhánh)
  const handleDecideRequisition = async (reqId, action) => {
    try {
      const approverName = currentUser ? `${currentUser.username} (${currentUser.full_name})` : 'kho (Nguyễn Văn Kho)'
      const res = await api.decideMaterialRequisition(reqId, {
        action,
        approved_by: approverName,
        promised_restock_date: deferDate,
        reason: rejectReason || 'Không đáp ứng định mức / tồn kho NVL',
      })
      addToast && addToast(res.message, 'success')
      setInspectReq(null)
      setRejectReason('')
      fetchInventoryData()
      if (action === 'DEFER_FOR_RESTOCK') {
        setActiveTab('shortage_purchases')
      }
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  // Helpers: Duyệt mua thêm NVL thiếu
  const handleApproveShortagePurchase = async (purchaseReqId) => {
    try {
      const res = await api.approveMaterialPurchaseRequest(purchaseReqId, {
        approved_by: currentUser?.username || 'kho',
      })
      addToast && addToast(res.message, 'success')
      fetchInventoryData()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  // Helpers: Duyệt nhập kho Thành phẩm
  const handleOpenReceiveModal = (order) => {
    const todayStr = new Date().toISOString().split('T')[0]
    const d = new Date()
    d.setFullYear(d.getFullYear() + 1)
    const expStr = d.toISOString().split('T')[0]
    const dateCompact = todayStr.replace(/-/g, '').slice(2)
    const fgWh = warehouses.find((w) => w.warehouse_type === 'KHO_THANH_PHAM') || warehouses[0]

    setReceivingOrder(order)
    setReceiveForm({
      lot_number: `LOT_${order.order_code || 'PO'}_${dateCompact}`,
      quantity: order.good_quantity || order.completed_quantity || order.target_quantity || 100,
      manufactured_date: todayStr,
      expiry_date: expStr,
      warehouse_id: fgWh?.warehouse_id || 2,
    })
  }

  const handleConfirmReceiveFinishedGoods = async (e) => {
    e.preventDefault()
    if (!receivingOrder) return
    try {
      const res = await api.receiveFinishedGoods({
        order_id: receivingOrder.order_id,
        batch_number: receiveForm.lot_number,
        received_quantity: Number(receiveForm.quantity),
        manufacture_date: receiveForm.manufactured_date,
        expiry_date: receiveForm.expiry_date,
        warehouse_id: Number(receiveForm.warehouse_id),
        approved_by: currentUser ? `${currentUser.username} (${currentUser.full_name})` : 'kho',
      })
      addToast && addToast(res.message, 'success')
      setReceivingOrder(null)
      fetchInventoryData()
      setActiveTab('received_history')
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  // Helpers: Xuất kho thành phẩm theo đơn đại lý
  const handleWarehouseDispatchDealer = async (reqId) => {
    try {
      const res = await api.warehouseDispatchDealerRequest(reqId)
      addToast && addToast(res.message, 'success')
      fetchInventoryData()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  // Helpers: Kiểm định phân loại hàng đổi trả (Đạt chuẩn vs Hàng lỗi)
  const handleOpenInspectReturnModal = (ret) => {
    const total = Number(ret.quantity_returned || 0)
    const fgWh = warehouses.find((w) => w.warehouse_type === 'KHO_THANH_PHAM') || warehouses[0]
    setInspectingReturn(ret)
    setReturnInspectForm({
      good_quantity: Math.max(0, total - 1),
      defect_quantity: Math.min(1, total),
      warehouse_id: fgWh?.warehouse_id || 2,
      notes: ret.reason || 'Kiểm định hàng hoàn kho',
    })
  }

  const handleConfirmInspectReturn = async (e) => {
    e.preventDefault()
    if (!inspectingReturn) return
    try {
      const res = await api.inspectOrderReturn(inspectingReturn.return_id, {
        good_quantity: Number(returnInspectForm.good_quantity),
        defect_quantity: Number(returnInspectForm.defect_quantity),
        warehouse_id: Number(returnInspectForm.warehouse_id),
        notes: returnInspectForm.notes,
        inspected_by: currentUser?.username || 'kho',
      })
      addToast && addToast(res.message, 'success')
      setInspectingReturn(null)
      fetchInventoryData()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  // Derived counters
  const pendingReqCount = requisitions.filter((r) => ['PENDING_APPROVAL', 'CHO_BO_SUNG_NVL'].includes(r.status)).length
  const pendingPurchaseCount = purchaseRequests.filter((p) => p.status === 'PENDING_PURCHASE').length
  const pendingReceiveCount = pendingFinishedGoods.length
  const pendingDealerDispatchCount = dealerRequests.filter((d) => d.status === 'CHO_KHO_XUAT').length
  const pendingReturnInspectCount = orderReturns.filter((r) => !r.inspection_status || r.inspection_status === 'PENDING_INSPECTION').length

  const filteredSuppliers = suppliers.filter((s) => {
    const q = supplierSearch.toLowerCase().trim()
    if (!q) return true
    return (
      (s.supplier_name && s.supplier_name.toLowerCase().includes(q)) ||
      (s.supplier_code && s.supplier_code.toLowerCase().includes(q)) ||
      (s.phone && s.phone.toLowerCase().includes(q)) ||
      (s.contact_name && s.contact_name.toLowerCase().includes(q))
    )
  })

  const switchSection = (sec) => {
    setActiveSection(sec)
    setActiveTab(SECTION_DEFAULT_TAB[sec] || 'warehouses')
  }

  const isAdminOrExec = currentUser?.role === 'ADMIN' || currentUser?.role === 'GIAM_DOC'

  return (
    <div>
      {/* Thanh chuyển 4 mục chính (Dành cho Admin/Giám Đốc khi xem tổng thể, hoặc tiện nhảy nhanh) */}
      {isAdminOrExec && (
        <div className="card" style={{ marginBottom: 16, padding: '12px 16px', display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 700, marginRight: 6 }}>CHỌN PHÂN HỆ KHO:</span>
          {[
            { id: 'warehouses_suppliers', label: '1. Kho & Nhà cung cấp' },
            { id: 'materials_io', label: '2. Nhập & Xuất Nguyên vật liệu' },
            { id: 'finished_goods_io', label: '3. Nhập & Xuất Thành phẩm' },
            { id: 'reports', label: '4. Tạo Báo cáo & AI' },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              className={`btn ${activeSection === s.id ? 'btn-primary' : 'btn-secondary'}`}
              style={{ fontSize: '0.8rem', padding: '6px 12px' }}
              onClick={() => switchSection(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      {/* ===================================================================== */}
      {/* PHÂN MỤC 1: KHO VÀ NHÀ CUNG CẤP (Warehouses & Suppliers)               */}
      {/* ===================================================================== */}
      {activeSection === 'warehouses_suppliers' && (
        <>
          <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn ${activeTab === 'warehouses' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setActiveTab('warehouses')}
              >
                <Warehouse size={16} />
                <span>Kho Hàng ({warehouses.length})</span>
              </button>
              <button
                type="button"
                className={`btn ${activeTab === 'suppliers' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setActiveTab('suppliers')}
              >
                <Building2 size={16} />
                <span>Nhà Cung Cấp ({suppliers.length})</span>
              </button>
            </div>

            {activeTab === 'warehouses' ? (
              <button type="button" className="btn btn-primary" onClick={handleOpenAddWarehouse}>
                <Plus size={16} />
                <span>Thêm Mới Kho Hàng</span>
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={handleOpenAddSupplier}>
                <Plus size={16} />
                <span>Thêm Mới Nhà Cung Cấp</span>
              </button>
            )}
          </div>

          {activeTab === 'warehouses' && (
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Danh Sách Các Kho Hàng Lưu Trữ</h3>
                  <p className="card-subtitle">Quản lý Kho Nguyên vật liệu, Kho Thành phẩm, người phụ trách và lịch sử xuất/nhập từng kho</p>
                </div>
              </div>
              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Mã Kho</th>
                      <th>Tên Kho Hàng</th>
                      <th>Phân Loại</th>
                      <th>Người Đại Diện</th>
                      <th>SĐT Liên Hệ</th>
                      <th>Địa Điểm & Sức Chứa</th>
                      <th>Trạng Thái</th>
                      <th>Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {warehouses.map((w) => (
                      <tr key={w.warehouse_id}>
                        <td style={{ fontWeight: 700, color: '#38bdf8' }}>{w.warehouse_code}</td>
                        <td style={{ fontWeight: 700, color: '#f8fafc' }}>{w.warehouse_name}</td>
                        <td>
                          <span className={`badge ${w.warehouse_type === 'KHO_NGUYEN_VAT_LIEU' ? 'badge-amber' : 'badge-emerald'}`}>
                            {w.warehouse_type === 'KHO_NGUYEN_VAT_LIEU' ? 'Kho NVL' : 'Kho Thành Phẩm'}
                          </span>
                        </td>
                        <td>{w.manager_name}</td>
                        <td style={{ color: '#94a3b8' }}>{w.contact_phone}</td>
                        <td style={{ fontSize: '0.82rem' }}>
                          <div>{w.location}</div>
                          <div style={{ color: '#94a3b8' }}>Sức chứa: {w.capacity}</div>
                        </td>
                        <td>
                          <span className={`badge ${w.status === 'ACTIVE' ? 'badge-emerald' : 'badge-rose'}`}>
                            {w.status === 'ACTIVE' ? 'Đang hoạt động' : 'Tạm ngưng'}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.76rem' }} onClick={() => handleOpenEditWarehouse(w)}>
                              <Edit2 size={13} /> Sửa
                            </button>
                            <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.76rem' }} onClick={() => handleViewWarehouseHistory(w)}>
                              <History size={13} /> Lịch sử
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'suppliers' && (
            <div className="card">
              <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <h3 className="card-title">Danh Sách Nhà Cung Cấp Nguyên Vật Liệu</h3>
                  <p className="card-subtitle">Quản lý hồ sơ, liên hệ và trạng thái hợp tác của các nhà cung ứng yến thô, đường phèn, bao bì</p>
                </div>
                <div style={{ position: 'relative', minWidth: 260 }}>
                  <Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: '#94a3b8' }} />
                  <input
                    className="form-input"
                    style={{ paddingLeft: 32 }}
                    placeholder="Tìm tên, mã NCC, SĐT..."
                    value={supplierSearch}
                    onChange={(e) => setSupplierSearch(e.target.value)}
                  />
                </div>
              </div>
              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <SortableHeader label="Mã NCC" field="supplier_code" sortConfig={supSort} onSort={handleSupSort} />
                      <SortableHeader label="Tên Nhà Cung Cấp" field="supplier_name" sortConfig={supSort} onSort={handleSupSort} />
                      <th>Người Đại Diện</th>
                      <th>SĐT & Email</th>
                      <th>Địa Chỉ</th>
                      <th>Trạng Thái</th>
                      <th>Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortArrayByField(filteredSuppliers, supSort.field, supSort.order).map((sup) => (
                      <tr key={sup.supplier_id}>
                        <td style={{ fontWeight: 700, color: '#38bdf8' }}>{sup.supplier_code}</td>
                        <td style={{ fontWeight: 700, color: '#f8fafc' }}>{sup.supplier_name}</td>
                        <td>{sup.contact_name || '—'}</td>
                        <td style={{ fontSize: '0.82rem' }}>
                          <div>{sup.phone || '—'}</div>
                          <div style={{ color: '#94a3b8' }}>{sup.email || ''}</div>
                        </td>
                        <td style={{ fontSize: '0.8rem', color: '#cbd5e1', maxWidth: 220 }}>{sup.address || '—'}</td>
                        <td>
                          <span className={`badge ${sup.status === 'ACTIVE' ? 'badge-emerald' : 'badge-rose'}`}>
                            {sup.status === 'ACTIVE' ? 'Đang hợp tác' : 'Ngừng hợp tác'}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.76rem' }} onClick={() => handleOpenEditSupplier(sup)}>
                              <Edit2 size={13} /> Sửa
                            </button>
                            <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.76rem' }} onClick={() => handleToggleSupplierStatus(sup)}>
                              {sup.status === 'ACTIVE' ? 'Ngừng' : 'Kích hoạt'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* ===================================================================== */}
      {/* PHÂN MỤC 2: NHẬP VÀ XUẤT NGUYÊN VẬT LIỆU (4 tabs theo Wireframe)      */}
      {/* ===================================================================== */}
      {activeSection === 'materials_io' && (
        <>
          <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn ${activeTab === 'materials' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('materials')}
            >
              <Feather size={16} />
              <span>Danh Mục NVL Trong Kho ({materials.length})</span>
            </button>
            <button
              type="button"
              className={`btn ${activeTab === 'create_purchase' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('create_purchase')}
            >
              <ShoppingBag size={16} />
              <span>Tạo Lệnh Mua & Nhập NVL ({receipts.length})</span>
            </button>
            <button
              type="button"
              className={`btn ${activeTab === 'requisition_approvals' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('requisition_approvals')}
            >
              <ClipboardCheck size={16} />
              <span>Xét Duyệt Xuất Kho Theo Lệnh SX</span>
              {pendingReqCount > 0 && (
                <span style={{ marginLeft: 4, background: '#f59e0b', color: '#0f172a', padding: '1px 7px', borderRadius: 10, fontSize: '0.72rem', fontWeight: 800 }}>
                  {pendingReqCount}
                </span>
              )}
            </button>
            <button
              type="button"
              className={`btn ${activeTab === 'shortage_purchases' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('shortage_purchases')}
            >
              <AlertTriangle size={16} />
              <span>Xét Duyệt Mua Thêm NVL Thiếu</span>
              {pendingPurchaseCount > 0 && (
                <span style={{ marginLeft: 4, background: '#ef4444', color: '#fff', padding: '1px 7px', borderRadius: 10, fontSize: '0.72rem', fontWeight: 800 }}>
                  {pendingPurchaseCount}
                </span>
              )}
            </button>
          </div>

          {/* Tab 2.1: Danh mục thông tin NVL có trong kho */}
          {activeTab === 'materials' && (
            <div className="card">
              <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <h3 className="card-title">Danh Mục Nguyên Vật Liệu Có Trong Kho</h3>
                  <p className="card-subtitle">Theo dõi số lượng tồn thực tế, số lô, ngày nhập kho, hạn sử dụng và vị trí kho lưu trữ</p>
                </div>
                <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
                  <Upload size={15} />
                  <span>{uploadingFile ? 'Đang nhập file...' : 'Nhập nhanh từ Excel/CSV'}</span>
                  <input type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }} onChange={handleQuickFileImport} disabled={uploadingFile} />
                </label>
              </div>
              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <SortableHeader label="Mã NVL" field="material_code" sortConfig={matSort} onSort={handleMatSort} />
                      <SortableHeader label="Tên Nguyên Vật Liệu" field="material_name" sortConfig={matSort} onSort={handleMatSort} />
                      <SortableHeader label="Số Lượng Tồn" field="current_stock" sortConfig={matSort} onSort={handleMatSort} />
                      <th>Số Lô</th>
                      <th>Ngày Nhập</th>
                      <th>Hạn Sử Dụng</th>
                      <th>Vị Trí Kho</th>
                      <th>Trạng Thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortArrayByField(materials, matSort.field, matSort.order).map((m) => {
                      const isLow = Number(m.current_stock) < Number(m.min_stock_level || 500)
                      return (
                        <tr key={m.material_id}>
                          <td style={{ fontWeight: 700, color: '#38bdf8' }}>{m.material_code}</td>
                          <td style={{ fontWeight: 600 }}>{m.material_name}</td>
                          <td style={{ fontWeight: 700, color: isLow ? '#f43f5e' : '#10b981' }}>
                            {Number(m.current_stock).toLocaleString('vi-VN')} {m.unit}
                          </td>
                          <td><span className="badge badge-blue">{m.batch_number || 'LOT-NVL-01'}</span></td>
                          <td style={{ color: '#94a3b8', fontSize: '0.82rem' }}>{m.received_date || '2026-10-01'}</td>
                          <td style={{ color: '#fbbf24', fontSize: '0.82rem' }}>{m.expiry_date || '2027-10-01'}</td>
                          <td style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>{m.warehouse_location || 'Kho NVL Trung Tâm'}</td>
                          <td>
                            {isLow ? (
                              <span className="badge badge-rose">Dưới mức an toàn</span>
                            ) : (
                              <span className="badge badge-emerald">Đủ an toàn</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab 2.2: Tạo lệnh mua yêu cầu nhập NVL từ NCC */}
          {activeTab === 'create_purchase' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: 20 }}>
              <div className="card">
                <div className="card-header">
                  <div>
                    <h3 className="card-title">Lập Phiếu Mua & Nhập Kho Nguyên Vật Liệu</h3>
                    <p className="card-subtitle">Chọn nguyên vật liệu, Nhà cung cấp và số lô nhập mới vào kho</p>
                  </div>
                </div>
                <form onSubmit={handleImportMaterial} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div className="form-group">
                    <label className="form-label">Nguyên Vật Liệu Cần Mua</label>
                    <select className="form-select" value={selectedMatId} onChange={(e) => setSelectedMatId(e.target.value)}>
                      {materials.map((m) => (
                        <option key={m.material_id} value={m.material_id}>
                          {m.material_name} (Tồn: {Number(m.current_stock).toLocaleString('vi-VN')} {m.unit})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Nhà Cung Cấp (Chọn từ danh mục)</label>
                    <select className="form-select" value={supplierName} onChange={(e) => setSupplierName(e.target.value)}>
                      {suppliers
                        .filter((s) => s.status === 'ACTIVE')
                        .map((s) => (
                          <option key={s.supplier_id} value={s.supplier_name}>
                            {s.supplier_name} ({s.supplier_code})
                          </option>
                        ))}
                    </select>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div className="form-group">
                      <label className="form-label">Số Lượng Nhập</label>
                      <input type="number" className="form-input" value={importQty} onChange={(e) => setImportQty(e.target.value)} min="1" required />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Đơn Giá (₫)</label>
                      <input type="number" className="form-input" value={importUnitPrice} onChange={(e) => setImportUnitPrice(e.target.value)} min="0" required />
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div className="form-group">
                      <label className="form-label">Mã Lô Hàng NVL</label>
                      <input className="form-input" placeholder="Tự động nếu để trống" value={importBatch} onChange={(e) => setImportBatch(e.target.value)} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Vị Trí Kho Lưu Trữ</label>
                      <input className="form-input" value={importWarehouseLoc} onChange={(e) => setImportWarehouseLoc(e.target.value)} />
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Ghi Chú Mùa Vụ / Hợp Đồng</label>
                    <input className="form-input" value={importNotes} onChange={(e) => setImportNotes(e.target.value)} />
                  </div>
                  <button type="submit" className="btn btn-primary" style={{ padding: '12px', justifyContent: 'center' }}>
                    <Plus size={16} />
                    <span>Xác Nhận Nhập Kho NVL & Lưu Lô Hàng</span>
                  </button>
                </form>
              </div>

              <div className="card">
                <div className="card-header">
                  <div>
                    <h3 className="card-title">Lịch Sử Phiếu Mua & Nhập Kho NVL</h3>
                    <p className="card-subtitle">Ghi nhận chi tiết đơn giá biến động thị trường và tổng giá trị nhập kho</p>
                  </div>
                </div>
                <div className="data-table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Mã Phiếu</th>
                        <th>Nguyên Vật Liệu</th>
                        <th>Nhà Cung Cấp</th>
                        <th>SL Nhập</th>
                        <th>Thành Tiền</th>
                      </tr>
                    </thead>
                    <tbody>
                      {receipts.slice(0, 12).map((rc) => (
                        <tr key={rc.receipt_id}>
                          <td style={{ fontWeight: 700, color: '#38bdf8' }}>{rc.receipt_code}</td>
                          <td style={{ fontWeight: 600 }}>{rc.material_name}</td>
                          <td style={{ fontSize: '0.8rem', color: '#cbd5e1' }}>{rc.supplier_name}</td>
                          <td style={{ fontWeight: 700, color: '#10b981' }}>
                            +{Number(rc.quantity).toLocaleString('vi-VN')} {rc.unit}
                          </td>
                          <td style={{ fontWeight: 700, color: '#fbbf24' }}>{Number(rc.total_cost).toLocaleString('vi-VN')} ₫</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Tab 2.3: Xét duyệt xuất kho NVL theo Lệnh SX */}
          {activeTab === 'requisition_approvals' && (
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Xét Duyệt Xuất Kho Nguyên Vật Liệu Theo Lệnh Sản Xuất</h3>
                  <p className="card-subtitle">
                    Tiếp nhận yêu cầu từ Quản đốc Sản xuất — Mở xem chi tiết danh sách NVL để Chấp nhận duyệt xuất, Hẹn bổ sung NVL thiếu hoặc Từ chối
                  </p>
                </div>
              </div>
              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Mã Phiếu NVL</th>
                      <th>Lệnh SX</th>
                      <th>Sản Phẩm & SL</th>
                      <th>Xưởng Yêu Cầu</th>
                      <th>Tình Trạng Tồn Kho BOM</th>
                      <th>Trạng Thái Phiếu</th>
                      <th>Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {requisitions.map((r) => {
                      const stBadge =
                        r.status === 'APPROVED'
                          ? { cls: 'badge-emerald', txt: 'Đã duyệt xuất NVL' }
                          : r.status === 'CHO_BO_SUNG_NVL'
                          ? { cls: 'badge-amber', txt: `Hẹn bổ sung (${r.promised_restock_date || 'Chờ mua'})` }
                          : r.status === 'REJECTED'
                          ? { cls: 'badge-rose', txt: 'Từ chối' }
                          : { cls: 'badge-blue', txt: 'Đang chờ duyệt' }
                      return (
                        <tr key={r.req_id}>
                          <td style={{ fontWeight: 700, color: '#38bdf8' }}>{r.req_code}</td>
                          <td style={{ fontWeight: 700 }}>{r.order_code}</td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{r.product_name}</div>
                            <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>SL Kế hoạch: {Number(r.target_quantity).toLocaleString('vi-VN')} {r.product_unit}</div>
                          </td>
                          <td style={{ fontSize: '0.82rem' }}>{r.workshop_name || 'Xưởng sản xuất'}</td>
                          <td>
                            {r.is_stock_sufficient ? (
                              <span className="badge badge-emerald">Đủ 100% NVL theo BOM</span>
                            ) : (
                              <span className="badge badge-rose">Thiếu NVL trong kho</span>
                            )}
                          </td>
                          <td>
                            <span className={`badge ${stBadge.cls}`}>{stBadge.txt}</span>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-primary"
                              style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                              onClick={() => setInspectReq(r)}
                            >
                              <Eye size={14} />
                              <span>Chi Tiết NVL & Duyệt</span>
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab 2.4: Xét duyệt mua thêm NVL thiếu từ các Lệnh SX */}
          {activeTab === 'shortage_purchases' && (
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Xét Duyệt Mua Thêm Nguyên Vật Liệu Thiếu Theo Lệnh Sản Xuất</h3>
                  <p className="card-subtitle">
                    Các lệnh đang thiếu NVL do Hẹn bổ sung hoặc đơn hàng đột xuất từ đại lý — Duyệt để nhập ngay NVL vào kho và mở khóa cho Lệnh SX
                  </p>
                </div>
              </div>
              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Mã Yêu Cầu Mua</th>
                      <th>Lệnh SX Liên Kết</th>
                      <th>Nguyên Vật Liệu Thiếu</th>
                      <th>Số Lượng Cần Mua</th>
                      <th>Nhà Cung Cấp Dự Kiến</th>
                      <th>Trạng Thái</th>
                      <th>Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {purchaseRequests.length === 0 ? (
                      <tr>
                        <td colSpan="7" style={{ textAlign: 'center', padding: 28, color: '#94a3b8' }}>
                          Chưa có lệnh nào đang thiếu NVL cần duyệt mua bổ sung.
                        </td>
                      </tr>
                    ) : (
                      purchaseRequests.map((pr) => (
                        <tr key={pr.purchase_req_id}>
                          <td style={{ fontWeight: 700, color: '#fbbf24' }}>{pr.req_code}</td>
                          <td style={{ fontWeight: 700 }}>{pr.prod_order_code || 'Lệnh mua độc lập'}</td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{pr.material_name}</div>
                            <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Tồn hiện tại: {Number(pr.current_stock).toLocaleString('vi-VN')} {pr.unit}</div>
                          </td>
                          <td style={{ fontWeight: 700, color: '#f43f5e' }}>
                            +{Number(pr.quantity_needed).toLocaleString('vi-VN')} {pr.unit}
                          </td>
                          <td style={{ fontSize: '0.82rem' }}>{pr.supplier_name}</td>
                          <td>
                            <span className={`badge ${pr.status === 'COMPLETED' ? 'badge-emerald' : 'badge-amber'}`}>
                              {pr.status === 'COMPLETED' ? 'Đã duyệt & nhập kho' : 'Chờ duyệt mua thêm'}
                            </span>
                          </td>
                          <td>
                            {pr.status === 'PENDING_PURCHASE' ? (
                              <button
                                type="button"
                                className="btn btn-primary"
                                style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                                onClick={() => handleApproveShortagePurchase(pr.purchase_req_id)}
                              >
                                <CheckCircle2 size={14} />
                                <span>Duyệt Mua & Nhập Kho</span>
                              </button>
                            ) : (
                              <span style={{ color: '#10b981', fontSize: '0.8rem', fontWeight: 600 }}>Hoàn tất</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* ===================================================================== */}
      {/* PHÂN MỤC 3: NHẬP VÀ XUẤT THÀNH PHẨM (5 tabs theo Wireframe)           */}
      {/* ===================================================================== */}
      {activeSection === 'finished_goods_io' && (
        <>
          <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn ${activeTab === 'finished_goods' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('finished_goods')}
            >
              <Package size={15} />
              <span>Thành Phẩm Trong Kho ({finishedGoods.length})</span>
            </button>
            <button
              type="button"
              className={`btn ${activeTab === 'receive_fg' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('receive_fg')}
            >
              <Inbox size={15} />
              <span>Duyệt Nhập Kho TP</span>
              {pendingReceiveCount > 0 && (
                <span style={{ marginLeft: 4, background: '#10b981', color: '#064e3b', padding: '1px 7px', borderRadius: 10, fontSize: '0.72rem', fontWeight: 800 }}>
                  {pendingReceiveCount}
                </span>
              )}
            </button>
            <button
              type="button"
              className={`btn ${activeTab === 'received_history' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('received_history')}
            >
              <History size={15} />
              <span>Lịch Sử Lệnh SX Đã Nhập Kho ({receivedProdOrders.length})</span>
            </button>
            <button
              type="button"
              className={`btn ${activeTab === 'dealer_dispatch' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('dealer_dispatch')}
            >
              <Truck size={15} />
              <span>Xuất Kho Đơn Đại Lý</span>
              {pendingDealerDispatchCount > 0 && (
                <span style={{ marginLeft: 4, background: '#f59e0b', color: '#0f172a', padding: '1px 7px', borderRadius: 10, fontSize: '0.72rem', fontWeight: 800 }}>
                  {pendingDealerDispatchCount}
                </span>
              )}
            </button>
            <button
              type="button"
              className={`btn ${activeTab === 'returns_loss' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('returns_loss')}
            >
              <RotateCcw size={15} />
              <span>Xử Lý Đổi Trả & Hao Hụt</span>
              {pendingReturnInspectCount > 0 && (
                <span style={{ marginLeft: 4, background: '#ef4444', color: '#fff', padding: '1px 7px', borderRadius: 10, fontSize: '0.72rem', fontWeight: 800 }}>
                  {pendingReturnInspectCount}
                </span>
              )}
            </button>
          </div>

          {/* Tab 3.1: Danh mục thành phẩm trong kho */}
          {activeTab === 'finished_goods' && (
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Danh Mục Thành Phẩm Theo Lô Trong Kho</h3>
                  <p className="card-subtitle">Quản lý tồn kho thành phẩm kèm Mã Lô, Ngày sản xuất, Hạn sử dụng và Kho lưu trữ</p>
                </div>
              </div>
              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <SortableHeader label="Mã Lô" field="lot_number" sortConfig={fgSort} onSort={handleFgSort} />
                      <SortableHeader label="Tên Sản Phẩm" field="product_name" sortConfig={fgSort} onSort={handleFgSort} />
                      <SortableHeader label="Số Lượng Tồn" field="quantity_in_stock" sortConfig={fgSort} onSort={handleFgSort} />
                      <th>Ngày SX (NSX)</th>
                      <th>Hạn Sử Dụng (HSD)</th>
                      <th>Kho Đang Lưu Trữ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortArrayByField(finishedGoods, fgSort.field, fgSort.order).map((fg) => (
                      <tr key={fg.inventory_id}>
                        <td style={{ fontWeight: 700, color: '#38bdf8' }}>{fg.lot_number}</td>
                        <td style={{ fontWeight: 600 }}>{fg.product_name}</td>
                        <td style={{ fontWeight: 700, color: '#10b981' }}>
                          {Number(fg.quantity_in_stock).toLocaleString('vi-VN')} {fg.unit}
                        </td>
                        <td style={{ color: '#94a3b8' }}>{fg.manufactured_date || '—'}</td>
                        <td style={{ color: '#fbbf24' }}>{fg.expiry_date || '—'}</td>
                        <td><span className="badge badge-blue">{fg.warehouse_name || fg.warehouse_location || 'Kho Thành Phẩm'}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab 3.2: Xét duyệt nhập kho thành phẩm theo Lệnh SX */}
          {activeTab === 'receive_fg' && (
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Xét Duyệt Nhập Kho Thành Phẩm Từ Xưởng Sản Xuất</h3>
                  <p className="card-subtitle">
                    Các lệnh sản xuất đã hoàn thành nghiệm thu tại xưởng đang chờ Thủ kho chọn kho lưu trữ, cấp số Lô, NSX, HSD và nhập kho
                  </p>
                </div>
              </div>
              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Mã Lệnh SX</th>
                      <th>Sản Phẩm</th>
                      <th>Phân Xưởng SX</th>
                      <th>SL Đạt Chuẩn / Kế Hoạch</th>
                      <th>Tỷ Lệ Đạt</th>
                      <th>Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingFinishedGoods.length === 0 ? (
                      <tr>
                        <td colSpan="6" style={{ textAlign: 'center', padding: 28, color: '#94a3b8' }}>
                          Hiện không có lệnh sản xuất nào đang chờ duyệt nhập kho thành phẩm.
                        </td>
                      </tr>
                    ) : (
                      pendingFinishedGoods.map((po) => (
                        <tr key={po.order_id}>
                          <td style={{ fontWeight: 700, color: '#38bdf8' }}>{po.order_code}</td>
                          <td style={{ fontWeight: 600 }}>{po.product_name}</td>
                          <td>{po.workshop_name || 'Xưởng chính'}</td>
                          <td style={{ fontWeight: 700, color: '#10b981' }}>
                            {Number(po.good_quantity || po.completed_quantity || po.target_quantity).toLocaleString('vi-VN')} / {Number(po.target_quantity).toLocaleString('vi-VN')} {po.unit}
                          </td>
                          <td>
                            <span className="badge badge-emerald">{po.yield_rate ? `${po.yield_rate}%` : '100%'}</span>
                          </td>
                          <td>
                            <button type="button" className="btn btn-primary" style={{ padding: '6px 12px', fontSize: '0.8rem' }} onClick={() => handleOpenReceiveModal(po)}>
                              <Inbox size={14} />
                              <span>Duyệt Nhập Kho TP</span>
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab 3.3: Lịch sử lệnh SX đã nhập kho (Thay thế cho menu Sản xuất & Xưởng) */}
          {activeTab === 'received_history' && (
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Lịch Sử Các Lệnh Sản Xuất Đã Được Nhập Kho</h3>
                  <p className="card-subtitle">
                    Lưu vết các lệnh sản xuất đã hoàn tất nhập kho kèm Ngày duyệt nhập kho thành phẩm và Kho đang lưu trữ
                  </p>
                </div>
              </div>
              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Mã Lệnh SX</th>
                      <th>Sản Phẩm & Phiên Bản BOM</th>
                      <th>Phân Xưởng SX</th>
                      <th>Số Lượng Nhập Kho</th>
                      <th>Ngày Duyệt Nhập Kho</th>
                      <th>Kho Đang Lưu Trữ TP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {receivedProdOrders.length === 0 ? (
                      <tr>
                        <td colSpan="6" style={{ textAlign: 'center', padding: 28, color: '#94a3b8' }}>
                          Chưa có lệnh sản xuất nào được duyệt nhập kho.
                        </td>
                      </tr>
                    ) : (
                      receivedProdOrders.map((po) => (
                        <tr key={po.order_id}>
                          <td style={{ fontWeight: 700, color: '#38bdf8' }}>{po.order_code}</td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{po.product_name}</div>
                            <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>BOM: {po.bom_version || 'Chuẩn'}</div>
                          </td>
                          <td>{po.workshop_name || 'Xưởng sản xuất'}</td>
                          <td style={{ fontWeight: 700, color: '#10b981' }}>
                            {Number(po.good_quantity || po.completed_quantity || po.target_quantity).toLocaleString('vi-VN')} {po.unit}
                          </td>
                          <td style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>
                            {po.received_at ? String(po.received_at).slice(0, 16).replace('T', ' ') : 'Đã xác nhận'}
                            <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Bởi: {po.received_by || 'kho'}</div>
                          </td>
                          <td>
                            <span className="badge badge-emerald">{po.warehouse_name || 'Kho Thành Phẩm Trung Tâm'}</span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab 3.4: Kiểm tra tồn kho & Lập phiếu xuất kho TP theo đơn đại lý (Không có Lập đơn bán hàng) */}
          {activeTab === 'dealer_dispatch' && (
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Xuất Kho Thành Phẩm Theo Yêu Cầu Của Đại Lý</h3>
                  <p className="card-subtitle">
                    Tiếp nhận lệnh yêu cầu xuất kho từ Nhân viên phân phối — Kiểm tra số lượng tồn kho và lập phiếu xuất kho giao hàng
                  </p>
                </div>
              </div>
              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Mã Yêu Cầu</th>
                      <th>Đại Lý Nhận Hàng</th>
                      <th>Sản Phẩm & SL Yêu Cầu</th>
                      <th>Tồn Kho TP Hiện Tại</th>
                      <th>Trạng Thái</th>
                      <th>Thao Tác Kho</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dealerRequests.filter((d) => ['CHO_KHO_XUAT', 'DANG_GIAO_HANG', 'HOAN_THANH', 'DU_HANG_DA_XUAT'].includes(d.status)).map((d) => {
                      const canDispatch = d.status === 'CHO_KHO_XUAT'
                      return (
                        <tr key={d.request_id}>
                          <td style={{ fontWeight: 700, color: '#38bdf8' }}>{d.request_code}</td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{d.customer_name}</div>
                            <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>{d.customer_code}</div>
                          </td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{d.product_name}</div>
                            <div style={{ fontSize: '0.8rem', color: '#fbbf24', fontWeight: 700 }}>
                              SL yêu cầu: {Number(d.quantity_requested).toLocaleString('vi-VN')}
                            </div>
                          </td>
                          <td style={{ fontWeight: 700, color: '#10b981' }}>
                            {Number(d.available_stock ?? d.current_stock ?? 0).toLocaleString('vi-VN')}
                          </td>
                          <td>
                            <span className={`badge ${canDispatch ? 'badge-amber' : 'badge-emerald'}`}>
                              {canDispatch ? 'Chờ Kho Xuất Hàng' : d.status === 'DANG_GIAO_HANG' ? `Đang giao (${d.dispatch_code || ''})` : 'Hoàn thành xuất kho'}
                            </span>
                          </td>
                          <td>
                            {canDispatch ? (
                              <button type="button" className="btn btn-primary" style={{ padding: '6px 12px', fontSize: '0.78rem' }} onClick={() => handleWarehouseDispatchDealer(d.request_id)}>
                                <Truck size={14} />
                                <span>Lập Phiếu Xuất Kho</span>
                              </button>
                            ) : (
                              <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Mã xuất: {d.dispatch_code || '—'}</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab 3.5: Xử lý đổi trả hàng & Theo dõi hao hụt */}
          {activeTab === 'returns_loss' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div className="card">
                <div className="card-header">
                  <div>
                    <h3 className="card-title">Xử Lý Đổi Trả Hàng (Phân Loại Hàng Đạt Chuẩn vs Hàng Lỗi)</h3>
                    <p className="card-subtitle">
                      Hàng đạt chuẩn sẽ được cộng lại tồn kho thành phẩm bán; hàng lỗi/hỏng được tách riêng vào sổ theo dõi hao hụt
                    </p>
                  </div>
                </div>
                <div className="data-table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Mã Phiếu Trả</th>
                        <th>Đại Lý</th>
                        <th>Sản Phẩm & SL Trả</th>
                        <th>Ảnh Bằng Chứng</th>
                        <th>Lý Do Trả Hàng</th>
                        <th>Kết Quả Phân Loại Kho</th>
                        <th>Thao Tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orderReturns.filter((ret) => ret.inspection_status !== 'PENDING_DISTRIBUTION' && ret.inspection_status !== 'REJECTED').length === 0 ? (
                        <tr>
                          <td colSpan="7" style={{ textAlign: 'center', padding: 24, color: '#94a3b8' }}>
                            Chưa có phiếu đổi trả hàng nào được Phân phối duyệt chuyển sang Kho.
                          </td>
                        </tr>
                      ) : (
                        orderReturns
                          .filter((ret) => ret.inspection_status !== 'PENDING_DISTRIBUTION' && ret.inspection_status !== 'REJECTED')
                          .map((ret) => {
                          const inspected = ret.inspection_status === 'INSPECTED'
                          return (
                            <tr key={ret.return_id}>
                              <td style={{ fontWeight: 700, color: '#f43f5e' }}>{ret.return_code}</td>
                              <td style={{ fontWeight: 600 }}>{ret.customer_name}</td>
                              <td>
                                <div>{ret.product_name}</div>
                                <div style={{ fontWeight: 700, color: '#fbbf24' }}>Tổng trả: {ret.quantity_returned}</div>
                              </td>
                              <td>
                                {ret.evidence_image ? (
                                  <img
                                    src={ret.evidence_image}
                                    alt="Bằng chứng"
                                    style={{ width: 48, height: 36, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--border-subtle)' }}
                                  />
                                ) : (
                                  <span style={{ fontSize: '0.74rem', color: 'var(--text-dim)' }}>—</span>
                                )}
                              </td>
                              <td style={{ fontSize: '0.82rem', maxWidth: 220 }}>{ret.reason}</td>
                              <td>
                                {inspected ? (
                                  <div style={{ fontSize: '0.8rem' }}>
                                    <span style={{ color: '#10b981', fontWeight: 700 }}>Đạt chuẩn: +{ret.good_quantity}</span> |{' '}
                                    <span style={{ color: '#f43f5e', fontWeight: 700 }}>Lỗi tách riêng: {ret.defect_quantity}</span>
                                  </div>
                                ) : (
                                  <span className="badge badge-amber">Chờ kiểm định phân loại</span>
                                )}
                              </td>
                              <td>
                                {!inspected ? (
                                  <button type="button" className="btn btn-primary" style={{ padding: '6px 12px', fontSize: '0.78rem' }} onClick={() => handleOpenInspectReturnModal(ret)}>
                                    <CheckCircle size={14} />
                                    <span>Kiểm Định Phân Loại</span>
                                  </button>
                                ) : (
                                  <span className="badge badge-emerald">Đã xử lý kho</span>
                                )}
                              </td>
                            </tr>
                          )
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <div>
                    <h3 className="card-title">Sổ Theo Dõi Hàng Lỗi & Hao Hụt Kho</h3>
                    <p className="card-subtitle">Tách riêng hàng lỗi từ đổi trả và hao hụt trong quá trình sản xuất (không gộp vào tồn kho khả dụng)</p>
                  </div>
                </div>
                <div className="data-table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Nguồn Phát Sinh</th>
                        <th>Mã Tham Chiếu</th>
                        <th>Sản Phẩm</th>
                        <th>SL Hao Hụt / Lỗi</th>
                        <th>Lý Do Chi Tiết</th>
                        <th>Người Ghi Nhận</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lossLogs.length === 0 ? (
                        <tr>
                          <td colSpan="6" style={{ textAlign: 'center', padding: 20, color: '#94a3b8' }}>
                            Chưa có ghi nhận hàng lỗi / hao hụt kho.
                          </td>
                        </tr>
                      ) : (
                        lossLogs.map((l) => (
                          <tr key={l.loss_id}>
                            <td>
                              <span className={`badge ${l.source_type === 'RETURN_DEFECT' ? 'badge-rose' : 'badge-amber'}`}>
                                {l.source_type === 'RETURN_DEFECT' ? 'Hàng Lỗi Đổi Trả' : 'Hao Hụt Sản Xuất'}
                              </span>
                            </td>
                            <td style={{ fontWeight: 700 }}>{l.reference_code}</td>
                            <td>{l.product_name}</td>
                            <td style={{ fontWeight: 700, color: '#f43f5e' }}>-{l.quantity} {l.unit}</td>
                            <td style={{ fontSize: '0.82rem' }}>{l.reason}</td>
                            <td style={{ color: '#94a3b8' }}>{l.recorded_by}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ===================================================================== */}
      {/* PHÂN MỤC 4: TẠO BÁO CÁO & CẢNH BÁO AI                                 */}
      {/* ===================================================================== */}
      {activeSection === 'reports' && (
        <>
          <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn ${activeTab === 'export_history' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('export_history')}
            >
              <FileBarChart size={16} />
              <span>Tạo Báo Cáo & Lịch Sử Phiếu Nhập/Xuất</span>
            </button>
            <button
              type="button"
              className={`btn ${activeTab === 'ai_alerts' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('ai_alerts')}
            >
              <Sparkles size={16} />
              <span>Cảnh Báo Thiếu / Dư Hàng Theo AI ({aiForecast.length})</span>
            </button>
          </div>

          {activeTab === 'export_history' && (
            <div className="card">
              <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <h3 className="card-title">Báo Cáo Tồn Kho Tổng Hợp & Lịch Sử Xuất Nhập</h3>
                  <p className="card-subtitle">Xuất bản in PDF tiêu chuẩn kiểm toán hoặc bảng kê Excel toàn bộ tồn kho NVL & Thành phẩm</p>
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="button" className="btn btn-primary" onClick={() => window.print()}>
                    <Printer size={15} />
                    <span>Xuất Báo Cáo Tồn Kho (PDF / Bản In)</span>
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => api.downloadInventoryExport && window.open('/api/inventory/report/export', '_blank')}>
                    <Download size={15} />
                    <span>Xem JSON Dữ Liệu Kho</span>
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 20 }}>
                <div className="card" style={{ padding: 14, background: 'rgba(15, 23, 42, 0.5)' }}>
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Tổng Số Lượng Lô TP</div>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#10b981' }}>{finishedGoods.length} lô hàng</div>
                </div>
                <div className="card" style={{ padding: 14, background: 'rgba(15, 23, 42, 0.5)' }}>
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Phiếu Nhập Mua NVL</div>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#38bdf8' }}>{receipts.length} phiếu</div>
                </div>
                <div className="card" style={{ padding: 14, background: 'rgba(15, 23, 42, 0.5)' }}>
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Lệnh SX Đã Nhập Kho</div>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#a855f7' }}>{receivedProdOrders.length} lệnh</div>
                </div>
                <div className="card" style={{ padding: 14, background: 'rgba(15, 23, 42, 0.5)' }}>
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Ghi Nhận Lỗi / Hao Hụt</div>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#f43f5e' }}>{lossLogs.length} lượt</div>
                </div>
              </div>

              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Mã Lô / Phiếu</th>
                      <th>Loại Nghiệp Vụ</th>
                      <th>Đối Tượng / Sản Phẩm</th>
                      <th>Số Lượng</th>
                      <th>Thời Gian</th>
                    </tr>
                  </thead>
                  <tbody>
                    {receipts.slice(0, 8).map((r) => (
                      <tr key={`rec-${r.receipt_id}`}>
                        <td style={{ fontWeight: 700, color: '#38bdf8' }}>{r.receipt_code}</td>
                        <td><span className="badge badge-blue">Nhập kho NVL</span></td>
                        <td>{r.material_name} — {r.supplier_name}</td>
                        <td style={{ fontWeight: 700, color: '#10b981' }}>+{Number(r.quantity).toLocaleString('vi-VN')} {r.unit}</td>
                        <td style={{ fontSize: '0.8rem', color: '#94a3b8' }}>{String(r.created_at || '').slice(0, 16)}</td>
                      </tr>
                    ))}
                    {receivedProdOrders.slice(0, 8).map((po) => (
                      <tr key={`rpo-${po.order_id}`}>
                        <td style={{ fontWeight: 700, color: '#10b981' }}>{po.order_code}</td>
                        <td><span className="badge badge-emerald">Nhập kho TP</span></td>
                        <td>{po.product_name} ({po.warehouse_name})</td>
                        <td style={{ fontWeight: 700, color: '#10b981' }}>+{Number(po.good_quantity || po.completed_quantity).toLocaleString('vi-VN')} {po.unit}</td>
                        <td style={{ fontSize: '0.8rem', color: '#94a3b8' }}>{String(po.received_at || '').slice(0, 16)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'ai_alerts' && (
            <div className="card">
              <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <h3 className="card-title">Cảnh Báo Thiếu Hàng & Dư Thừa Tồn Kho Từ AI (30 Ngày Tới)</h3>
                  <p className="card-subtitle">Hệ thống AI đối chiếu tồn kho thành phẩm hiện tại với nhu cầu dự báo để cảnh báo sớm cho Ban Giám Đốc & Thủ kho</p>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() =>
                    exportForecastPdfReport({
                      items: aiForecast,
                      modelInfo: aiModelInfo,
                      roleTitle: 'Ban Giám Đốc / Quản Lý Kho',
                    })
                  }
                >
                  <Printer size={15} />
                  <span>Xuất Báo Cáo Dự Báo AI (PDF)</span>
                </button>
              </div>

              {aiModelInfo && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 12,
                    alignItems: 'center',
                    padding: '8px 12px',
                    marginBottom: 14,
                    borderRadius: 8,
                    background: 'rgba(15, 23, 42, 0.55)',
                    border: '1px solid rgba(56, 189, 248, 0.25)',
                    fontSize: '0.78rem',
                    color: '#cbd5e1',
                  }}
                >
                  <span>
                    <strong style={{ color: '#38bdf8' }}>Mô hình ML:</strong> {aiModelInfo.best_model} ({aiModelInfo.framework})
                  </span>
                  <span>
                    <strong style={{ color: '#10b981' }}>MAE:</strong> {Number(aiModelInfo.metrics?.mae ?? 0).toLocaleString('vi-VN')}
                  </span>
                  <span>
                    <strong style={{ color: '#10b981' }}>RMSE:</strong> {Number(aiModelInfo.metrics?.rmse ?? 0).toLocaleString('vi-VN')}
                  </span>
                  <span>
                    <strong style={{ color: '#f59e0b' }}>MAPE:</strong> {aiModelInfo.metrics?.mape_pct ?? 0}%
                  </span>
                  <span style={{ color: '#94a3b8' }}>
                    Dữ liệu: {aiModelInfo.data_source?.total_days} ngày ({aiModelInfo.data_source?.date_range})
                  </span>
                </div>
              )}

              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Mã SP</th>
                      <th>Tên Sản Phẩm</th>
                      <th>Tồn Kho Thực Tế</th>
                      <th>Dự Báo Nhu Cầu 30 Ngày</th>
                      <th>Chênh Lệch</th>
                      <th>Ngày Tồn & SS/ROP</th>
                      <th>Cảnh Báo AI</th>
                    </tr>
                  </thead>
                  <tbody>
                    {aiForecast.map((item) => {
                      const st = item.status || item.alert_level || 'SAFE'
                      const cls =
                        st === 'CRITICAL_SHORTAGE'
                          ? 'badge-rose'
                          : st === 'LOW_STOCK' || st === 'WARNING_LOW'
                          ? 'badge-amber'
                          : st === 'OVERSTOCK'
                          ? 'badge-blue'
                          : 'badge-emerald'
                      const demand30d = Number(item.projected_demand_30d ?? item.forecast_demand_30d ?? 0)
                      const gap = Number(item.gap_quantity ?? item.difference ?? Number(item.current_stock ?? 0) - demand30d)
                      const unitLabel = item.unit || 'Đơn vị'
                      return (
                        <tr key={item.product_id}>
                          <td style={{ fontWeight: 700 }}>{item.product_code}</td>
                          <td style={{ fontWeight: 600 }}>{item.product_name}</td>
                          <td style={{ fontWeight: 700 }}>
                            {Number(item.current_stock ?? 0).toLocaleString('vi-VN')} {unitLabel}
                          </td>
                          <td style={{ color: '#38bdf8', fontWeight: 700 }}>
                            <div>{demand30d.toLocaleString('vi-VN')} {unitLabel}</div>
                            {item.prediction_source && (
                              <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 500 }}>
                                {item.prediction_source === 'HEURISTIC_FALLBACK' ? 'Heuristic Fallback' : item.prediction_source.replace('ML_', 'ML: ')}
                              </div>
                            )}
                          </td>
                          <td style={{ fontWeight: 700, color: gap < 0 ? '#f43f5e' : '#10b981' }}>
                            {gap > 0 ? `+${gap.toLocaleString('vi-VN')}` : gap.toLocaleString('vi-VN')} {unitLabel}
                          </td>
                          <td style={{ fontWeight: 600, color: Number(item.days_of_supply ?? 0) < 15 ? '#f43f5e' : '#cbd5e1' }}>
                            <div>{item.days_of_supply ?? 0} ngày</div>
                            {(item.safety_stock !== undefined || item.reorder_point !== undefined) && (
                              <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 500 }}>
                                SS: {Number(item.safety_stock ?? 0).toLocaleString('vi-VN')} | ROP: {Number(item.reorder_point ?? 0).toLocaleString('vi-VN')}
                              </div>
                            )}
                          </td>
                          <td>
                            <span className={`badge ${cls}`} style={{ whiteSpace: 'normal', lineHeight: 1.4, textAlign: 'left' }}>
                              {item.recommendation || item.badge || item.status_label}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* ===================================================================== */}
      {/* MODALS CHO QUẢN LÝ KHO                                                */}
      {/* ===================================================================== */}

      {/* 1. Modal Xem chi tiết NVL & 3 nút quyết định (Duyệt / Hẹn bổ sung / Từ chối) */}
      {inspectReq && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 680 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div>
                <h3 style={{ margin: 0 }}>Chi Tiết Nguyên Vật Liệu - Phiếu {inspectReq.req_code}</h3>
                <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: '#94a3b8' }}>
                  Lệnh SX: <strong>{inspectReq.order_code}</strong> • {inspectReq.product_name} ({inspectReq.target_quantity} {inspectReq.product_unit})
                </p>
              </div>
              <button type="button" className="btn btn-secondary" onClick={() => setInspectReq(null)}>
                <X size={16} />
              </button>
            </div>

            <div className="data-table-wrapper" style={{ marginBottom: 16 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Nguyên Vật Liệu</th>
                    <th>Định Mức/SP</th>
                    <th>Tổng Cần Xuất</th>
                    <th>Tồn Hiện Có</th>
                    <th>Tình Trạng</th>
                  </tr>
                </thead>
                <tbody>
                  {(inspectReq.bom_details || []).map((b) => (
                    <tr key={b.material_id}>
                      <td style={{ fontWeight: 600 }}>{b.material_name}</td>
                      <td>{b.quantity_per_unit} {b.unit}</td>
                      <td style={{ fontWeight: 700, color: '#fbbf24' }}>{Number(b.needed_qty).toLocaleString('vi-VN')} {b.unit}</td>
                      <td style={{ fontWeight: 700, color: b.is_enough ? '#10b981' : '#f43f5e' }}>
                        {Number(b.current_stock).toLocaleString('vi-VN')} {b.unit}
                      </td>
                      <td>
                        {b.is_enough ? (
                          <span className="badge badge-emerald">Đủ</span>
                        ) : (
                          <span className="badge badge-rose">Thiếu {Number(b.deficit_qty || 0).toLocaleString('vi-VN')} {b.unit}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {inspectReq.status !== 'APPROVED' && inspectReq.status !== 'REJECTED' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 14, borderRadius: 10, background: 'rgba(15, 23, 42, 0.6)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="form-group">
                    <label className="form-label">Ngày Hẹn Bổ Sung NVL (Nếu chọn Hẹn)</label>
                    <input type="date" className="form-input" value={deferDate} onChange={(e) => setDeferDate(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Lý Do Từ Chối (Nếu chọn Từ chối)</label>
                    <input className="form-input" placeholder="Nhập lý do..." value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-secondary" style={{ borderColor: '#f43f5e', color: '#fb7185' }} onClick={() => handleDecideRequisition(inspectReq.req_id, 'REJECT')}>
                    <XCircle size={15} />
                    <span>Từ Chối</span>
                  </button>
                  <button type="button" className="btn btn-secondary" style={{ borderColor: '#f59e0b', color: '#fbbf24' }} onClick={() => handleDecideRequisition(inspectReq.req_id, 'DEFER_FOR_RESTOCK')}>
                    <Clock size={15} />
                    <span>Hẹn Để Bổ Sung NVL</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!inspectReq.is_stock_sufficient}
                    onClick={() => handleDecideRequisition(inspectReq.req_id, 'APPROVE')}
                  >
                    <CheckCircle2 size={15} />
                    <span>Chấp Nhận Duyệt Xuất NVL</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. Modal Thêm / Sửa Kho Hàng */}
      {warehouseModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 540 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>{editingWarehouse ? 'Chỉnh Sửa Kho Hàng' : 'Thêm Mới Kho Hàng'}</h3>
              <button type="button" className="btn btn-secondary" onClick={() => setWarehouseModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveWarehouse} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Mã Kho</label>
                  <input className="form-input" value={warehouseForm.warehouse_code} onChange={(e) => setWarehouseForm({ ...warehouseForm, warehouse_code: e.target.value })} disabled={!!editingWarehouse} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Loại Kho</label>
                  <select className="form-select" value={warehouseForm.warehouse_type} onChange={(e) => setWarehouseForm({ ...warehouseForm, warehouse_type: e.target.value })}>
                    <option value="KHO_THANH_PHAM">Kho Thành Phẩm</option>
                    <option value="KHO_NGUYEN_VAT_LIEU">Kho Nguyên Vật Liệu</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Tên Kho Hàng</label>
                <input className="form-input" value={warehouseForm.warehouse_name} onChange={(e) => setWarehouseForm({ ...warehouseForm, warehouse_name: e.target.value })} required />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Người Phụ Trách</label>
                  <input className="form-input" value={warehouseForm.manager_name} onChange={(e) => setWarehouseForm({ ...warehouseForm, manager_name: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">SĐT Liên Hệ</label>
                  <input className="form-input" value={warehouseForm.contact_phone} onChange={(e) => setWarehouseForm({ ...warehouseForm, contact_phone: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Địa Điểm Lưu Trữ</label>
                <input className="form-input" value={warehouseForm.location} onChange={(e) => setWarehouseForm({ ...warehouseForm, location: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Sức Chứa Thiết Kế</label>
                <input className="form-input" value={warehouseForm.capacity} onChange={(e) => setWarehouseForm({ ...warehouseForm, capacity: e.target.value })} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setWarehouseModalOpen(false)}>Hủy</button>
                <button type="submit" className="btn btn-primary">Lưu Thông Tin Kho</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Modal Lịch sử kho */}
      {historyWarehouse && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 680 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Lịch Sử Xuất Nhập: {historyWarehouse.warehouse_name}</h3>
              <button type="button" className="btn btn-secondary" onClick={() => setHistoryWarehouse(null)}>
                <X size={16} />
              </button>
            </div>
            {loadingWhHistory ? (
              <div style={{ padding: 24, textAlign: 'center', color: '#94a3b8' }}>Đang tải lịch sử...</div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <h4 style={{ margin: '0 0 8px', fontSize: '0.88rem', color: '#10b981' }}>Nhập Kho Gần Nhất</h4>
                  {(warehouseHistory.inbounds || []).slice(0, 6).map((inb, i) => (
                    <div key={i} style={{ padding: '8px 10px', borderBottom: '1px solid var(--border-subtle)', fontSize: '0.8rem' }}>
                      <strong>{inb.lot_number}</strong> • {inb.product_name} (+{inb.quantity_in_stock})
                    </div>
                  ))}
                </div>
                <div>
                  <h4 style={{ margin: '0 0 8px', fontSize: '0.88rem', color: '#38bdf8' }}>Xuất Kho Gần Nhất</h4>
                  {(warehouseHistory.outbounds || []).slice(0, 6).map((outb, i) => (
                    <div key={i} style={{ padding: '8px 10px', borderBottom: '1px solid var(--border-subtle)', fontSize: '0.8rem' }}>
                      <strong>{outb.dispatch_code}</strong> • {outb.customer_name}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. Modal Thêm / Sửa Nhà Cung Cấp */}
      {supplierModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 520 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>{editingSupplier ? 'Chỉnh Sửa Nhà Cung Cấp' : 'Thêm Mới Nhà Cung Cấp'}</h3>
              <button type="button" className="btn btn-secondary" onClick={() => setSupplierModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveSupplier} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Mã NCC</label>
                  <input className="form-input" value={supplierForm.supplier_code} onChange={(e) => setSupplierForm({ ...supplierForm, supplier_code: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Tên Nhà Cung Cấp</label>
                  <input className="form-input" value={supplierForm.supplier_name} onChange={(e) => setSupplierForm({ ...supplierForm, supplier_name: e.target.value })} required />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Người Đại Diện</label>
                  <input className="form-input" value={supplierForm.contact_name} onChange={(e) => setSupplierForm({ ...supplierForm, contact_name: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">SĐT Liên Hệ</label>
                  <input className="form-input" value={supplierForm.phone} onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Địa Chỉ</label>
                <input className="form-input" value={supplierForm.address} onChange={(e) => setSupplierForm({ ...supplierForm, address: e.target.value })} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setSupplierModalOpen(false)}>Hủy</button>
                <button type="submit" className="btn btn-primary">Lưu Nhà Cung Cấp</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. Modal Duyệt Nhập Kho Thành Phẩm (Bắt buộc chọn Kho lưu trữ) */}
      {receivingOrder && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 520 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Duyệt Nhập Kho Thành Phẩm: {receivingOrder.order_code}</h3>
              <button type="button" className="btn btn-secondary" onClick={() => setReceivingOrder(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleConfirmReceiveFinishedGoods} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="form-group">
                <label className="form-label">Chọn Kho Lưu Trữ Thành Phẩm (*)</label>
                <select
                  className="form-select"
                  value={receiveForm.warehouse_id}
                  onChange={(e) => setReceiveForm({ ...receiveForm, warehouse_id: Number(e.target.value) })}
                  required
                >
                  {warehouses.map((w) => (
                    <option key={w.warehouse_id} value={w.warehouse_id}>
                      {w.warehouse_name} ({w.warehouse_code})
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Số Lô Thành Phẩm (LOT)</label>
                  <input className="form-input" value={receiveForm.lot_number} onChange={(e) => setReceiveForm({ ...receiveForm, lot_number: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Số Lượng Thực Nhập</label>
                  <input type="number" className="form-input" value={receiveForm.quantity} onChange={(e) => setReceiveForm({ ...receiveForm, quantity: e.target.value })} min="1" required />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Ngày Sản Xuất (NSX)</label>
                  <input type="date" className="form-input" value={receiveForm.manufactured_date} onChange={(e) => setReceiveForm({ ...receiveForm, manufactured_date: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Hạn Sử Dụng (HSD)</label>
                  <input type="date" className="form-input" value={receiveForm.expiry_date} onChange={(e) => setReceiveForm({ ...receiveForm, expiry_date: e.target.value })} required />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setReceivingOrder(null)}>Hủy</button>
                <button type="submit" className="btn btn-primary">Xác Nhận Nhập Kho TP</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. Modal Kiểm định Phân loại Đổi trả hàng (Đạt chuẩn vs Lỗi hao hụt) */}
      {inspectingReturn && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 500 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Kiểm Định Phân Loại Hàng Trả ({inspectingReturn.return_code})</h3>
              <button type="button" className="btn btn-secondary" onClick={() => setInspectingReturn(null)}>
                <X size={16} />
              </button>
            </div>
            <p style={{ fontSize: '0.84rem', color: '#94a3b8', marginBottom: 12 }}>
              Sản phẩm: <strong>{inspectingReturn.product_name}</strong> — Tổng số lượng trả: <strong>{inspectingReturn.quantity_returned}</strong>
            </p>
            <form onSubmit={handleConfirmInspectReturn} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">SL Đạt Chuẩn (Nhập Lại Kho Bán)</label>
                  <input
                    type="number"
                    className="form-input"
                    min="0"
                    value={returnInspectForm.good_quantity}
                    onChange={(e) => setReturnInspectForm({ ...returnInspectForm, good_quantity: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">SL Lỗi Hỏng (Tách Theo Dõi Hao Hụt)</label>
                  <input
                    type="number"
                    className="form-input"
                    min="0"
                    value={returnInspectForm.defect_quantity}
                    onChange={(e) => setReturnInspectForm({ ...returnInspectForm, defect_quantity: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Kho Tiếp Nhận Hàng Đạt Chuẩn</label>
                <select
                  className="form-select"
                  value={returnInspectForm.warehouse_id}
                  onChange={(e) => setReturnInspectForm({ ...returnInspectForm, warehouse_id: Number(e.target.value) })}
                >
                  {warehouses.map((w) => (
                    <option key={w.warehouse_id} value={w.warehouse_id}>{w.warehouse_name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Ghi Chú Kiểm Định</label>
                <input className="form-input" value={returnInspectForm.notes} onChange={(e) => setReturnInspectForm({ ...returnInspectForm, notes: e.target.value })} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setInspectingReturn(null)}>Hủy</button>
                <button type="submit" className="btn btn-primary">Xác Nhận Phân Loại Kho</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
