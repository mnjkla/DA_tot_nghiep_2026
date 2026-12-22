import React, { useEffect, useState } from 'react'
import {
  Package,
  Tag,
  Users,
  ShoppingCart,
  CreditCard,
  RotateCcw,
  FileBarChart,
  Plus,
  Edit,
  Eye,
  CheckCircle2,
  Clock,
  Truck,
  AlertTriangle,
  Percent,
  History,
  Printer,
  Download,
  X,
} from 'lucide-react'
import { api } from '../services/api'
import SortableHeader, { useTableSort, sortArrayByField } from '../components/SortableHeader'

const DIST_SECTION_DEFAULT_TAB = {
  products_pricing: 'catalog',
  dealers: 'dealers_list',
  requests_orders: 'requests',
  debt_returns: 'debt',
  reports: 'dist_report',
}

export default function DistributionPortal({ addToast, currentUser, activeSectionProp }) {
  const urlSec = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('section') : null
  const initSec = activeSectionProp || urlSec || 'products_pricing'

  const [activeSection, setActiveSection] = useState(initSec)
  const [activeTab, setActiveTab] = useState(DIST_SECTION_DEFAULT_TAB[initSec] || 'catalog')

  useEffect(() => {
    const sec = activeSectionProp || (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('section') : null)
    if (sec && DIST_SECTION_DEFAULT_TAB[sec]) {
      setActiveSection(sec)
      setActiveTab(DIST_SECTION_DEFAULT_TAB[sec])
    }
  }, [activeSectionProp])

  const [products, setProducts] = useState([])
  const [customers, setCustomers] = useState([])
  const [salesOrders, setSalesOrders] = useState([])
  const [dealerRequests, setDealerRequests] = useState([])
  const [returns, setReturns] = useState([])
  const [payments, setPayments] = useState([])
  const [reportData, setReportData] = useState({ summary: {}, by_dealer: [], monthly_breakdown: [] })
  const [reportMonth, setReportMonth] = useState('')
  const [loading, setLoading] = useState(true)

  // State Section 1: Sản phẩm & Chiết khấu
  const [detailProduct, setDetailProduct] = useState(null)
  const [discountEdits, setDiscountEdits] = useState({})
  const [previewDealerId, setPreviewDealerId] = useState('')

  // State Section 2: Đại lý & Lịch sử mua hàng
  const [dealerFormOpen, setDealerFormOpen] = useState(false)
  const [editingDealer, setEditingDealer] = useState(null)
  const [dealerForm, setDealerForm] = useState({
    customer_code: '',
    customer_name: '',
    customer_type: 'AGENT',
    phone: '',
    email: '',
    address: '',
    credit_limit: 100000000,
    discount_rate: 18,
    auto_provision: true,
  })
  const [dealerHistoryModal, setDealerHistoryModal] = useState(null)

  // State Section 3: Yêu cầu & Đơn hàng
  const [scheduleModalReq, setScheduleModalReq] = useState(null)
  const [scheduleDate, setScheduleDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + 5)
    return d.toISOString().slice(0, 10)
  })
  const [scheduleNotes, setScheduleNotes] = useState('Hẹn giao sau khi xưởng sản xuất bổ sung')
  const [newOrderModal, setNewOrderModal] = useState(false)
  const [newOrderCustId, setNewOrderCustId] = useState('')
  const [newOrderProdId, setNewOrderProdId] = useState('')
  const [newOrderQty, setNewOrderQty] = useState(20)
  const [newOrderNotes, setNewOrderNotes] = useState('Đơn bán hàng phân phối B2B')

  // State Section 4: Công nợ & Đổi trả
  const [settleModalCust, setSettleModalCust] = useState(null)
  const [settleAmount, setSettleAmount] = useState(0)
  const [settleMethod, setSettleMethod] = useState('BANK_TRANSFER')
  const [settleNotes, setSettleNotes] = useState('Thanh toán công nợ đại lý')
  const [previewReturnImage, setPreviewReturnImage] = useState(null)
  const [rejectReturnModal, setRejectReturnModal] = useState(null)
  const [rejectReturnReason, setRejectReturnReason] = useState('')

  const { sortConfig: ordSort, handleSort: handleOrdSort } = useTableSort('sales_order_id', 'desc')

  const fetchAll = () => {
    setLoading(true)
    Promise.all([
      api.getProducts().catch(() => ({ data: [] })),
      api.getCustomers().catch(() => ({ data: [] })),
      api.getSalesOrders().catch(() => ({ data: [] })),
      api.getDealerRequests().catch(() => ({ data: [] })),
      api.getOrderReturns().catch(() => ({ data: [] })),
      api.getDistributionPayments ? api.getDistributionPayments().catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      api.getDistributionReports ? api.getDistributionReports(reportMonth).catch(() => ({ summary: {}, by_dealer: [], monthly_breakdown: [] })) : Promise.resolve({ summary: {}, by_dealer: [], monthly_breakdown: [] }),
    ])
      .then(([pRes, cRes, soRes, drRes, retRes, payRes, repRes]) => {
        const prods = pRes.data || []
        const custs = cRes.data || []
        setProducts(prods)
        setCustomers(custs)
        setSalesOrders(soRes.data || [])
        setDealerRequests(drRes.data || [])
        setReturns(retRes.data || [])
        setPayments(payRes.data || [])
        setReportData(repRes || { summary: {}, by_dealer: [], monthly_breakdown: [] })

        const discMap = {}
        custs.forEach((c) => {
          discMap[c.customer_id] = Number(c.discount_rate ?? (c.customer_type === 'AGENT_VIP' ? 22 : 18))
        })
        setDiscountEdits(discMap)
        if (custs.length > 0 && !previewDealerId) setPreviewDealerId(custs[0].customer_id)
        if (custs.length > 0 && !newOrderCustId) setNewOrderCustId(custs[0].customer_id)
        const activeProds = prods.filter((p) => p.is_selling !== false && p.is_selling !== 0)
        if (activeProds.length > 0 && !newOrderProdId) setNewOrderProdId(activeProds[0].product_id)
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    fetchAll()
  }, [])

  const isAdminOrExec = currentUser?.role === 'ADMIN' || currentUser?.role === 'GIAM_DOC'
  const sellingProducts = products.filter((p) => p.is_selling !== false && p.is_selling !== 0)
  const dealersOnly = customers.filter((c) => ['AGENT', 'AGENT_VIP', 'DISTRIBUTOR', 'ENTERPRISE'].includes(c.customer_type || 'AGENT'))

  const formatVND = (val) => `${Number(val || 0).toLocaleString('vi-VN')} ₫`

  const handleToggleProductSelling = async (p) => {
    const nextVal = !(p.is_selling !== false && p.is_selling !== 0)
    try {
      const res = await api.updateProductSellingStatus(p.product_id, nextVal)
      addToast && addToast(res.message || 'Đã cập nhật trạng thái bán', 'success')
      fetchAll()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  const handleSaveDiscount = async (customerId) => {
    const rate = Number(discountEdits[customerId] ?? 18)
    try {
      const res = await api.updateCustomerDiscount(customerId, rate)
      addToast && addToast(res.message || 'Đã lưu chiết khấu', 'success')
      fetchAll()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  const handleOpenDealerModal = (c = null) => {
    if (c) {
      setEditingDealer(c)
      setDealerForm({
        customer_code: c.customer_code || '',
        customer_name: c.customer_name || '',
        customer_type: c.customer_type || 'AGENT',
        phone: c.phone || '',
        email: c.email || '',
        address: c.address || '',
        credit_limit: Number(c.credit_limit || 100000000),
        discount_rate: Number(c.discount_rate ?? 18),
        auto_provision: false,
      })
    } else {
      setEditingDealer(null)
      setDealerForm({
        customer_code: '',
        customer_name: '',
        customer_type: 'AGENT',
        phone: '',
        email: '',
        address: '',
        credit_limit: 100000000,
        discount_rate: 18,
        auto_provision: true,
      })
    }
    setDealerFormOpen(true)
  }

  const handleSaveDealer = async (e) => {
    e.preventDefault()
    try {
      const res = editingDealer
        ? await api.updateCustomer(editingDealer.customer_id, dealerForm)
        : await api.createCustomer(dealerForm)
      addToast && addToast(res.message || 'Đã lưu thông tin đại lý', 'success')
      setDealerFormOpen(false)
      fetchAll()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  const handleViewDealerHistory = async (c) => {
    try {
      const res = await api.getCustomerPurchaseHistory(c.customer_id)
      setDealerHistoryModal(res)
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  const handleForwardToWarehouse = async (reqId) => {
    try {
      const res = await api.forwardDealerRequestToWarehouse(reqId)
      addToast && addToast(res.message || 'Đã gửi lệnh xuất kho', 'success')
      fetchAll()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  const handleSubmitScheduleSx = async (e) => {
    e.preventDefault()
    if (!scheduleModalReq) return
    try {
      const res = await api.requestDealerProductionHandoff(scheduleModalReq.request_id, {
        expected_delivery_date: scheduleDate,
        promised_delivery_date: scheduleDate,
        notes: scheduleNotes,
      })
      addToast && addToast(res.message || 'Đã hẹn lịch giao & gửi yêu cầu sản xuất', 'success')
      setScheduleModalReq(null)
      fetchAll()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  const handleCreateOrder = async (e) => {
    e.preventDefault()
    const prod = sellingProducts.find((p) => p.product_id === Number(newOrderProdId))
    const cust = customers.find((c) => c.customer_id === Number(newOrderCustId))
    if (!prod || !cust) return
    const disc = Number(cust.discount_rate ?? (cust.customer_type === 'AGENT_VIP' ? 22 : 18))
    const discountedPrice = Math.round(Number(prod.selling_price || 0) * (1 - disc / 100))
    try {
      const res = await api.createSalesOrder({
        customer_id: Number(newOrderCustId),
        items: [{ product_id: Number(newOrderProdId), quantity: Number(newOrderQty), unit_price: discountedPrice }],
        notes: `${newOrderNotes} (CK ${disc}%)`,
      })
      addToast && addToast(res.message || 'Đã tạo đơn hàng mới', 'success')
      setNewOrderModal(false)
      fetchAll()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  const handleUpdateOrderStatus = async (orderId, nextStatus) => {
    try {
      const res = await api.updateSalesOrderStatus(orderId, { status: nextStatus })
      addToast && addToast(res.message || 'Đã cập nhật trạng thái đơn', 'success')
      fetchAll()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  const handleSettleDebtSubmit = async (e) => {
    e.preventDefault()
    if (!settleModalCust) return
    try {
      const res = await api.settleCustomerDebt(settleModalCust.customer_id, {
        amount: Number(settleAmount),
        payment_method: settleMethod,
        notes: settleNotes,
      })
      addToast && addToast(res.message || 'Đã ghi nhận thanh toán', 'success')
      setSettleModalCust(null)
      fetchAll()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  const handleConfirmReturn = async (returnId, decision = 'APPROVE', reason = '') => {
    try {
      const res = api.decideOrderReturn
        ? await api.decideOrderReturn(returnId, {
            decision,
            reason: reason || undefined,
            decided_by: currentUser?.username || 'phanphoi',
          })
        : await api.confirmOrderReturn(returnId)
      addToast && addToast(res.message || 'Đã xử lý phiếu đổi/trả', 'success')
      setRejectReturnModal(null)
      setRejectReturnReason('')
      fetchAll()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    }
  }

  const getOrderStatusBadge = (st) => {
    const s = (st || 'NEW').toUpperCase()
    if (s === 'NEW') return { label: 'Mới', cls: 'badge-blue' }
    if (s === 'SCHEDULED') return { label: 'Đang hẹn', cls: 'badge-amber' }
    if (s === 'CONFIRMED') return { label: 'Xác nhận', cls: 'badge-cyan' }
    if (s === 'SHIPPING') return { label: 'Đang giao', cls: 'badge-amber' }
    if (s === 'DELIVERED' || s === 'COMPLETED') return { label: 'Hoàn thành', cls: 'badge-emerald' }
    if (s === 'CANCELLED') return { label: 'Đã hủy', cls: 'badge-rose' }
    return { label: s, cls: 'badge-secondary' }
  }

  const handleReportMonthChange = async (newMonth) => {
    setReportMonth(newMonth)
    if (!api.getDistributionReports) return
    try {
      const repRes = await api.getDistributionReports(newMonth)
      setReportData(repRes || { summary: {}, by_dealer: [], monthly_breakdown: [] })
    } catch {
      // ignore
    }
  }

  const exportCsvReport = () => {
    const headers = ['Ma DL', 'Ten Dai Ly', 'Chiet Khau (%)', 'So Don', 'Doanh Thu', 'Da Thanh Toan', 'Du No Hien Tai', 'Doi Tra']
    const rows = (reportData.by_dealer || []).map((d) => [
      d.customer_code,
      `"${d.customer_name || ''}"`,
      d.discount_rate,
      d.total_orders,
      d.total_revenue,
      d.total_paid,
      d.current_debt,
      d.total_returned_amount,
    ])
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'bao_cao_phan_phoi.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const selectedPreviewDealer = customers.find((c) => c.customer_id === Number(previewDealerId)) || dealersOnly[0]
  const previewDiscRate = Number(selectedPreviewDealer?.discount_rate ?? 18)

  return (
    <div>
      {isAdminOrExec && (
        <div className="card" style={{ marginBottom: 16, padding: '12px 16px', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 700, marginRight: 6 }}>PHÂN HỆ PHÂN PHỐI:</span>
          {[
            { id: 'products_pricing', label: '1. Sản phẩm & Giá' },
            { id: 'dealers', label: '2. Đại lý' },
            { id: 'requests_orders', label: '3. Yêu cầu / Đơn hàng' },
            { id: 'debt_returns', label: '4. Công nợ & Đổi trả' },
            { id: 'reports', label: '5. Báo cáo phân phối' },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              className={`btn ${activeSection === s.id ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '6px 12px', fontSize: '0.8rem' }}
              onClick={() => {
                setActiveSection(s.id)
                setActiveTab(DIST_SECTION_DEFAULT_TAB[s.id])
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      {/* ===================================================================== */}
      {/* MỤC 1: SẢN PHẨM & CHÍNH SÁCH GIÁ                                      */}
      {/* ===================================================================== */}
      {activeSection === 'products_pricing' && (
        <>
          <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
            <button type="button" className={`btn ${activeTab === 'catalog' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setActiveTab('catalog')}>
              <Package size={16} /> Danh Mục Sản Phẩm Bán ({products.length})
            </button>
            <button type="button" className={`btn ${activeTab === 'pricing' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setActiveTab('pricing')}>
              <Percent size={16} /> Bảng Giá & Chiết Khấu Đại Lý
            </button>
          </div>

          {activeTab === 'catalog' && (
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Danh Mục Sản Phẩm Phân Phối</h3>
                  <p className="card-subtitle">Chuyển đổi Đang bán / Ngừng bán (Sản phẩm ngừng bán sẽ ẩn khi tạo đơn mới nhưng vẫn giữ nguyên trong lịch sử đơn cũ)</p>
                </div>
              </div>
              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Mã SP</th>
                      <th>Tên Sản Phẩm</th>
                      <th>ĐVT</th>
                      <th>Giá Bán Niêm Yết</th>
                      <th>Trạng Thái</th>
                      <th>Hành Động</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => {
                      const isSelling = p.is_selling !== false && p.is_selling !== 0
                      return (
                        <tr key={p.product_id}>
                          <td style={{ fontWeight: 700 }}>{p.product_code}</td>
                          <td style={{ fontWeight: 600 }}>{p.product_name}</td>
                          <td>{p.unit}</td>
                          <td style={{ fontWeight: 700, color: '#38bdf8' }}>{formatVND(p.selling_price)}</td>
                          <td>
                            <span className={`badge ${isSelling ? 'badge-emerald' : 'badge-rose'}`}>
                              {isSelling ? 'Đang bán' : 'Ngừng bán'}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.76rem' }} onClick={() => setDetailProduct(p)}>
                                <Eye size={13} /> Chi tiết
                              </button>
                              <button
                                type="button"
                                className={`btn ${isSelling ? 'btn-secondary' : 'btn-primary'}`}
                                style={{ padding: '4px 10px', fontSize: '0.76rem', color: isSelling ? '#fb7185' : undefined }}
                                onClick={() => handleToggleProductSelling(p)}
                              >
                                {isSelling ? 'Ngừng bán' : 'Mở bán lại'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'pricing' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }}>
              <div className="card">
                <div className="card-header">
                  <div>
                    <h3 className="card-title">Thiết Lập Chiết Khấu Riêng Từng Đại Lý</h3>
                    <p className="card-subtitle">Chính sách mặc định 18% - 22%, có thể tùy chỉnh riêng cho mỗi đại lý</p>
                  </div>
                </div>
                <div className="data-table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Đại Lý</th>
                        <th>Phân Loại</th>
                        <th>Chiết Khấu (%)</th>
                        <th>Lưu</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dealersOnly.map((c) => (
                        <tr key={c.customer_id}>
                          <td>
                            <div style={{ fontWeight: 700 }}>{c.customer_name}</div>
                            <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{c.customer_code}</div>
                          </td>
                          <td><span className="badge badge-blue">{c.customer_type}</span></td>
                          <td>
                            <input
                              type="number"
                              min="0"
                              max="60"
                              step="0.5"
                              className="form-input"
                              style={{ width: 90 }}
                              value={discountEdits[c.customer_id] ?? 18}
                              onChange={(e) => setDiscountEdits({ ...discountEdits, [c.customer_id]: Number(e.target.value) })}
                            />
                          </td>
                          <td>
                            <button type="button" className="btn btn-primary" style={{ padding: '4px 10px', fontSize: '0.76rem' }} onClick={() => handleSaveDiscount(c.customer_id)}>
                              Lưu CK
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="card">
                <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <h3 className="card-title">Bảng Giá Sau Chiết Khấu</h3>
                    <p className="card-subtitle">Áp dụng chiết khấu {previewDiscRate}%</p>
                  </div>
                  <select className="form-select" style={{ width: 'auto' }} value={previewDealerId} onChange={(e) => setPreviewDealerId(Number(e.target.value))}>
                    {dealersOnly.map((c) => (
                      <option key={c.customer_id} value={c.customer_id}>{c.customer_name} ({c.discount_rate ?? 18}%)</option>
                    ))}
                  </select>
                </div>
                <div className="data-table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Sản Phẩm</th>
                        <th>Giá Niêm Yết</th>
                        <th>Giá Sau CK ({previewDiscRate}%)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sellingProducts.map((p) => {
                        const discounted = Math.round(Number(p.selling_price || 0) * (1 - previewDiscRate / 100))
                        return (
                          <tr key={p.product_id}>
                            <td style={{ fontWeight: 600 }}>{p.product_name}</td>
                            <td style={{ color: '#94a3b8' }}>{formatVND(p.selling_price)}</td>
                            <td style={{ fontWeight: 700, color: '#10b981' }}>{formatVND(discounted)}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ===================================================================== */}
      {/* MỤC 2: ĐẠI LÝ                                                         */}
      {/* ===================================================================== */}
      {activeSection === 'dealers' && (
        <div className="card">
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3 className="card-title">Danh Sách Đại Lý B2B ({dealersOnly.length})</h3>
              <p className="card-subtitle">Quản lý hồ sơ đại lý, chiết khấu, hạn mức công nợ và lịch sử mua hàng</p>
            </div>
            <button type="button" className="btn btn-primary" onClick={() => handleOpenDealerModal()}>
              <Plus size={16} /> Thêm Đại Lý Mới
            </button>
          </div>
          <div className="data-table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Mã ĐL</th>
                  <th>Tên Đại Lý</th>
                  <th>Loại & CK</th>
                  <th>Điện Thoại / Địa Chỉ</th>
                  <th>Dư Nợ / Hạn Mức</th>
                  <th>Hành Động</th>
                </tr>
              </thead>
              <tbody>
                {dealersOnly.map((c) => (
                  <tr key={c.customer_id}>
                    <td style={{ fontWeight: 700, color: '#38bdf8' }}>{c.customer_code}</td>
                    <td style={{ fontWeight: 600 }}>{c.customer_name}</td>
                    <td>
                      <span className="badge badge-blue">{c.customer_type}</span>{' '}
                      <span className="badge badge-emerald">CK {c.discount_rate ?? 18}%</span>
                    </td>
                    <td style={{ fontSize: '0.8rem' }}>
                      <div>{c.phone}</div>
                      <div style={{ color: '#94a3b8' }}>{c.address}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700, color: Number(c.current_debt) > 0 ? '#fbbf24' : '#10b981' }}>{formatVND(c.current_debt)}</div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Hạn mức: {formatVND(c.credit_limit)}</div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.76rem' }} onClick={() => handleOpenDealerModal(c)}>
                          <Edit size={13} /> Sửa
                        </button>
                        <button type="button" className="btn btn-primary" style={{ padding: '4px 10px', fontSize: '0.76rem' }} onClick={() => handleViewDealerHistory(c)}>
                          <History size={13} /> Lịch sử mua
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

      {/* ===================================================================== */}
      {/* MỤC 3: YÊU CẦU / ĐƠN HÀNG                                             */}
      {/* ===================================================================== */}
      {activeSection === 'requests_orders' && (
        <>
          <div style={{ display: 'flex', gap: 10, marginBottom: 16, justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className={`btn ${activeTab === 'requests' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setActiveTab('requests')}>
                <ShoppingCart size={16} /> Yêu Cầu Nhập Hàng Đại Lý ({dealerRequests.length})
              </button>
              <button type="button" className={`btn ${activeTab === 'orders' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setActiveTab('orders')}>
                <Truck size={16} /> Theo Dõi Đơn Hàng ({salesOrders.length})
              </button>
            </div>
            {activeTab === 'orders' && (
              <button type="button" className="btn btn-primary" onClick={() => setNewOrderModal(true)}>
                <Plus size={16} /> + Tạo Đơn Mới
              </button>
            )}
          </div>

          {activeTab === 'requests' && (
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Tiếp Nhận Yêu Cầu Nhập Hàng Từ Đại Lý</h3>
                  <p className="card-subtitle">Đủ hàng → Gửi Lệnh xuất kho TP sang Kho | Thiếu hàng → Hẹn lịch giao & Gửi yêu cầu SX bổ sung</p>
                </div>
              </div>
              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Mã YC</th>
                      <th>Đại Lý</th>
                      <th>Sản Phẩm</th>
                      <th>SL Đặt / Tồn Kho TP</th>
                      <th>Thành Tiền (Sau CK)</th>
                      <th>Trạng Thái</th>
                      <th>Xử Lý</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dealerRequests.map((r) => {
                      const sufficient = Number(r.current_stock || 0) >= Number(r.quantity_requested || 0)
                      return (
                        <tr key={r.request_id}>
                          <td style={{ fontWeight: 700, color: '#38bdf8' }}>{r.request_code}</td>
                          <td style={{ fontWeight: 600 }}>{r.customer_name}</td>
                          <td>{r.product_name}</td>
                          <td>
                            <strong>{r.quantity_requested}</strong> /{' '}
                            <span style={{ color: sufficient ? '#10b981' : '#f43f5e', fontWeight: 700 }}>{r.current_stock ?? 0}</span>
                          </td>
                          <td style={{ fontWeight: 700 }}>{formatVND(r.total_amount)}</td>
                          <td><span className="badge badge-amber">{r.status}</span></td>
                          <td>
                            {r.status === 'CHO_XU_LY' ? (
                              <div style={{ display: 'flex', gap: 6 }}>
                                {sufficient ? (
                                  <button type="button" className="btn btn-primary" style={{ padding: '4px 10px', fontSize: '0.76rem' }} onClick={() => handleForwardToWarehouse(r.request_id)}>
                                    Gửi Lệnh Xuất Kho
                                  </button>
                                ) : (
                                  <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.76rem', color: '#fbbf24' }} onClick={() => setScheduleModalReq(r)}>
                                    Hẹn Giao & Yêu Cầu SX
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>{r.expected_delivery_date ? `Hẹn: ${r.expected_delivery_date}` : 'Đã chuyển xử lý'}</span>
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

          {activeTab === 'orders' && (
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Theo Dõi Trạng Thái Đơn Hàng (Luồng 1 Chiều)</h3>
                  <p className="card-subtitle">Mới / Đang hẹn → Xác nhận → Đang giao → Hoàn thành (hoặc Hủy)</p>
                </div>
              </div>
              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <SortableHeader label="Mã Đơn" field="order_code" sortConfig={ordSort} onSort={handleOrdSort} />
                      <th>Đại Lý</th>
                      <th>Tổng Tiền</th>
                      <th>Trạng Thái</th>
                      <th>Chuyển Trạng Thái 1 Chiều</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortArrayByField(salesOrders, ordSort.field, ordSort.order).map((so) => {
                      const st = getOrderStatusBadge(so.status)
                      const cur = (so.status || 'NEW').toUpperCase()
                      return (
                        <tr key={so.sales_order_id}>
                          <td style={{ fontWeight: 700, color: '#38bdf8' }}>{so.order_code}</td>
                          <td style={{ fontWeight: 600 }}>{so.customer_name}</td>
                          <td style={{ fontWeight: 700 }}>{formatVND(so.final_amount)}</td>
                          <td><span className={`badge ${st.cls}`}>{st.label}</span></td>
                          <td>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              {(cur === 'NEW' || cur === 'SCHEDULED') && (
                                <button type="button" className="btn btn-primary" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={() => handleUpdateOrderStatus(so.sales_order_id, 'CONFIRMED')}>
                                  Xác nhận
                                </button>
                              )}
                              {cur === 'CONFIRMED' && (
                                <button type="button" className="btn btn-primary" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={() => handleUpdateOrderStatus(so.sales_order_id, 'SHIPPING')}>
                                  Đang giao
                                </button>
                              )}
                              {cur === 'SHIPPING' && (
                                <button type="button" className="btn btn-primary" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={() => handleUpdateOrderStatus(so.sales_order_id, 'DELIVERED')}>
                                  Hoàn thành
                                </button>
                              )}
                              {['NEW', 'SCHEDULED', 'CONFIRMED', 'SHIPPING'].includes(cur) && (
                                <button type="button" className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: '0.75rem', color: '#fb7185' }} onClick={() => handleUpdateOrderStatus(so.sales_order_id, 'CANCELLED')}>
                                  Hủy
                                </button>
                              )}
                            </div>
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
      {/* MỤC 4: THANH TOÁN, CÔNG NỢ VÀ ĐỔI TRẢ                                 */}
      {/* ===================================================================== */}
      {activeSection === 'debt_returns' && (
        <>
          <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
            <button type="button" className={`btn ${activeTab === 'debt' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setActiveTab('debt')}>
              <CreditCard size={16} /> Thanh Toán & Công Nợ Đại Lý
            </button>
            <button type="button" className={`btn ${activeTab === 'returns' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setActiveTab('returns')}>
              <RotateCcw size={16} /> Yêu Cầu Đổi / Trả Hàng ({returns.length})
            </button>
          </div>

          {activeTab === 'debt' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }}>
              <div className="card">
                <div className="card-header">
                  <div>
                    <h3 className="card-title">Công Nợ Hiện Tại Theo Đại Lý</h3>
                    <p className="card-subtitle">Ghi nhận thanh toán 1 phần hoặc toàn phần, tự động trừ dư nợ</p>
                  </div>
                </div>
                <div className="data-table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Đại Lý</th>
                        <th>Dư Nợ</th>
                        <th>Ghi Nhận Thanh Toán</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dealersOnly.map((c) => (
                        <tr key={c.customer_id}>
                          <td style={{ fontWeight: 600 }}>{c.customer_name}</td>
                          <td style={{ fontWeight: 700, color: Number(c.current_debt) > 0 ? '#fbbf24' : '#10b981' }}>{formatVND(c.current_debt)}</td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-primary"
                              style={{ padding: '4px 10px', fontSize: '0.76rem' }}
                              onClick={() => {
                                setSettleModalCust(c)
                                setSettleAmount(Number(c.current_debt || 0))
                              }}
                            >
                              Thu Tiền
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <div>
                    <h3 className="card-title">Lịch Sử Thanh Toán ({payments.length})</h3>
                    <p className="card-subtitle">Các phiếu thu từ đại lý đã được ghi nhận</p>
                  </div>
                </div>
                <div className="data-table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Mã Phiếu Thu</th>
                        <th>Đại Lý</th>
                        <th>Số Tiền</th>
                        <th>Ghi Chú</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payments.map((p) => (
                        <tr key={p.payment_id}>
                          <td style={{ fontWeight: 700, color: '#10b981' }}>{p.payment_code}</td>
                          <td>{p.customer_name}</td>
                          <td style={{ fontWeight: 700 }}>{formatVND(p.amount_paid)}</td>
                          <td style={{ fontSize: '0.78rem' }}>{p.notes}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'returns' && (
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Danh Sách Yêu Cầu Đổi / Trả Hàng Từ Đại Lý</h3>
                  <p className="card-subtitle">Kiểm tra ảnh bằng chứng & lý do từ Đại lý trước khi duyệt trừ công nợ và chuyển sang Kho kiểm định</p>
                </div>
              </div>
              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Mã Phiếu</th>
                      <th>Đại Lý</th>
                      <th>Sản Phẩm & SL</th>
                      <th>Ảnh Bằng Chứng</th>
                      <th>Lý Do</th>
                      <th>Giá Trị Giảm Trừ</th>
                      <th>Trạng Thái</th>
                      <th>Xử Lý</th>
                    </tr>
                  </thead>
                  <tbody>
                    {returns.map((r) => {
                      const isPendingDist = r.status === 'CHO_PHAN_PHOI_DUYET' || r.inspection_status === 'PENDING_DISTRIBUTION'
                      const isRejected = r.status === 'TU_CHOI_TRA_HANG' || r.inspection_status === 'REJECTED'
                      return (
                        <tr key={r.return_id}>
                          <td style={{ fontWeight: 700, color: '#fb7185' }}>{r.return_code}</td>
                          <td>{r.customer_name}</td>
                          <td>{r.product_name} ({r.quantity_returned})</td>
                          <td>
                            {r.evidence_image ? (
                              <img
                                src={r.evidence_image}
                                alt="Bằng chứng"
                                onClick={() => setPreviewReturnImage(r.evidence_image)}
                                style={{ width: 52, height: 40, objectFit: 'cover', borderRadius: 6, cursor: 'pointer', border: '1px solid var(--border-subtle)' }}
                                title="Bấm để phóng to ảnh"
                              />
                            ) : (
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>Không có ảnh</span>
                            )}
                          </td>
                          <td style={{ fontSize: '0.8rem', maxWidth: 200 }}>{r.reason}</td>
                          <td style={{ fontWeight: 700 }}>{formatVND(r.amount_compensated)}</td>
                          <td>
                            {isPendingDist ? (
                              <span className="badge badge-amber">Chờ phân phối duyệt</span>
                            ) : isRejected ? (
                              <span className="badge badge-rose">Đã từ chối</span>
                            ) : r.inspection_status === 'INSPECTED' ? (
                              <span className="badge badge-emerald">Kho đã kiểm định</span>
                            ) : (
                              <span className="badge badge-blue">Đã duyệt → Chờ Kho kiểm định</span>
                            )}
                          </td>
                          <td>
                            {isPendingDist ? (
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                <button type="button" className="btn btn-primary" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={() => handleConfirmReturn(r.return_id, 'APPROVE')}>
                                  Duyệt & Chuyển Kho
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-secondary"
                                  style={{ padding: '4px 10px', fontSize: '0.75rem', color: '#e11d48' }}
                                  onClick={() => {
                                    setRejectReturnReason('')
                                    setRejectReturnModal(r)
                                  }}
                                >
                                  Từ chối
                                </button>
                              </div>
                            ) : (
                              <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Đã xử lý</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {previewReturnImage && (
                <div className="modal-overlay" onClick={() => setPreviewReturnImage(null)}>
                  <div className="modal-card" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                      <h4 style={{ margin: 0 }}>Ảnh Bằng Chứng Đổi / Trả Hàng</h4>
                      <button type="button" className="btn btn-secondary btn-action" onClick={() => setPreviewReturnImage(null)}>Đóng</button>
                    </div>
                    <img src={previewReturnImage} alt="Ảnh bằng chứng phóng to" style={{ width: '100%', maxHeight: '70vh', objectFit: 'contain', borderRadius: 8 }} />
                  </div>
                </div>
              )}

              {rejectReturnModal && (
                <div className="modal-overlay" onClick={() => setRejectReturnModal(null)}>
                  <div className="modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
                    <h4 style={{ margin: '0 0 10px', color: '#e11d48' }}>Từ Chối Phiếu Trả Hàng {rejectReturnModal.return_code}</h4>
                    <div className="form-group">
                      <label className="form-label">Lý do từ chối *</label>
                      <textarea
                        rows={3}
                        className="form-textarea"
                        placeholder="Nhập lý do từ chối gửi lại Đại lý..."
                        value={rejectReturnReason}
                        onChange={(e) => setRejectReturnReason(e.target.value)}
                      />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
                      <button type="button" className="btn btn-secondary" onClick={() => setRejectReturnModal(null)}>Hủy</button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ background: '#e11d48' }}
                        onClick={() => handleConfirmReturn(rejectReturnModal.return_id, 'REJECT', rejectReturnReason)}
                      >
                        Xác Nhận Từ Chối
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* ===================================================================== */}
      {/* MỤC 5: BÁO CÁO PHÂN PHỐI                                              */}
      {/* ===================================================================== */}
      {activeSection === 'reports' && (
        <div className="card">
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h3 className="card-title">Báo Cáo Tổng Hợp Kênh Phân Phối B2B</h3>
              <p className="card-subtitle">Thống kê doanh thu, công nợ, thanh toán và đổi trả theo từng đại lý</p>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <select
                aria-label="Lọc báo cáo theo tháng"
                className="form-select"
                style={{ width: 180, padding: '7px 10px', fontSize: '0.82rem' }}
                value={reportMonth}
                onChange={(e) => handleReportMonthChange(e.target.value)}
              >
                <option value="">Tất cả các tháng</option>
                {(reportData.monthly_breakdown || []).map((m) => (
                  <option key={m.month} value={m.month}>
                    Tháng {m.month} ({Number(m.total_orders || 0)} đơn)
                  </option>
                ))}
              </select>
              <button type="button" className="btn btn-secondary" onClick={exportCsvReport}>
                <Download size={15} /> Xuất CSV
              </button>
              <button type="button" className="btn btn-primary" onClick={() => window.print()}>
                <Printer size={15} /> In Báo Cáo
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 18 }}>
            <div style={{ padding: 14, borderRadius: 10, background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)' }}>
              <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Tổng Doanh Thu</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#10b981' }}>{formatVND(reportData.summary?.total_revenue)}</div>
            </div>
            <div style={{ padding: 14, borderRadius: 10, background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)' }}>
              <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Tổng Công Nợ Phải Thu</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#fbbf24' }}>{formatVND(reportData.summary?.total_debt)}</div>
            </div>
            <div style={{ padding: 14, borderRadius: 10, background: 'rgba(56,189,248,0.1)', border: '1px solid rgba(56,189,248,0.3)' }}>
              <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Đã Thu Tiền</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#38bdf8' }}>{formatVND(reportData.summary?.total_paid)}</div>
            </div>
            <div style={{ padding: 14, borderRadius: 10, background: 'rgba(244,63,94,0.1)', border: '1px solid rgba(244,63,94,0.3)' }}>
              <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Giá Trị Đổi / Trả</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#fb7185' }}>{formatVND(reportData.summary?.total_returned_amount)}</div>
            </div>
          </div>

          <div className="data-table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Đại Lý</th>
                  <th>CK (%)</th>
                  <th>Số Đơn</th>
                  <th>Doanh Thu</th>
                  <th>Đã Thanh Toán</th>
                  <th>Dư Nợ</th>
                  <th>Đổi Trả</th>
                </tr>
              </thead>
              <tbody>
                {(reportData.by_dealer || []).map((d) => (
                  <tr key={d.customer_id}>
                    <td style={{ fontWeight: 600 }}>{d.customer_name}</td>
                    <td>{d.discount_rate}%</td>
                    <td>{d.total_orders}</td>
                    <td style={{ fontWeight: 700, color: '#10b981' }}>{formatVND(d.total_revenue)}</td>
                    <td>{formatVND(d.total_paid)}</td>
                    <td style={{ color: '#fbbf24', fontWeight: 700 }}>{formatVND(d.current_debt)}</td>
                    <td style={{ color: '#fb7185' }}>{formatVND(d.total_returned_amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL CHI TIẾT SẢN PHẨM */}
      {detailProduct && (
        <div className="modal-overlay" onClick={() => setDetailProduct(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <h3 className="card-title" style={{ marginBottom: 12 }}>{detailProduct.product_name}</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.88rem' }}>
              <div>Mã SP: <strong>{detailProduct.product_code}</strong></div>
              <div>Quy cách: <strong>{detailProduct.packaging_spec || detailProduct.case_spec || 'Tiêu chuẩn'}</strong></div>
              <div>Giá niêm yết: <strong style={{ color: '#38bdf8' }}>{formatVND(detailProduct.selling_price)}</strong></div>
              <div>Công dụng: {detailProduct.health_benefits || 'Sản phẩm yến sào cao cấp'}</div>
            </div>
            <div style={{ marginTop: 16, textAlign: 'right' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setDetailProduct(null)}>Đóng</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL THÊM / SỬA ĐẠI LÝ */}
      {dealerFormOpen && (
        <div className="modal-overlay" onClick={() => setDealerFormOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 500 }}>
            <h3 className="card-title" style={{ marginBottom: 14 }}>{editingDealer ? 'Cập Nhật Hồ Sơ Đại Lý' : 'Thêm Đại Lý Mới'}</h3>
            <form onSubmit={handleSaveDealer} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <input className="form-input" placeholder="Tên Đại lý *" required value={dealerForm.customer_name} onChange={(e) => setDealerForm({ ...dealerForm, customer_name: e.target.value })} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <input className="form-input" placeholder="Số điện thoại" value={dealerForm.phone} onChange={(e) => setDealerForm({ ...dealerForm, phone: e.target.value })} />
                <input className="form-input" type="number" step="0.5" placeholder="Chiết khấu (%)" value={dealerForm.discount_rate} onChange={(e) => setDealerForm({ ...dealerForm, discount_rate: Number(e.target.value) })} />
              </div>
              <input className="form-input" placeholder="Địa chỉ" value={dealerForm.address} onChange={(e) => setDealerForm({ ...dealerForm, address: e.target.value })} />
              <input className="form-input" type="number" placeholder="Hạn mức công nợ (VND)" value={dealerForm.credit_limit} onChange={(e) => setDealerForm({ ...dealerForm, credit_limit: Number(e.target.value) })} />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setDealerFormOpen(false)}>Hủy</button>
                <button type="submit" className="btn btn-primary">Lưu Đại Lý</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL LỊCH SỬ MUA HÀNG ĐẠI LÝ */}
      {dealerHistoryModal && (
        <div className="modal-overlay" onClick={() => setDealerHistoryModal(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 720 }}>
            <h3 className="card-title" style={{ marginBottom: 12 }}>Lịch Sử Mua Hàng: {dealerHistoryModal.customer?.customer_name}</h3>
            <div className="data-table-wrapper" style={{ maxHeight: 340, overflowY: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Mã Đơn</th>
                    <th>Sản Phẩm</th>
                    <th>Tổng Tiền</th>
                    <th>Trạng Thái</th>
                  </tr>
                </thead>
                <tbody>
                  {(dealerHistoryModal.sales_orders || []).map((o) => (
                    <tr key={o.sales_order_id}>
                      <td style={{ fontWeight: 700 }}>{o.order_code}</td>
                      <td>{(o.items || []).map((it) => `${it.product_name} x${it.quantity}${it.is_selling === 0 || it.is_selling === false ? ' (Đã ngừng bán)' : ''}`).join(', ')}</td>
                      <td>{formatVND(o.final_amount)}</td>
                      <td><span className="badge badge-blue">{o.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ marginTop: 14, textAlign: 'right' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setDealerHistoryModal(null)}>Đóng</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL HẸN GIAO & YÊU CẦU SẢN XUẤT */}
      {scheduleModalReq && (
        <div className="modal-overlay" onClick={() => setScheduleModalReq(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <h3 className="card-title" style={{ marginBottom: 10 }}>Hẹn Lịch Giao & Yêu Cầu SX Bổ Sung</h3>
            <form onSubmit={handleSubmitScheduleSx} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <label className="form-label">Ngày Hẹn Giao Dự Kiến</label>
              <input type="date" className="form-input" required value={scheduleDate} onChange={(e) => setScheduleDate(e.target.value)} />
              <label className="form-label">Ghi Chú Cho Đại Lý & Sản Xuất</label>
              <input className="form-input" value={scheduleNotes} onChange={(e) => setScheduleNotes(e.target.value)} />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setScheduleModalReq(null)}>Đóng</button>
                <button type="submit" className="btn btn-primary">Xác Nhận Hẹn & Gửi SX</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL TẠO ĐƠN MỚI (CHỈ HIỂN THỊ SP ĐANG BÁN) */}
      {newOrderModal && (
        <div className="modal-overlay" onClick={() => setNewOrderModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <h3 className="card-title" style={{ marginBottom: 10 }}>Tạo Đơn Bán Hàng Mới (Ẩn SP Ngừng Bán)</h3>
            <form onSubmit={handleCreateOrder} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <label className="form-label">Chọn Đại Lý</label>
              <select className="form-select" value={newOrderCustId} onChange={(e) => setNewOrderCustId(Number(e.target.value))}>
                {customers.map((c) => (
                  <option key={c.customer_id} value={c.customer_id}>{c.customer_name} (CK {c.discount_rate ?? 18}%)</option>
                ))}
              </select>
              <label className="form-label">Chọn Sản Phẩm Đang Bán</label>
              <select className="form-select" value={newOrderProdId} onChange={(e) => setNewOrderProdId(Number(e.target.value))}>
                {sellingProducts.map((p) => (
                  <option key={p.product_id} value={p.product_id}>{p.product_name} ({formatVND(p.selling_price)})</option>
                ))}
              </select>
              <label className="form-label">Số Lượng</label>
              <input type="number" min="1" className="form-input" value={newOrderQty} onChange={(e) => setNewOrderQty(Number(e.target.value))} />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setNewOrderModal(false)}>Hủy</button>
                <button type="submit" className="btn btn-primary">Tạo Đơn Hàng</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL GHI NHẬN THANH TOÁN CÔNG NỢ */}
      {settleModalCust && (
        <div className="modal-overlay" onClick={() => setSettleModalCust(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <h3 className="card-title" style={{ marginBottom: 10 }}>Ghi Nhận Thanh Toán: {settleModalCust.customer_name}</h3>
            <form onSubmit={handleSettleDebtSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: '0.85rem', color: '#fbbf24' }}>Dư nợ hiện tại: <strong>{formatVND(settleModalCust.current_debt)}</strong></div>
              <label className="form-label">Số Tiền Thanh Toán (1 phần hoặc toàn phần)</label>
              <input type="number" min="1" className="form-input" required value={settleAmount} onChange={(e) => setSettleAmount(Number(e.target.value))} />
              <label className="form-label">Phương Thức</label>
              <select className="form-select" value={settleMethod} onChange={(e) => setSettleMethod(e.target.value)}>
                <option value="BANK_TRANSFER">Chuyển khoản Ngân hàng</option>
                <option value="CASH">Tiền mặt</option>
              </select>
              <input className="form-input" placeholder="Ghi chú phiếu thu" value={settleNotes} onChange={(e) => setSettleNotes(e.target.value)} />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setSettleModalCust(null)}>Hủy</button>
                <button type="submit" className="btn btn-primary">Xác Nhận Thu Tiền</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
