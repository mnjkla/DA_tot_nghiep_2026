import React, { useEffect, useState } from 'react'
import {
  Plus,
  Play,
  CheckCircle,
  Clock,
  AlertTriangle,
  ClipboardList,
  ShieldCheck,
  Factory,
  Layers,
  Eye,
  Edit,
  Trash2,
  Phone,
  MapPin,
  User,
  History,
  FileText,
  Printer,
  X,
  XCircle,
  ShoppingCart,
  ArrowRight,
  Package,
} from 'lucide-react'
import { api } from '../services/api'
import SortableHeader, { useTableSort, sortArrayByField } from '../components/SortableHeader'

const PROD_SECTION_DEFAULT_TAB = {
  products_bom: 'products_list',
  workshops: 'workshops_list',
  orders: 'current_orders',
  dealer_requests: 'dealer_shortage_list',
  reports: 'monthly_report',
}

export default function Production({ addToast, currentUser, activeSectionProp }) {
  const urlSec = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('section') : null
  const initSection = activeSectionProp || urlSec || 'orders'

  const [activeSection, setActiveSection] = useState(initSection)
  const [activeTab, setActiveTab] = useState(PROD_SECTION_DEFAULT_TAB[initSection] || 'current_orders')

  useEffect(() => {
    const sec = activeSectionProp || (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('section') : null)
    if (sec && PROD_SECTION_DEFAULT_TAB[sec]) {
      setActiveSection(sec)
      setActiveTab(PROD_SECTION_DEFAULT_TAB[sec])
    }
  }, [activeSectionProp])

  const [orders, setOrders] = useState([])
  const [products, setProducts] = useState([])
  const [materials, setMaterials] = useState([])
  const [workshops, setWorkshops] = useState([])
  const [dealerShortageRequests, setDealerShortageRequests] = useState([])
  const [monthlySummary, setMonthlySummary] = useState({ data: [], monthly_breakdown: [] })
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('ALL')
  const { sortConfig: poSort, handleSort: handlePoSort } = useTableSort('order_id', 'desc')

  // State Tạo Lệnh SX mới (Sub-tab Tạo lệnh)
  const [selectedProductId, setSelectedProductId] = useState('')
  const [targetQuantity, setTargetQuantity] = useState(100)
  const [selectedWorkshopId, setSelectedWorkshopId] = useState(1)
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [endDate, setEndDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + 7)
    return d.toISOString().slice(0, 10)
  })
  const [notes, setNotes] = useState('Lệnh sản xuất kế hoạch')
  const [previewBom, setPreviewBom] = useState([])

  // Modal Xem Chi Tiết Lệnh Sản Xuất
  const [showDetailModal, setShowDetailModal] = useState(false)
  const [detailOrder, setDetailOrder] = useState(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  // Modal Form Nghiệm Thu Hoàn Thành Lệnh SX & Tạo Lệnh Nhập Kho
  const [inspectOrder, setInspectOrder] = useState(null)
  const [inspectForm, setInspectForm] = useState({
    good_quantity: 0,
    defect_quantity: 0,
    notes: '',
  })

  // Modal Hủy Lệnh Sản Xuất (Bắt buộc nhập/chọn lý do hủy)
  const [cancelOrderModal, setCancelOrderModal] = useState(null)
  const [cancelReason, setCancelReason] = useState('Thay đổi kế hoạch sản xuất / đơn hàng')
  const [returnMaterialsOnCancel, setReturnMaterialsOnCancel] = useState(true)

  // State Quản lý Sản phẩm (Thêm/Sửa)
  const [productModalOpen, setProductModalOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)
  const [productForm, setProductForm] = useState({
    product_code: '',
    product_name: '',
    unit: 'lọ',
    packaging_spec: 'Thùng 24 đơn vị',
    cost_price: 20000,
    selling_price: 45000,
    health_benefits: '',
    bom_items: [],
  })

  // State Quản lý Định mức BOM & Lịch sử phiên bản
  const [bomProductId, setBomProductId] = useState(1)
  const [bomItems, setBomItems] = useState([])
  const [bomHistory, setBomHistory] = useState([])

  // State Quản lý Xưởng sản xuất
  const [showWorkshopModal, setShowWorkshopModal] = useState(false)
  const [editingWorkshop, setEditingWorkshop] = useState(null)
  const [wsCode, setWsCode] = useState('')
  const [wsName, setWsName] = useState('')
  const [wsType, setWsType] = useState('YEN_SAO')
  const [wsLocation, setWsLocation] = useState('')
  const [wsManager, setWsManager] = useState('')
  const [wsPhone, setWsPhone] = useState('')
  const [wsCapacity, setWsCapacity] = useState(3000)
  const [wsStatus, setWsStatus] = useState('ACTIVE')

  // Modal Lịch sử riêng 1 phân xưởng
  const [showHistoryModal, setShowHistoryModal] = useState(false)
  const [historyWorkshop, setHistoryWorkshop] = useState(null)
  const [historyOrders, setHistoryOrders] = useState([])

  // Modal Duyệt Yêu cầu SX bổ sung từ Đại lý
  const [approvingDealerReq, setApprovingDealerReq] = useState(null)
  const [dealerApproveForm, setDealerApproveForm] = useState({
    promised_delivery_date: (() => {
      const d = new Date()
      d.setDate(d.getDate() + 5)
      return d.toISOString().slice(0, 10)
    })(),
    workshop_id: 1,
    notes: '',
  })

  const fetchProductionData = () => {
    setLoading(true)
    Promise.all([
      api.getProductionOrders(),
      api.getProducts(),
      api.getMaterials ? api.getMaterials().catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      api.getWorkshops ? api.getWorkshops().catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      api.getProductionMonthlySummary ? api.getProductionMonthlySummary().catch(() => ({ data: [], monthly_breakdown: [] })) : Promise.resolve({ data: [], monthly_breakdown: [] }),
      api.getDealerShortageRequests ? api.getDealerShortageRequests().catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
    ])
      .then(([ordersRes, prodRes, matRes, wsRes, monthRes, dsrRes]) => {
        setOrders(ordersRes.data || [])
        const prods = prodRes.data || []
        setProducts(prods)
        setMaterials(matRes.data || [])
        const wsList = wsRes.data || []
        setWorkshops(wsList)
        setMonthlySummary(monthRes || { data: [], monthly_breakdown: [] })
        setDealerShortageRequests(dsrRes.data || [])
        if (prods.length > 0 && !selectedProductId) {
          setSelectedProductId(prods[0].product_id)
        }
        if (prods.length > 0 && !bomProductId) {
          setBomProductId(prods[0].product_id)
        }
        if (wsList.length > 0 && !selectedWorkshopId) {
          setSelectedWorkshopId(wsList[0].workshop_id)
        }
      })
      .catch((err) => {
        console.error(err)
        addToast && addToast(err.message, 'error')
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    fetchProductionData()
  }, [])

  // Tải BOM khi đổi sản phẩm trong form tạo lệnh hoặc tab BOM
  useEffect(() => {
    if (selectedProductId && api.getBOM) {
      api.getBOM(selectedProductId).then((res) => setPreviewBom(res.bom || [])).catch(() => setPreviewBom([]))
    }
  }, [selectedProductId])

  useEffect(() => {
    if (bomProductId && api.getBOM) {
      Promise.all([
        api.getBOM(bomProductId).catch(() => ({ bom: [] })),
        api.getBomHistory ? api.getBomHistory(bomProductId).catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      ]).then(([bRes, hRes]) => {
        setBomItems((bRes.bom || []).map((x) => ({ material_id: x.material_id, material_name: x.material_name, unit: x.material_unit || x.unit, quantity_required: x.quantity_required, notes: x.notes || '' })))
        setBomHistory(hRes.data || [])
      })
    }
  }, [bomProductId])

  // Handlers: Lệnh Sản Xuất
  const handleStartOrder = async (orderId) => {
    try {
      const res = await api.startProductionOrder(orderId)
      addToast && addToast(res.message, 'success')
      fetchProductionData()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  const handleOpenInspectModal = (order) => {
    setInspectOrder(order)
    setInspectForm({
      good_quantity: order.target_quantity || 100,
      defect_quantity: 0,
      notes: `Nghiệm thu hoàn thành lệnh ${order.order_code}`,
    })
  }

  const handleConfirmInspectAndCreateReceipt = async (e) => {
    e.preventDefault()
    if (!inspectOrder) return
    try {
      const res = await api.inspectAndCompleteProductionOrder(inspectOrder.order_id, {
        good_quantity: Number(inspectForm.good_quantity),
        defect_quantity: Number(inspectForm.defect_quantity),
        notes: inspectForm.notes,
        inspected_by: currentUser?.username || 'sanxuat',
      })
      addToast && addToast(res.message, 'success')
      setInspectOrder(null)
      fetchProductionData()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  const handleCancelOrder = (orderId, orderCode = '') => {
    setCancelReason('Thay đổi kế hoạch sản xuất / đơn hàng')
    setReturnMaterialsOnCancel(true)
    setCancelOrderModal({ order_id: orderId, order_code: orderCode || `#${orderId}` })
  }

  const handleConfirmCancelOrder = async (e) => {
    e.preventDefault()
    if (!cancelOrderModal) return
    const trimmed = cancelReason.trim()
    if (!trimmed) {
      addToast && addToast('Vui lòng nhập lý do hủy lệnh sản xuất!', 'error')
      return
    }
    try {
      const res = await api.cancelProductionOrder(cancelOrderModal.order_id, {
        reason: trimmed,
        return_materials: returnMaterialsOnCancel,
      })
      addToast && addToast(res.message, 'success')
      setCancelOrderModal(null)
      fetchProductionData()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  const todayStr = new Date().toISOString().slice(0, 10)

  const handleCreateOrder = async (e) => {
    e.preventDefault()
    if (!selectedProductId || targetQuantity <= 0) {
      addToast && addToast('Vui lòng chọn sản phẩm và số lượng hợp lệ', 'error')
      return
    }
    if (startDate < todayStr) {
      addToast && addToast('Ngày bắt đầu sản xuất không được nhỏ hơn ngày hôm nay!', 'error')
      return
    }
    if (endDate && endDate < startDate) {
      addToast && addToast('Hạn hoàn thành (Deadline) phải lớn hơn hoặc bằng ngày bắt đầu!', 'error')
      return
    }
    try {
      const res = await api.createProductionOrder({
        product_id: Number(selectedProductId),
        target_quantity: Number(targetQuantity),
        workshop_id: Number(selectedWorkshopId || 1),
        start_time: startDate,
        end_time: endDate,
        notes,
        requested_by: currentUser ? `${currentUser.username} (${currentUser.full_name})` : 'sanxuat',
      })
      addToast && addToast(res.message, 'success')
      fetchProductionData()
      setActiveTab('current_orders')
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  const handleViewDetails = async (orderId) => {
    setShowDetailModal(true)
    setLoadingDetail(true)
    try {
      const data = await api.getProductionOrderDetails(orderId)
      setDetailOrder(data)
    } catch (err) {
      addToast && addToast(err.message, 'error')
      setShowDetailModal(false)
    } finally {
      setLoadingDetail(false)
    }
  }

  // Handlers: Sản Phẩm
  const handleOpenAddProduct = () => {
    setEditingProduct(null)
    const defaultBom = materials.length > 0
      ? [{
          material_id: materials[0].material_id,
          material_name: materials[0].material_name,
          unit: materials[0].unit,
          quantity_required: 2.5,
        }]
      : []
    setProductForm({
      product_code: `SP${String(products.length + 1).padStart(2, '0')}`,
      product_name: '',
      unit: 'lọ',
      packaging_spec: 'Thùng 24 đơn vị',
      cost_price: 20000,
      selling_price: 45000,
      health_benefits: 'Bồi bổ sức khỏe, tăng cường đề kháng tự nhiên.',
      bom_items: defaultBom,
    })
    setProductModalOpen(true)
  }

  const handleOpenEditProduct = (p) => {
    setEditingProduct(p)
    setProductForm({
      product_code: p.product_code || '',
      product_name: p.product_name || '',
      unit: p.unit || 'lọ',
      packaging_spec: p.packaging_spec || p.case_spec || 'Thùng 24 đơn vị',
      cost_price: p.cost_price || 20000,
      selling_price: p.selling_price || 45000,
      health_benefits: p.health_benefits || '',
    })
    setProductModalOpen(true)
  }

  const handleSaveProduct = async (e) => {
    e.preventDefault()
    try {
      if (editingProduct) {
        const res = await api.updateProduct(editingProduct.product_id, productForm)
        addToast && addToast(res.message, 'success')
      } else {
        const payload = {
          ...productForm,
          bom_items: (productForm.bom_items || [])
            .filter((it) => it.material_id && Number(it.quantity_required) > 0)
            .map((it) => ({
              material_id: Number(it.material_id),
              quantity_required: Number(it.quantity_required),
              notes: it.notes || '',
            })),
        }
        const res = await api.createProduct(payload)
        addToast && addToast(res.message, 'success')
      }
      setProductModalOpen(false)
      fetchProductionData()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  const handleDeleteProduct = async (p) => {
    if (!window.confirm(`Bạn có chắc muốn xóa sản phẩm "${p.product_name}" (${p.product_code})?`)) return
    try {
      const res = await api.deleteProduct(p.product_id)
      addToast && addToast(res.message, res.action === 'ARCHIVED' ? 'info' : 'success')
      fetchProductionData()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  // Handlers: Định mức BOM
  const handleAddBomLine = () => {
    const firstMat = materials[0]
    if (!firstMat) return
    setBomItems((prev) => [
      ...prev,
      { material_id: firstMat.material_id, material_name: firstMat.material_name, unit: firstMat.unit, quantity_required: 1, notes: '' },
    ])
  }

  const handleSaveBomVersion = async () => {
    try {
      const payload = {
        items: bomItems.map((it) => ({
          material_id: Number(it.material_id),
          quantity_required: Number(it.quantity_required),
          notes: it.notes || '',
        })),
      }
      const res = await api.updateBOM(bomProductId, payload)
      addToast && addToast(res.message, 'success')
      if (api.getBomHistory) {
        const hRes = await api.getBomHistory(bomProductId)
        setBomHistory(hRes.data || [])
      }
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  const handleDeleteProductBom = async () => {
    const curProd = products.find((p) => Number(p.product_id) === Number(bomProductId))
    const label = curProd ? `${curProd.product_name} (${curProd.product_code})` : `#${bomProductId}`
    if (!window.confirm(`Bạn có chắc muốn xóa định mức BOM của sản phẩm "${label}"?\n(Nếu sản phẩm còn tồn kho hoặc đã có lệnh sản xuất, định mức sẽ được ẩn đi để bảo toàn dữ liệu)`)) return
    try {
      const res = await api.deleteBOM(bomProductId)
      addToast && addToast(res.message, res.action === 'HIDDEN' ? 'info' : 'success')
      setBomItems([])
      if (api.getBomHistory) {
        const hRes = await api.getBomHistory(bomProductId)
        setBomHistory(hRes.data || [])
      }
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  const handleDeleteBomHistory = async (h) => {
    if (!window.confirm(`Xóa phiên bản BOM "${h.version_code}"?`)) return
    try {
      const res = await api.deleteBomHistory(bomProductId, h.history_id)
      addToast && addToast(res.message, res.action === 'HIDDEN' ? 'info' : 'success')
      if (api.getBomHistory) {
        const hRes = await api.getBomHistory(bomProductId)
        setBomHistory(hRes.data || [])
      }
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  // Handlers: Xưởng
  const handleOpenWorkshopModal = (ws = null) => {
    if (ws) {
      setEditingWorkshop(ws)
      setWsCode(ws.workshop_code || '')
      setWsName(ws.workshop_name || '')
      setWsType(ws.workshop_type || 'YEN_SAO')
      setWsLocation(ws.location || '')
      setWsManager(ws.manager_name || '')
      setWsPhone(ws.contact_phone || '')
      setWsCapacity(ws.capacity_per_day || 3000)
      setWsStatus(ws.status || 'ACTIVE')
    } else {
      setEditingWorkshop(null)
      setWsCode(`WS_${String(workshops.length + 1).padStart(2, '0')}`)
      setWsName('')
      setWsType('YEN_SAO')
      setWsLocation('KCN Khánh Hòa')
      setWsManager('Lê Văn Sản')
      setWsPhone('0908000111')
      setWsCapacity(3000)
      setWsStatus('ACTIVE')
    }
    setShowWorkshopModal(true)
  }

  const handleSaveWorkshop = async (e) => {
    e.preventDefault()
    try {
      const payload = {
        workshop_code: wsCode,
        workshop_name: wsName,
        workshop_type: wsType,
        location: wsLocation,
        manager_name: wsManager,
        contact_phone: wsPhone,
        capacity_per_day: Number(wsCapacity),
        status: wsStatus,
      }
      const res = editingWorkshop
        ? await api.updateWorkshop(editingWorkshop.workshop_id, payload)
        : await api.createWorkshop(payload)
      addToast && addToast(res.message, 'success')
      setShowWorkshopModal(false)
      fetchProductionData()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  const handleOpenWorkshopHistory = (ws) => {
    setHistoryWorkshop(ws)
    setHistoryOrders(orders.filter((o) => o.workshop_id === ws.workshop_id))
    setShowHistoryModal(true)
  }

  // Handlers: Yêu cầu SX bổ sung từ Đại lý
  const handleDecideDealerReq = async (reqId, action, payload = {}) => {
    try {
      const res = await api.decideDealerShortageRequest(reqId, { action, ...payload })
      addToast && addToast(res.message, 'success')
      setApprovingDealerReq(null)
      fetchProductionData()
      if (action === 'APPROVE') {
        setActiveSection('orders')
        setActiveTab('current_orders')
      }
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  const getStatusBadge = (o) => {
    if (o.status === 'CANCELLED') return { label: 'Đã hủy', cls: 'badge-rose' }
    if (o.status === 'PENDING') return { label: 'Chờ duyệt NVL', cls: 'badge-amber' }
    if (o.status === 'MATERIALS_APPROVED') return { label: 'Đã duyệt NVL', cls: 'badge-blue' }
    if (o.status === 'IN_PROGRESS') return { label: 'Đang sản xuất', cls: 'badge-blue' }
    if (o.status === 'PENDING_WAREHOUSE_RECEIPT' || (o.status === 'COMPLETED' && o.receipt_status !== 'DA_NHAP_KHO')) {
      return { label: 'Chờ nhập kho', cls: 'badge-amber' }
    }
    if (o.status === 'COMPLETED') return { label: 'Hoàn thành', cls: 'badge-emerald' }
    return { label: o.status, cls: 'badge-secondary' }
  }

  const filteredOrders = orders.filter((o) => {
    if (filter === 'ALL') return true
    if (filter === 'PENDING_WAREHOUSE_RECEIPT') {
      return o.status === 'PENDING_WAREHOUSE_RECEIPT' || (o.status === 'COMPLETED' && o.receipt_status !== 'DA_NHAP_KHO')
    }
    if (filter === 'COMPLETED') {
      return o.status === 'COMPLETED' && o.receipt_status === 'DA_NHAP_KHO'
    }
    return o.status === filter
  })

  const completedOrdersHistory = orders.filter((o) => o.status === 'COMPLETED')
  const isAdminOrExec = currentUser?.role === 'ADMIN' || currentUser?.role === 'GIAM_DOC'

  const switchSection = (sec) => {
    setActiveSection(sec)
    setActiveTab(PROD_SECTION_DEFAULT_TAB[sec] || 'current_orders')
  }

  return (
    <div>
      {/* Thanh chuyển 5 mục chính cho Admin / Giám đốc */}
      {isAdminOrExec && (
        <div className="card" style={{ marginBottom: 16, padding: '12px 16px', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 700, marginRight: 6 }}>CHỌN PHÂN HỆ SẢN XUẤT:</span>
          {[
            { id: 'products_bom', label: '1. Sản phẩm & BOM' },
            { id: 'workshops', label: '2. Xưởng Sản Xuất' },
            { id: 'orders', label: '3. Tạo Lệnh & Các Lệnh SX' },
            { id: 'dealer_requests', label: '4. Yêu Cầu SX Đại Lý' },
            { id: 'reports', label: '5. Báo Cáo Sản Lượng' },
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
      {/* MỤC 1: SẢN PHẨM & ĐỊNH MỨC BOM                                        */}
      {/* ===================================================================== */}
      {activeSection === 'products_bom' && (
        <>
          <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className={`btn ${activeTab === 'products_list' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setActiveTab('products_list')}
              >
                <Package size={16} />
                <span>Danh Mục Sản Phẩm ({products.length})</span>
              </button>
              <button
                type="button"
                className={`btn ${activeTab === 'bom_specs' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setActiveTab('bom_specs')}
              >
                <Layers size={16} />
                <span>Định Mức BOM & Lịch Sử Phiên Bản</span>
              </button>
            </div>
            {activeTab === 'products_list' && (
              <button type="button" className="btn btn-primary" onClick={handleOpenAddProduct}>
                <Plus size={16} />
                <span>Thêm Mới Sản Phẩm</span>
              </button>
            )}
          </div>

          {activeTab === 'products_list' && (
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Danh Mục Sản Phẩm Sản Xuất</h3>
                  <p className="card-subtitle">Quản lý thông số kỹ thuật, quy cách đóng gói, giá vốn dự kiến và giá bán tiêu chuẩn</p>
                </div>
              </div>
              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Mã SP</th>
                      <th>Tên Sản Phẩm</th>
                      <th>ĐVT</th>
                      <th>Quy Cách Đóng Gói</th>
                      <th>Giá Vốn Dự Kiến</th>
                      <th>Giá Bán Tiêu Chuẩn</th>
                      <th>Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p.product_id}>
                        <td style={{ fontWeight: 700, color: '#38bdf8' }}>{p.product_code}</td>
                        <td style={{ fontWeight: 700 }}>{p.product_name}</td>
                        <td>{p.unit}</td>
                        <td>{p.case_spec || p.packaging_spec || '—'}</td>
                        <td style={{ color: '#94a3b8' }}>{Number(p.cost_price || 0).toLocaleString('vi-VN')} ₫</td>
                        <td style={{ fontWeight: 700, color: '#10b981' }}>{Number(p.selling_price || 0).toLocaleString('vi-VN')} ₫</td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.76rem' }} onClick={() => handleOpenEditProduct(p)}>
                              <Edit size={13} /> Sửa
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ padding: '4px 10px', fontSize: '0.76rem' }}
                              onClick={() => {
                                setBomProductId(p.product_id)
                                setActiveTab('bom_specs')
                              }}
                            >
                              <Layers size={13} /> Xem BOM
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ padding: '4px 10px', fontSize: '0.76rem', color: '#f43f5e' }}
                              onClick={() => handleDeleteProduct(p)}
                              title="Xóa sản phẩm"
                            >
                              <Trash2 size={13} /> Xóa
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

          {activeTab === 'bom_specs' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 20 }}>
              <div className="card">
                <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <h3 className="card-title">Thiết Lập & Cập Nhật Định Mức NVL (BOM)</h3>
                    <p className="card-subtitle">Lưu phiên bản mới tự động (ddmmyy_vX) để bảo toàn định mức lịch sử cũ</p>
                  </div>
                  <select className="form-select" style={{ width: 'auto' }} value={bomProductId} onChange={(e) => setBomProductId(Number(e.target.value))}>
                    {products.map((p) => (
                      <option key={p.product_id} value={p.product_id}>{p.product_name}</option>
                    ))}
                  </select>
                </div>

                <div className="data-table-wrapper" style={{ marginBottom: 14 }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Nguyên Vật Liệu</th>
                        <th>Định Mức / 1 SP</th>
                        <th>ĐVT</th>
                        <th>Xóa</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bomItems.map((it, idx) => (
                        <tr key={idx}>
                          <td>
                            <select
                              className="form-select"
                              value={it.material_id}
                              onChange={(e) => {
                                const m = materials.find((x) => x.material_id === Number(e.target.value))
                                const copy = [...bomItems]
                                copy[idx] = { ...copy[idx], material_id: Number(e.target.value), material_name: m?.material_name, unit: m?.unit }
                                setBomItems(copy)
                              }}
                            >
                              {materials.map((m) => (
                                <option key={m.material_id} value={m.material_id}>{m.material_name}</option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <input
                              type="number"
                              step="0.1"
                              min="0.1"
                              className="form-input"
                              value={it.quantity_required}
                              onChange={(e) => {
                                const copy = [...bomItems]
                                copy[idx] = { ...copy[idx], quantity_required: Number(e.target.value) }
                                setBomItems(copy)
                              }}
                            />
                          </td>
                          <td>{it.unit}</td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ color: '#f43f5e', padding: '4px 8px' }}
                              onClick={() => setBomItems((prev) => prev.filter((_, i) => i !== idx))}
                            >
                              <X size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="btn btn-secondary" onClick={handleAddBomLine}>
                      <Plus size={15} /> Thêm Nguyên Vật Liệu
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ color: '#f43f5e' }}
                      onClick={handleDeleteProductBom}
                      title="Xóa định mức BOM của sản phẩm đang chọn"
                    >
                      <Trash2 size={15} /> Xóa BOM
                    </button>
                  </div>
                  <button type="button" className="btn btn-primary" onClick={handleSaveBomVersion}>
                    <CheckCircle size={15} /> Lưu Định Mức & Sinh Phiên Bản Mới
                  </button>
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <div>
                    <h3 className="card-title">Lịch Sử Phiên Bản Định Mức BOM</h3>
                    <p className="card-subtitle">Lưu vết các phiên bản ddmmyy_id phục vụ đối soát chi phí sản xuất cũ</p>
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {bomHistory.length === 0 ? (
                    <div style={{ padding: 20, textAlign: 'center', color: '#94a3b8' }}>Chưa có lịch sử phiên bản BOM.</div>
                  ) : (
                    bomHistory.map((h) => (
                      <div key={h.history_id} style={{ padding: 12, borderRadius: 10, background: 'rgba(15, 23, 42, 0.5)', border: '1px solid var(--border-subtle)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <span className="badge badge-blue">Phiên bản: {h.version_code}</span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{String(h.created_at || '').slice(0, 16)}</span>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ padding: '2px 6px', color: '#f43f5e' }}
                              onClick={() => handleDeleteBomHistory(h)}
                              title="Xóa phiên bản BOM này"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                        <div style={{ fontSize: '0.8rem', color: '#cbd5e1' }}>
                          {(h.items || []).map((it, i) => (
                            <div key={i}>• {it.material_name}: <strong>{it.quantity_required}</strong> {it.unit}</div>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ===================================================================== */}
      {/* MỤC 2: XƯỞNG SẢN XUẤT (Danh sách xưởng & Lịch sử sản xuất)            */}
      {/* ===================================================================== */}
      {activeSection === 'workshops' && (
        <>
          <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className={`btn ${activeTab === 'workshops_list' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setActiveTab('workshops_list')}
              >
                <Factory size={16} />
                <span>Danh Sách Xưởng ({workshops.length})</span>
              </button>
              <button
                type="button"
                className={`btn ${activeTab === 'workshop_history' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setActiveTab('workshop_history')}
              >
                <History size={16} />
                <span>Lịch Sử Sản Xuất Theo Xưởng ({completedOrdersHistory.length})</span>
              </button>
            </div>
            {activeTab === 'workshops_list' && (
              <button type="button" className="btn btn-primary" onClick={() => handleOpenWorkshopModal()}>
                <Plus size={16} />
                <span>Thêm Phân Xưởng Mới</span>
              </button>
            )}
          </div>

          {activeTab === 'workshops_list' && (
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Danh Sách Phân Xưởng Sản Xuất</h3>
                  <p className="card-subtitle">Quản lý ID xưởng, người đại diện, liên hệ và công suất thiết kế (không bao gồm chấm công công nhân)</p>
                </div>
              </div>
              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>ID Xưởng</th>
                      <th>Tên Phân Xưởng</th>
                      <th>Người Đại Diện</th>
                      <th>Liên Hệ & Địa Điểm</th>
                      <th>Năng Suất / Ngày</th>
                      <th>Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {workshops.map((w) => (
                      <tr key={w.workshop_id}>
                        <td style={{ fontWeight: 700, color: '#38bdf8' }}>{w.workshop_code}</td>
                        <td style={{ fontWeight: 700 }}>{w.workshop_name}</td>
                        <td><User size={13} style={{ marginRight: 4 }} />{w.manager_name}</td>
                        <td style={{ fontSize: '0.8rem' }}>
                          <div><Phone size={12} style={{ marginRight: 4 }} />{w.contact_phone}</div>
                          <div style={{ color: '#94a3b8' }}><MapPin size={12} style={{ marginRight: 4 }} />{w.location}</div>
                        </td>
                        <td style={{ fontWeight: 700, color: '#10b981' }}>{Number(w.capacity_per_day || 0).toLocaleString('vi-VN')} SP</td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.76rem' }} onClick={() => handleOpenWorkshopModal(w)}>
                              <Edit size={13} /> Sửa
                            </button>
                            <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.76rem' }} onClick={() => handleOpenWorkshopHistory(w)}>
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

          {activeTab === 'workshop_history' && (
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Lịch Sử Lệnh Sản Xuất Đã Hoàn Thành Theo Xưởng</h3>
                  <p className="card-subtitle">Tổng hợp thành phẩm đạt chuẩn, tỷ lệ hao hụt và kho tiếp nhận sau mỗi mẻ sản xuất</p>
                </div>
              </div>
              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Mã Lệnh</th>
                      <th>Phân Xưởng SX</th>
                      <th>Sản Phẩm</th>
                      <th>SL Đạt Chuẩn / KH</th>
                      <th>Tỷ Lệ Đạt Chuẩn</th>
                      <th>Nhập Kho TP</th>
                      <th>Chi Tiết</th>
                    </tr>
                  </thead>
                  <tbody>
                    {completedOrdersHistory.map((o) => (
                      <tr key={o.order_id}>
                        <td style={{ fontWeight: 700, color: '#38bdf8' }}>{o.order_code}</td>
                        <td>{o.workshop_name || 'Xưởng chính'}</td>
                        <td style={{ fontWeight: 600 }}>{o.product_name}</td>
                        <td style={{ fontWeight: 700, color: '#10b981' }}>
                          {Number(o.good_quantity || o.completed_quantity || o.target_quantity).toLocaleString('vi-VN')} / {Number(o.target_quantity).toLocaleString('vi-VN')} {o.unit}
                        </td>
                        <td><span className="badge badge-emerald">{o.yield_rate ? `${o.yield_rate}%` : '100%'}</span></td>
                        <td>
                          {o.receipt_status === 'DA_NHAP_KHO' ? (
                            <span className="badge badge-emerald">Đã nhập ({o.warehouse_name || 'Kho TP'})</span>
                          ) : (
                            <span className="badge badge-amber">Chờ duyệt nhập kho</span>
                          )}
                        </td>
                        <td>
                          <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.76rem' }} onClick={() => handleViewDetails(o.order_id)}>
                            <Eye size={13} /> Xem
                          </button>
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
      {/* MỤC 3: TẠO LỆNH SẢN XUẤT & CÁC LỆNH HIỆN TẠI                          */}
      {/* ===================================================================== */}
      {activeSection === 'orders' && (
        <>
          <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className={`btn ${activeTab === 'current_orders' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setActiveTab('current_orders')}
              >
                <ClipboardList size={16} />
                <span>Các Lệnh Hiện Tại ({orders.length})</span>
              </button>
              <button
                type="button"
                className={`btn ${activeTab === 'create_order' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setActiveTab('create_order')}
              >
                <Plus size={16} />
                <span>Tạo Lệnh Sản Xuất Mới</span>
              </button>
            </div>
          </div>

          {activeTab === 'create_order' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
              <div className="card">
                <div className="card-header">
                  <div>
                    <h3 className="card-title">Đăng Ký Lệnh Sản Xuất Mới</h3>
                    <p className="card-subtitle">Sau khi tạo lệnh, hệ thống tự động gửi Phiếu Yêu Cầu Xuất NVL sang Quản Lý Kho</p>
                  </div>
                </div>
                <form onSubmit={handleCreateOrder} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div className="form-group">
                    <label className="form-label">Sản Phẩm Sản Xuất</label>
                    <select className="form-select" value={selectedProductId} onChange={(e) => setSelectedProductId(e.target.value)} required>
                      {products.map((p) => (
                        <option key={p.product_id} value={p.product_id}>
                          {p.product_name} ({p.product_code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div className="form-group">
                      <label className="form-label">Phân Xưởng Phụ Trách</label>
                      <select className="form-select" value={selectedWorkshopId} onChange={(e) => setSelectedWorkshopId(e.target.value)}>
                        {workshops.map((w) => (
                          <option key={w.workshop_id} value={w.workshop_id}>{w.workshop_name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Số Lượng Kế Hoạch</label>
                      <input type="number" className="form-input" value={targetQuantity} onChange={(e) => setTargetQuantity(e.target.value)} min="1" required />
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div className="form-group">
                      <label className="form-label">Ngày Bắt Đầu</label>
                      <input
                        type="date"
                        className="form-input"
                        min={todayStr}
                        value={startDate}
                        onChange={(e) => {
                          const nextStart = e.target.value
                          setStartDate(nextStart)
                          if (endDate && nextStart && endDate < nextStart) {
                            setEndDate(nextStart)
                          }
                        }}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Hạn Hoàn Thành (Deadline)</label>
                      <input
                        type="date"
                        className="form-input"
                        min={startDate || todayStr}
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Ghi Chú Kế Hoạch</label>
                    <input className="form-input" value={notes} onChange={(e) => setNotes(e.target.value)} />
                  </div>
                  <button type="submit" className="btn btn-primary" style={{ padding: 12, justifyContent: 'center' }}>
                    <Plus size={16} />
                    <span>Tạo Lệnh & Gửi Yêu Cầu Xuất NVL Đến Kho</span>
                  </button>
                </form>
              </div>

              <div className="card">
                <div className="card-header">
                  <div>
                    <h3 className="card-title">Dự Toán Nguyên Vật Liệu Theo Định Mức BOM</h3>
                    <p className="card-subtitle">Tổng lượng NVL dự kiến cần xuất kho cho {Number(targetQuantity || 0).toLocaleString('vi-VN')} đơn vị thành phẩm</p>
                  </div>
                </div>
                <div className="data-table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Nguyên Vật Liệu</th>
                        <th>Định Mức/SP</th>
                        <th>Tổng Cần Dùng</th>
                        <th>Tồn Kho Hiện Tại</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewBom.map((b) => {
                        const need = roundVal(b.quantity_required * Number(targetQuantity || 0))
                        const ok = Number(b.current_stock) >= need
                        return (
                          <tr key={b.material_id}>
                            <td style={{ fontWeight: 600 }}>{b.material_name}</td>
                            <td>{b.quantity_required} {b.material_unit || b.unit}</td>
                            <td style={{ fontWeight: 700, color: '#fbbf24' }}>{need.toLocaleString('vi-VN')} {b.material_unit || b.unit}</td>
                            <td style={{ fontWeight: 700, color: ok ? '#10b981' : '#f43f5e' }}>
                              {Number(b.current_stock).toLocaleString('vi-VN')} {b.material_unit || b.unit}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'current_orders' && (
            <div className="card">
              <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <h3 className="card-title">Theo Dõi Các Lệnh Sản Xuất Hiện Tại</h3>
                  <p className="card-subtitle">Luồng trạng thái 1 chiều: Chờ duyệt NVL → Đã duyệt NVL → Đang sản xuất → Nghiệm thu → Chờ nhập kho → Hoàn thành</p>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {[
                    { id: 'ALL', label: 'Tất cả' },
                    { id: 'PENDING', label: 'Chờ duyệt NVL' },
                    { id: 'MATERIALS_APPROVED', label: 'Đã duyệt NVL' },
                    { id: 'IN_PROGRESS', label: 'Đang sản xuất' },
                    { id: 'PENDING_WAREHOUSE_RECEIPT', label: 'Chờ nhập kho' },
                    { id: 'COMPLETED', label: 'Hoàn thành' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`btn ${filter === f.id ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ padding: '5px 10px', fontSize: '0.76rem' }}
                      onClick={() => setFilter(f.id)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <SortableHeader label="Mã Lệnh" field="order_code" sortConfig={poSort} onSort={handlePoSort} />
                      <th>Sản Phẩm & BOM</th>
                      <th>Phân Xưởng & Thời Hạn</th>
                      <th>Số Lượng KH / Đạt Chuẩn</th>
                      <th>Trạng Thái SX</th>
                      <th>Cấp NVL (2 Bước)</th>
                      <th>Hành Động</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan="7" style={{ textAlign: 'center', padding: 24 }}>Đang tải dữ liệu lệnh sản xuất...</td></tr>
                    ) : (
                      sortArrayByField(filteredOrders, poSort.field, poSort.order).map((o) => {
                        const st = getStatusBadge(o)
                        return (
                          <tr key={o.order_id}>
                            <td style={{ fontWeight: 700, color: '#38bdf8' }}>{o.order_code}</td>
                            <td>
                              <div style={{ fontWeight: 600 }}>{o.product_name}</div>
                              <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>{o.bom_version || 'BOM chuẩn'}</div>
                            </td>
                            <td style={{ fontSize: '0.8rem' }}>
                              <div>{o.workshop_name || 'Xưởng chính'}</div>
                              <div style={{ color: '#d97706', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <span>Hạn: {String(o.end_time || '—').slice(0, 10)}</span>
                                {['PENDING', 'MATERIALS_APPROVED', 'IN_PROGRESS'].includes(o.status) &&
                                  o.end_time &&
                                  String(o.end_time).slice(0, 10) < todayStr && (
                                    <span className="badge badge-rose" style={{ fontSize: '0.68rem', padding: '1px 6px' }}>
                                      Quá hạn
                                    </span>
                                  )}
                              </div>
                            </td>
                            <td>
                              <div style={{ fontWeight: 700 }}>{Number(o.target_quantity).toLocaleString('vi-VN')} {o.unit}</div>
                              {(o.status === 'COMPLETED' || o.status === 'PENDING_WAREHOUSE_RECEIPT') && (
                                <div style={{ fontSize: '0.75rem', color: '#10b981' }}>
                                  Đạt chuẩn: {Number(o.good_quantity || o.completed_quantity || o.target_quantity).toLocaleString('vi-VN')} ({o.yield_rate || 100}%)
                                </div>
                              )}
                            </td>
                            <td>
                              <span className={`badge ${st.cls}`}>{st.label}</span>
                              {o.status === 'CANCELLED' && (o.reject_reason || o.notes) && (
                                <div style={{ fontSize: '0.73rem', color: '#e11d48', marginTop: 4, maxWidth: 210, lineHeight: 1.35 }}>
                                  Lý do: {o.reject_reason || o.notes}
                                </div>
                              )}
                            </td>
                            <td>
                              {o.requisition_status === 'APPROVED' ? (
                                <span className="badge badge-emerald">Đã cấp NVL</span>
                              ) : o.requisition_status === 'REJECTED' ? (
                                <div>
                                  <span className="badge badge-rose">Từ chối cấp NVL</span>
                                  {o.reject_reason && (
                                    <div style={{ fontSize: '0.72rem', color: '#e11d48', marginTop: 3, maxWidth: 190, lineHeight: 1.3 }}>
                                      Lý do: {o.reject_reason}
                                    </div>
                                  )}
                                </div>
                              ) : o.requisition_status === 'CHO_BO_SUNG_NVL' ? (
                                <span className="badge badge-amber">Hẹn bổ sung ({o.promised_restock_date || 'Chờ'})</span>
                              ) : (
                                <span className="badge badge-blue">Chờ kho duyệt NVL</span>
                              )}
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                <button type="button" className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: '0.75rem' }} onClick={() => handleViewDetails(o.order_id)}>
                                  <Eye size={13} />
                                </button>
                                {o.status === 'PENDING' && (
                                  <button type="button" className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: '0.75rem', color: '#fb7185' }} onClick={() => handleCancelOrder(o.order_id, o.order_code)}>
                                    <XCircle size={13} /> Hủy
                                  </button>
                                )}
                                {o.status === 'MATERIALS_APPROVED' && (
                                  <>
                                    <button type="button" className="btn btn-primary" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={() => handleStartOrder(o.order_id)}>
                                      <Play size={13} /> Bắt đầu sản xuất
                                    </button>
                                    <button type="button" className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: '0.75rem', color: '#fb7185' }} onClick={() => handleCancelOrder(o.order_id, o.order_code)}>
                                      <XCircle size={13} /> Hủy
                                    </button>
                                  </>
                                )}
                                {o.status === 'IN_PROGRESS' && (
                                  <>
                                    <button type="button" className="btn btn-primary" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={() => handleOpenInspectModal(o)}>
                                      <CheckCircle size={13} /> Hoàn Thành & Nghiệm Thu
                                    </button>
                                    <button type="button" className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: '0.75rem', color: '#fb7185' }} onClick={() => handleCancelOrder(o.order_id, o.order_code)}>
                                      <XCircle size={13} /> Hủy
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* ===================================================================== */}
      {/* MỤC 4: YÊU CẦU LỆNH SẢN XUẤT BỔ SUNG TỪ ĐẠI LÝ                       */}
      {/* ===================================================================== */}
      {activeSection === 'dealer_requests' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Yêu Cầu Lệnh Sản Xuất Bổ Sung Từ Đại Lý</h3>
              <p className="card-subtitle">
                Các yêu cầu nhập hàng của đại lý (qua Bộ phận Phân phối) khi tồn kho thành phẩm không đủ — Duyệt để lập Lệnh SX & Hẹn ngày giao
              </p>
            </div>
          </div>
          <div className="data-table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Mã Yêu Cầu</th>
                  <th>Đại Lý Yêu Cầu</th>
                  <th>Sản Phẩm & SL Đặt</th>
                  <th>Tồn Kho TP Hiện Tại</th>
                  <th>Trạng Thái & Lịch Hẹn</th>
                  <th>Xét Duyệt Sản Xuất</th>
                </tr>
              </thead>
              <tbody>
                {dealerShortageRequests.length === 0 ? (
                  <tr><td colSpan="6" style={{ textAlign: 'center', padding: 24, color: '#94a3b8' }}>Chưa có yêu cầu SX bổ sung từ đại lý.</td></tr>
                ) : (
                  dealerShortageRequests.map((r) => {
                    const shortage = Math.max(0, Number(r.quantity_requested) - Number(r.available_stock || 0))
                    const isHandled = ['DANG_SAN_XUAT_BO_SUNG', 'TU_CHOI_SAN_XUAT', 'HOAN_THANH', 'DANG_GIAO_HANG'].includes(r.status)
                    return (
                      <tr key={r.request_id}>
                        <td style={{ fontWeight: 700, color: '#38bdf8' }}>{r.request_code}</td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{r.customer_name}</div>
                          <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{r.customer_code} • {r.region}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{r.product_name}</div>
                          <div style={{ fontWeight: 700, color: '#fbbf24' }}>Đặt: {Number(r.quantity_requested).toLocaleString('vi-VN')}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 700, color: shortage > 0 ? '#f43f5e' : '#10b981' }}>
                            Tồn: {Number(r.available_stock || 0).toLocaleString('vi-VN')}
                          </div>
                          {shortage > 0 && <div style={{ fontSize: '0.74rem', color: '#fb7185' }}>Thiếu: {shortage.toLocaleString('vi-VN')}</div>}
                        </td>
                        <td>
                          <span className={`badge ${r.status === 'DANG_SAN_XUAT_BO_SUNG' ? 'badge-emerald' : r.status === 'TU_CHOI_SAN_XUAT' ? 'badge-rose' : 'badge-amber'}`}>
                            {r.status}
                          </span>
                          {r.expected_delivery_date && (
                            <div style={{ fontSize: '0.75rem', color: '#38bdf8', marginTop: 3 }}>Hẹn giao: {String(r.expected_delivery_date).slice(0, 10)}</div>
                          )}
                        </td>
                        <td>
                          {!isHandled ? (
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                type="button"
                                className="btn btn-primary"
                                style={{ padding: '5px 10px', fontSize: '0.76rem' }}
                                onClick={() => {
                                  setApprovingDealerReq(r)
                                  setDealerApproveForm((f) => ({ ...f, notes: `Sản xuất bổ sung cho ${r.customer_name}` }))
                                }}
                              >
                                <CheckCircle size={13} /> Duyệt SX & Hẹn Giao
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ padding: '5px 10px', fontSize: '0.76rem', color: '#fb7185' }}
                                onClick={() => handleDecideDealerReq(r.request_id, 'REJECT', { notes: 'Xưởng quá tải công suất kỳ này' })}
                              >
                                <XCircle size={13} /> Từ Chối
                              </button>
                            </div>
                          ) : (
                            <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Đã xử lý</span>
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
      )}

      {/* ===================================================================== */}
      {/* MỤC 5: BÁO CÁO SẢN XUẤT                                               */}
      {/* ===================================================================== */}
      {activeSection === 'reports' && (
        <div className="card">
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h3 className="card-title">Báo Cáo Tổng Kết Sản Lượng & Tỷ Lệ Hao Hụt Sản Xuất</h3>
              <p className="card-subtitle">Thống kê hiệu suất phân xưởng, số lượng đạt chuẩn và tỷ lệ hao hụt theo tháng & sản phẩm</p>
            </div>
            <button type="button" className="btn btn-primary" onClick={() => window.print()}>
              <Printer size={15} />
              <span>Xuất Báo Cáo Sản Xuất (PDF / Bản In)</span>
            </button>
          </div>

          <div className="data-table-wrapper" style={{ marginBottom: 20 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Mốc Thời Gian</th>
                  <th>Tổng Số Lệnh SX</th>
                  <th>Tổng Sản Lượng Hoàn Thành</th>
                  <th>Tỷ Lệ Hao Hụt TB</th>
                  <th>Trạng Thái Kỳ</th>
                </tr>
              </thead>
              <tbody>
                {(monthlySummary.monthly_breakdown || []).map((m, i) => (
                  <tr key={i}>
                    <td style={{ fontWeight: 700, color: '#38bdf8' }}>{m.month}</td>
                    <td style={{ fontWeight: 700 }}>{m.total_orders} lệnh</td>
                    <td style={{ fontWeight: 700, color: '#10b981' }}>{Number(m.total_output || 0).toLocaleString('vi-VN')} SP</td>
                    <td style={{ color: '#fbbf24', fontWeight: 700 }}>{m.avg_defect_pct}%</td>
                    <td><span className="badge badge-emerald">{m.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h4 style={{ margin: '0 0 10px', fontSize: '0.92rem' }}>Chi Tiết Theo Sản Phẩm</h4>
          <div className="data-table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Mã SP</th>
                  <th>Tên Sản Phẩm</th>
                  <th>Tổng Lệnh</th>
                  <th>Sản Lượng Hoàn Thành</th>
                  <th>Tỷ Lệ Hao Hụt TB</th>
                </tr>
              </thead>
              <tbody>
                {(monthlySummary.data || []).map((row) => (
                  <tr key={row.product_id}>
                    <td style={{ fontWeight: 700 }}>{row.product_code}</td>
                    <td style={{ fontWeight: 600 }}>{row.product_name}</td>
                    <td>{row.total_orders}</td>
                    <td style={{ fontWeight: 700, color: '#10b981' }}>{Number(row.total_completed_qty || 0).toLocaleString('vi-VN')} {row.unit}</td>
                    <td style={{ color: '#fbbf24' }}>{Number(row.avg_defect_rate || 0).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODALS CHO QUẢN ĐỐC SẢN XUẤT                                          */}
      {/* ===================================================================== */}

      {/* 1. Modal Form Nghiệm Thu Hoàn Thành & Tạo Lệnh Nhập Kho TP */}
      {inspectOrder && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 520 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Nghiệm Thu Thành Phẩm & Tạo Lệnh Nhập Kho</h3>
              <button type="button" className="btn btn-secondary" onClick={() => setInspectOrder(null)}>
                <X size={16} />
              </button>
            </div>
            <p style={{ fontSize: '0.84rem', color: '#94a3b8', marginBottom: 12 }}>
              Lệnh SX: <strong>{inspectOrder.order_code}</strong> • {inspectOrder.product_name} (Kế hoạch: {inspectOrder.target_quantity} {inspectOrder.unit})
            </p>
            <form onSubmit={handleConfirmInspectAndCreateReceipt} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">SL Thành Phẩm Đạt Chuẩn</label>
                  <input
                    type="number"
                    className="form-input"
                    min="0"
                    value={inspectForm.good_quantity}
                    onChange={(e) => setInspectForm({ ...inspectForm, good_quantity: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">SL Hàng Lỗi / Hao Hụt</label>
                  <input
                    type="number"
                    className="form-input"
                    min="0"
                    value={inspectForm.defect_quantity}
                    onChange={(e) => setInspectForm({ ...inspectForm, defect_quantity: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div style={{ padding: '10px 12px', borderRadius: 8, background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.3)', fontSize: '0.85rem' }}>
                Tỷ lệ thành phẩm đạt chuẩn:{' '}
                <strong style={{ color: '#10b981' }}>
                  {(() => {
                    const g = Number(inspectForm.good_quantity || 0)
                    const d = Number(inspectForm.defect_quantity || 0)
                    return g + d > 0 ? `${((g / (g + d)) * 100).toFixed(1)}%` : '0%'
                  })()}
                </strong>
              </div>
              <div className="form-group">
                <label className="form-label">Ghi Chú Nghiệm Thu</label>
                <input className="form-input" value={inspectForm.notes} onChange={(e) => setInspectForm({ ...inspectForm, notes: e.target.value })} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setInspectOrder(null)}>Hủy</button>
                <button type="submit" className="btn btn-primary">Hoàn Thành & Tạo Lệnh Nhập Kho TP</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Modal Chi tiết Lệnh SX */}
      {showDetailModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 660 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Chi Tiết Lệnh Sản Xuất {detailOrder?.order_code || ''}</h3>
              <button type="button" className="btn btn-secondary" onClick={() => setShowDetailModal(false)}>
                <X size={16} />
              </button>
            </div>
            {loadingDetail || !detailOrder ? (
              <div style={{ padding: 24, textAlign: 'center', color: '#94a3b8' }}>Đang tải chi tiết...</div>
            ) : (
              <div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14, fontSize: '0.85rem' }}>
                  <div>Sản phẩm: <strong>{detailOrder.product_name}</strong></div>
                  <div>Phiên bản BOM: <strong>{detailOrder.bom_version || 'BOM chuẩn'}</strong></div>
                  <div>Xưởng phụ trách: <strong>{detailOrder.workshop_name || 'Xưởng chính'}</strong></div>
                  <div>SL Kế hoạch: <strong>{detailOrder.target_quantity} {detailOrder.unit}</strong></div>
                  <div>Ngày bắt đầu: <strong>{String(detailOrder.start_time || '').slice(0, 10) || '—'}</strong></div>
                  <div>Deadline: <strong>{String(detailOrder.end_time || '').slice(0, 10) || '—'}</strong></div>
                </div>
                {(detailOrder.status === 'CANCELLED' || detailOrder.requisition_status === 'REJECTED') && (
                  <div
                    style={{
                      padding: '10px 14px',
                      marginBottom: 14,
                      borderRadius: 8,
                      background: 'rgba(244, 63, 94, 0.12)',
                      border: '1px solid rgba(244, 63, 94, 0.35)',
                      color: '#e11d48',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                    }}
                  >
                    Lý do hủy / từ chối: {detailOrder.reject_reason || detailOrder.notes || 'Không có ghi chú lý do'}
                  </div>
                )}
                <div className="table-responsive">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Nguyên Vật Liệu</th>
                        <th>Định Mức/SP</th>
                        <th>Tổng Cần Dùng</th>
                        <th>Chi Phí Dự Kiến</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(detailOrder.bom_items || []).map((it) => (
                        <tr key={it.material_id}>
                          <td>{it.material_name}</td>
                          <td>{it.quantity_required} {it.material_unit}</td>
                          <td style={{ fontWeight: 700, color: '#d97706' }}>{Number(it.total_required_quantity).toLocaleString('vi-VN')} {it.material_unit}</td>
                          <td>{Number(it.line_estimated_cost || 0).toLocaleString('vi-VN')} ₫</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. Modal Thêm / Sửa Sản phẩm */}
      {productModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 520 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>{editingProduct ? 'Chỉnh Sửa Sản Phẩm' : 'Thêm Mới Sản Phẩm'}</h3>
              <button type="button" className="btn btn-secondary" onClick={() => setProductModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveProduct} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Mã SP</label>
                  <input className="form-input" value={productForm.product_code} onChange={(e) => setProductForm({ ...productForm, product_code: e.target.value })} disabled={!!editingProduct} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Tên Sản Phẩm</label>
                  <input className="form-input" value={productForm.product_name} onChange={(e) => setProductForm({ ...productForm, product_name: e.target.value })} required />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Đơn Vị Tính</label>
                  <input className="form-input" value={productForm.unit} onChange={(e) => setProductForm({ ...productForm, unit: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Quy Cách Đóng Gói</label>
                  <input className="form-input" value={productForm.packaging_spec} onChange={(e) => setProductForm({ ...productForm, packaging_spec: e.target.value })} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Giá Vốn Dự Kiến (₫)</label>
                  <input type="number" className="form-input" value={productForm.cost_price} onChange={(e) => setProductForm({ ...productForm, cost_price: Number(e.target.value) })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Giá Bán Tiêu Chuẩn (₫)</label>
                  <input type="number" className="form-input" value={productForm.selling_price} onChange={(e) => setProductForm({ ...productForm, selling_price: Number(e.target.value) })} required />
                </div>
              </div>
              {!editingProduct && (
                <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <label className="form-label" style={{ margin: 0 }}>Định Mức Nguyên Vật Liệu (BOM / 1 SP)</label>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: '4px 10px', fontSize: '0.76rem' }}
                      onClick={() => {
                        const firstMat = materials[0]
                        if (!firstMat) return
                        setProductForm((prev) => ({
                          ...prev,
                          bom_items: [
                            ...(prev.bom_items || []),
                            { material_id: firstMat.material_id, material_name: firstMat.material_name, unit: firstMat.unit, quantity_required: 1 },
                          ],
                        }))
                      }}
                    >
                      <Plus size={13} /> Thêm NVL
                    </button>
                  </div>
                  {(productForm.bom_items || []).length === 0 ? (
                    <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Chưa chọn NVL (sẽ dùng định mức mặc định nếu để trống).</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 170, overflowY: 'auto' }}>
                      {(productForm.bom_items || []).map((it, idx) => (
                        <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1.8fr 0.9fr auto auto', gap: 8, alignItems: 'center' }}>
                          <select
                            className="form-select"
                            value={it.material_id}
                            onChange={(e) => {
                              const m = materials.find((x) => x.material_id === Number(e.target.value))
                              const copy = [...(productForm.bom_items || [])]
                              copy[idx] = { ...copy[idx], material_id: Number(e.target.value), material_name: m?.material_name, unit: m?.unit }
                              setProductForm({ ...productForm, bom_items: copy })
                            }}
                          >
                            {materials.map((m) => (
                              <option key={m.material_id} value={m.material_id}>{m.material_name}</option>
                            ))}
                          </select>
                          <input
                            type="number"
                            step="0.1"
                            min="0.1"
                            className="form-input"
                            value={it.quantity_required}
                            onChange={(e) => {
                              const copy = [...(productForm.bom_items || [])]
                              copy[idx] = { ...copy[idx], quantity_required: Number(e.target.value) }
                              setProductForm({ ...productForm, bom_items: copy })
                            }}
                          />
                          <span style={{ fontSize: '0.8rem', color: '#94a3b8', minWidth: 34 }}>{it.unit}</span>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ color: '#f43f5e', padding: '4px 8px' }}
                            onClick={() => setProductForm((prev) => ({ ...prev, bom_items: (prev.bom_items || []).filter((_, i) => i !== idx) }))}
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setProductModalOpen(false)}>Hủy</button>
                <button type="submit" className="btn btn-primary">Lưu Sản Phẩm</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Modal Thêm / Sửa Phân Xưởng */}
      {showWorkshopModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 520 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>{editingWorkshop ? 'Chỉnh Sửa Phân Xưởng' : 'Thêm Mới Phân Xưởng'}</h3>
              <button type="button" className="btn btn-secondary" onClick={() => setShowWorkshopModal(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveWorkshop} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Mã Xưởng</label>
                  <input className="form-input" value={wsCode} onChange={(e) => setWsCode(e.target.value)} disabled={!!editingWorkshop} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Tên Phân Xưởng</label>
                  <input className="form-input" value={wsName} onChange={(e) => setWsName(e.target.value)} required />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Người Đại Diện</label>
                  <input className="form-input" value={wsManager} onChange={(e) => setWsManager(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">SĐT Liên Hệ</label>
                  <input className="form-input" value={wsPhone} onChange={(e) => setWsPhone(e.target.value)} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Địa Điểm</label>
                  <input className="form-input" value={wsLocation} onChange={(e) => setWsLocation(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Năng Suất / Ngày</label>
                  <input type="number" className="form-input" value={wsCapacity} onChange={(e) => setWsCapacity(e.target.value)} />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowWorkshopModal(false)}>Hủy</button>
                <button type="submit" className="btn btn-primary">Lưu Thông Tin Xưởng</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. Modal Lịch sử riêng 1 xưởng */}
      {showHistoryModal && historyWorkshop && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 660 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Lịch Sử Sản Xuất: {historyWorkshop.workshop_name}</h3>
              <button type="button" className="btn btn-secondary" onClick={() => setShowHistoryModal(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="data-table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Mã Lệnh</th>
                    <th>Sản Phẩm</th>
                    <th>SL Kế Hoạch / Đạt Chuẩn</th>
                    <th>Trạng Thái</th>
                  </tr>
                </thead>
                <tbody>
                  {historyOrders.length === 0 ? (
                    <tr><td colSpan="4" style={{ textAlign: 'center', padding: 16 }}>Chưa có lệnh sản xuất cho xưởng này.</td></tr>
                  ) : (
                    historyOrders.map((ho) => (
                      <tr key={ho.order_id}>
                        <td style={{ fontWeight: 700 }}>{ho.order_code}</td>
                        <td>{ho.product_name}</td>
                        <td>{ho.target_quantity} / {ho.good_quantity || ho.completed_quantity || 0}</td>
                        <td>{ho.status}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 6. Modal Duyệt Yêu Cầu SX Bổ Sung Từ Đại Lý */}
      {approvingDealerReq && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 500 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Duyệt Sản Xuất Bổ Sung: {approvingDealerReq.request_code}</h3>
              <button type="button" className="btn btn-secondary" onClick={() => setApprovingDealerReq(null)}>
                <X size={16} />
              </button>
            </div>
            <p style={{ fontSize: '0.84rem', color: '#94a3b8', marginBottom: 12 }}>
              Đại lý: <strong>{approvingDealerReq.customer_name}</strong> — Cần sản xuất <strong>{approvingDealerReq.quantity_requested}</strong> {approvingDealerReq.product_name}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="form-group">
                <label className="form-label">Phân Xưởng Sản Xuất Thực Hiện</label>
                <select className="form-select" value={dealerApproveForm.workshop_id} onChange={(e) => setDealerApproveForm({ ...dealerApproveForm, workshop_id: Number(e.target.value) })}>
                  {workshops.map((w) => (
                    <option key={w.workshop_id} value={w.workshop_id}>{w.workshop_name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Ngày Hẹn Giao Hàng Cho Đại Lý</label>
                <input
                  type="date"
                  className="form-input"
                  value={dealerApproveForm.promised_delivery_date}
                  onChange={(e) => setDealerApproveForm({ ...dealerApproveForm, promised_delivery_date: e.target.value })}
                  required
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setApprovingDealerReq(null)}>Hủy</button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handleDecideDealerReq(approvingDealerReq.request_id, 'APPROVE', dealerApproveForm)}
                >
                  Xác Nhận Lập Lệnh SX & Hẹn Đại Lý
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL HỦY LỆNH SẢN XUẤT (BẮT BUỘC CHỌN/NHẬP LÝ DO HỦY) */}
      {cancelOrderModal && (
        <div className="modal-overlay" onClick={() => setCancelOrderModal(null)}>
          <div className="modal-content" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 700, color: '#f43f5e' }}>
                Hủy Lệnh Sản Xuất {cancelOrderModal.order_code}
              </h3>
              <button type="button" className="btn btn-secondary btn-action" onClick={() => setCancelOrderModal(null)}>
                Đóng
              </button>
            </div>
            <form onSubmit={handleConfirmCancelOrder} className="modal-body">
              <div className="form-group">
                <label className="form-label">Chọn nhanh lý do hủy phổ biến</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {[
                    'Thiếu nguyên vật liệu đầu vào',
                    'Thay đổi kế hoạch sản xuất / đơn hàng',
                    'Bảo trì / Sự cố dây chuyền xưởng',
                    'Sai định mức BOM / Thông số lệnh',
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className="quick-chip"
                      style={
                        cancelReason === preset
                          ? { borderColor: '#f43f5e', color: '#f43f5e', background: 'rgba(244, 63, 94, 0.12)' }
                          : {}
                      }
                      onClick={() => setCancelReason(preset)}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Lý Do Hủy Lệnh (Bắt buộc) *</label>
                <textarea
                  className="form-textarea"
                  rows={3}
                  placeholder="Nhập chi tiết lý do hủy lệnh sản xuất..."
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  required
                />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={returnMaterialsOnCancel}
                  onChange={(e) => setReturnMaterialsOnCancel(e.target.checked)}
                />
                <span>Tự động hoàn trả NVL đã xuất về kho (nếu có)</span>
              </label>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setCancelOrderModal(null)}>
                  Quay lại
                </button>
                <button type="submit" className="btn btn-primary" style={{ background: '#e11d48' }}>
                  Xác Nhận Hủy Lệnh
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function roundVal(n) {
  return Math.round((n || 0) * 100) / 100
}
