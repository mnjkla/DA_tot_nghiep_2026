import React, { useState, useEffect } from 'react'
import {
  Store,
  CreditCard,
  DollarSign,
  CheckCircle2,
  Package,
  Truck,
  RotateCcw,
  PlusCircle,
  FileText,
  Clock,
  RefreshCw,
  ShieldCheck,
  LogOut,
  Printer,
  Percent,
  ShoppingCart,
} from 'lucide-react'
import { api } from '../services/api'

const DEALER_SECTION_DEFAULT_TAB = {
  order: 'catalog',
  history: 'orders_list',
  debt_invoices: 'debt',
}

export default function DealerPortal({ currentUser, addToast, onLogout, activeSectionProp }) {
  const urlSec = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('section') : null
  const initSec = activeSectionProp || urlSec || 'order'

  const [activeSection, setActiveSection] = useState(initSec)
  const [activeTab, setActiveTab] = useState(DEALER_SECTION_DEFAULT_TAB[initSec] || 'catalog')

  useEffect(() => {
    const sec = activeSectionProp || (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('section') : null)
    if (sec && DEALER_SECTION_DEFAULT_TAB[sec]) {
      setActiveSection(sec)
      setActiveTab(DEALER_SECTION_DEFAULT_TAB[sec])
    }
  }, [activeSectionProp])

  const [loading, setLoading] = useState(true)
  const [customer, setCustomer] = useState(null)
  const [requests, setRequests] = useState([])
  const [returns, setReturns] = useState([])
  const [products, setProducts] = useState([])
  const [payments, setPayments] = useState([])
  const [invoices, setInvoices] = useState([])

  // Form Tạo Lệnh Yêu Cầu Nhập Hàng
  const [createForm, setCreateForm] = useState({
    product_id: '',
    quantity_requested: 20,
    expected_delivery_date: '',
    notes: 'Đại lý đặt bổ sung hàng hóa định kỳ',
  })
  const [creating, setCreating] = useState(false)

  // Modal Yêu cầu trả hàng
  const [returnModalOpen, setReturnModalOpen] = useState(false)
  const [selectedRequest, setSelectedRequest] = useState(null)
  const [returnForm, setReturnForm] = useState({
    reason: 'Vỡ hỏng / sai quy cách khi nhận hàng',
    quantity_returned: 1,
  })
  const [submittingReturn, setSubmittingReturn] = useState(false)

  // Modal Hóa đơn chi tiết
  const [invoiceModal, setInvoiceModal] = useState(null)

  const fetchData = async () => {
    setLoading(true)
    try {
      const [custRes, reqRes, retRes, prodRes] = await Promise.all([
        api.getCustomers().catch(() => ({ data: [] })),
        api.getDealerRequests().catch(() => ({ data: [] })),
        api.getOrderReturns().catch(() => ({ data: [] })),
        api.getProducts().catch(() => ({ data: [] })),
      ])

      const allCusts = custRes.data || []
      let targetCust = null
      if (currentUser?.customer_id) {
        targetCust = allCusts.find((c) => Number(c.customer_id) === Number(currentUser.customer_id))
      }
      if (!targetCust && allCusts.length > 0) {
        targetCust = allCusts.find((c) => c.customer_type === 'AGENT_VIP' || c.customer_type === 'AGENT') || allCusts[0]
      }
      setCustomer(targetCust)

      const cid = targetCust?.customer_id
      const allReqs = reqRes.data || []
      const allReturns = retRes.data || []
      setRequests(cid ? allReqs.filter((r) => Number(r.customer_id) === Number(cid)) : allReqs)
      setReturns(cid ? allReturns.filter((r) => Number(r.customer_id) === Number(cid)) : allReturns)

      // Chỉ giữ sản phẩm đang bán ở màn hình Đặt hàng
      const sellingProds = (prodRes.data || []).filter((p) => p.is_selling !== false && p.is_selling !== 0)
      setProducts(sellingProds)
      if (sellingProds.length > 0) {
        setCreateForm((prev) => ({
          ...prev,
          product_id: prev.product_id || sellingProds[0].product_id,
        }))
      }

      // Lịch sử thanh toán & Hóa đơn đơn hoàn thành
      const [payRes, invRes] = await Promise.all([
        api.getDistributionPayments ? api.getDistributionPayments(cid || null).catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
        api.getDealerInvoices ? api.getDealerInvoices(cid || null).catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      ])
      setPayments(payRes.data || [])
      setInvoices(invRes.data || [])
    } catch (err) {
      addToast && addToast(err.message || 'Lỗi tải dữ liệu đại lý', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [currentUser])

  const discountRate = Number(customer?.discount_rate ?? (customer?.customer_type === 'AGENT_VIP' ? 22 : 18))
  const creditLimit = Number(customer?.credit_limit || 100000000)
  const currentDebt = Number(customer?.current_debt || 0)
  const remainingCredit = Math.max(0, creditLimit - currentDebt)
  const debtUsagePercent = creditLimit > 0 ? Math.min(100, Math.round((currentDebt / creditLimit) * 100)) : 0
  const isOverCreditLimit = currentDebt >= creditLimit

  const formatVND = (val) => `${Number(val || 0).toLocaleString('vi-VN')} ₫`
  const calcDiscountPrice = (p) => {
    const base = Number(p?.selling_price || p?.wholesale_price || p?.retail_price || 45000)
    return Math.round(base * (1 - discountRate / 100))
  }

  const selectedCreateProd = products.find((p) => Number(p.product_id) === Number(createForm.product_id)) || products[0]
  const createUnitPrice = selectedCreateProd ? calcDiscountPrice(selectedCreateProd) : 0
  const createTotal = createUnitPrice * Number(createForm.quantity_requested || 0)

  const handleCreateRequest = async (e) => {
    e.preventDefault()
    if (!customer) {
      addToast && addToast('Không xác định được hồ sơ đại lý', 'error')
      return
    }
    const targetProdId = Number(createForm.product_id || selectedCreateProd?.product_id)
    if (!targetProdId) {
      addToast && addToast('Vui lòng chọn sản phẩm cần đặt hàng', 'error')
      return
    }
    setCreating(true)
    try {
      const res = await api.createDealerRequest({
        customer_id: customer.customer_id,
        product_id: targetProdId,
        quantity_requested: Number(createForm.quantity_requested),
        expected_delivery_date: (createForm.expected_delivery_date || '').trim() || null,
        notes: createForm.notes,
      })
      addToast && addToast(res.message || 'Đã gửi lệnh yêu cầu nhập hàng thành công!', 'success')
      await fetchData()
      // Chuyển thẳng sang Lịch sử đặt hàng để đại lý theo dõi tiến độ
      setActiveSection('history')
      setActiveTab('orders_list')
    } catch (err) {
      addToast && addToast(err.message || 'Lỗi gửi lệnh đặt hàng', 'error')
    } finally {
      setCreating(false)
    }
  }

  const handleConfirmReceived = async (reqId) => {
    try {
      const res = await api.agentConfirmReceived(reqId)
      addToast && addToast(res.message || 'Đã xác nhận nhận hàng thành công!', 'success')
      fetchData()
    } catch (err) {
      addToast && addToast(err.message || 'Lỗi xác nhận nhận hàng', 'error')
    }
  }

  const handleOpenReturnModal = (req) => {
    setSelectedRequest(req)
    setReturnForm({
      reason: 'Hàng móp méo / hư hỏng khi vận chuyển',
      quantity_returned: 1,
      evidence_image: '',
    })
    setReturnModalOpen(true)
  }

  const handleReturnImageChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = String(reader.result || '')
      if (typeof Image === 'undefined') {
        setReturnForm((prev) => ({ ...prev, evidence_image: dataUrl }))
        return
      }
      const img = new Image()
      img.onload = () => {
        const maxW = 900
        const scale = img.width > maxW ? maxW / img.width : 1
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
          setReturnForm((prev) => ({ ...prev, evidence_image: canvas.toDataURL('image/jpeg', 0.78) }))
        } else {
          setReturnForm((prev) => ({ ...prev, evidence_image: dataUrl }))
        }
      }
      img.onerror = () => setReturnForm((prev) => ({ ...prev, evidence_image: dataUrl }))
      img.src = dataUrl
    }
    reader.readAsDataURL(file)
  }

  const handleSubmitReturn = async (e) => {
    e.preventDefault()
    if (!selectedRequest) return
    if (!returnForm.evidence_image) {
      addToast && addToast('Vui lòng chụp hoặc tải lên ảnh bằng chứng sản phẩm lỗi/đổi trả!', 'error')
      return
    }
    setSubmittingReturn(true)
    try {
      const res = await api.agentRequestReturn(selectedRequest.request_id, returnForm)
      addToast && addToast(res.message || 'Đã gửi yêu cầu trả hàng kèm ảnh tới Bộ phận Phân phối!', 'success')
      setReturnModalOpen(false)
      fetchData()
    } catch (err) {
      addToast && addToast(err.message || 'Lỗi gửi yêu cầu trả hàng', 'error')
    } finally {
      setSubmittingReturn(false)
    }
  }

  const getStatusBadge = (r) => {
    const status = r.status
    if (status === 'CHO_XU_LY' || status === 'PENDING') {
      return <span className="badge badge-amber"><Clock size={12} /> Chờ xử lý</span>
    }
    if (status === 'THIEU_HANG_CHO_SX' || status === 'CHO_SAN_XUAT') {
      return <span className="badge badge-amber">Hẹn lịch giao {r.expected_delivery_date ? `(${r.expected_delivery_date})` : ''}</span>
    }
    if (status === 'CHO_KHO_XUAT' || status === 'CHO_XUAT_KHO' || status === 'DANG_GIAO_HANG' || status === 'DU_HANG_DA_XUAT') {
      return <span className="badge badge-blue"><Truck size={12} /> Đang giao</span>
    }
    if (status === 'HOAN_THANH') {
      return <span className="badge badge-emerald"><CheckCircle2 size={12} /> Hoàn thành</span>
    }
    if (status === 'CHO_DUYET_TRA_HANG') {
      return <span className="badge badge-amber"><Clock size={12} /> Chờ PP duyệt trả</span>
    }
    if (status === 'DA_HOAN_HANG' || status === 'CANCELLED') {
      return <span className="badge badge-rose"><RotateCcw size={12} /> {status === 'CANCELLED' ? 'Hủy' : 'Đã trả hàng'}</span>
    }
    return <span className="badge badge-secondary">{status}</span>
  }

  const isAdminOrExec = currentUser?.role === 'ADMIN' || currentUser?.role === 'GIAM_DOC'

  return (
    <div className="page-container">
      {/* Header cổng Đại lý */}
      <div className="page-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14, marginBottom: 18 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 38, height: 38, borderRadius: 10, background: 'linear-gradient(135deg, #a855f7, #7c3aed)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
              <Store size={20} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800 }}>
                Cổng Đại Lý B2B: {customer?.customer_name || 'Đối Tác Đại Lý'}
              </h2>
              <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>
                Mã ĐL: <strong style={{ color: '#38bdf8' }}>{customer?.customer_code || 'DL-001'}</strong> | Chiết khấu riêng:{' '}
                <strong style={{ color: '#10b981' }}>{discountRate}%</strong>
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-secondary" onClick={fetchData}>
            <RefreshCw size={14} className={loading ? 'spin' : ''} /> Làm mới
          </button>
          {onLogout && (
            <button type="button" className="btn btn-secondary" style={{ color: '#fb7185' }} onClick={onLogout}>
              <LogOut size={15} /> Thoát Đại Lý
            </button>
          )}
        </div>
      </div>

      {isAdminOrExec && (
        <div className="card" style={{ marginBottom: 16, padding: '12px 16px', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 700, marginRight: 6 }}>CHẾ ĐỘ XEM ĐẠI LÝ:</span>
          {[
            { id: 'order', label: '1. Đặt hàng' },
            { id: 'history', label: '2. Lịch sử đặt hàng' },
            { id: 'debt_invoices', label: '3. Công nợ và hóa đơn' },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              className={`btn ${activeSection === s.id ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '6px 12px', fontSize: '0.8rem' }}
              onClick={() => {
                setActiveSection(s.id)
                setActiveTab(DEALER_SECTION_DEFAULT_TAB[s.id])
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      {/* ===================================================================== */}
      {/* MỤC 1: ĐẶT HÀNG (Danh mục SP Đang bán & Tạo lệnh yêu cầu nhập hàng)    */}
      {/* ===================================================================== */}
      {activeSection === 'order' && (
        <>
          <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
            <button type="button" className={`btn ${activeTab === 'catalog' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setActiveTab('catalog')}>
              <Package size={16} /> Danh Mục Sản Phẩm Đang Bán ({products.length})
            </button>
            <button type="button" className={`btn ${activeTab === 'create_order' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setActiveTab('create_order')}>
              <PlusCircle size={16} /> Tạo Lệnh Yêu Cầu Nhập Hàng
            </button>
          </div>

          {activeTab === 'catalog' && (
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Danh Mục Sản Phẩm Đang Bán & Bảng Giá Ưu Đãi ({discountRate}%)</h3>
                  <p className="card-subtitle">Chỉ hiển thị sản phẩm đang kinh doanh kèm mức chiết khấu áp dụng riêng cho đại lý hiện tại</p>
                </div>
              </div>
              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Mã SP</th>
                      <th>Tên Sản Phẩm</th>
                      <th>ĐVT</th>
                      <th>Giá Niêm Yết</th>
                      <th>Chiết Khấu</th>
                      <th>Giá Đại Lý</th>
                      <th>Đặt Hàng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p.product_id}>
                        <td style={{ fontWeight: 700 }}>{p.product_code}</td>
                        <td style={{ fontWeight: 600 }}>{p.product_name}</td>
                        <td>{p.unit}</td>
                        <td style={{ color: '#94a3b8' }}>{formatVND(p.selling_price)}</td>
                        <td><span className="badge badge-emerald">-{discountRate}%</span></td>
                        <td style={{ fontWeight: 800, color: '#10b981' }}>{formatVND(calcDiscountPrice(p))}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-primary"
                            style={{ padding: '4px 12px', fontSize: '0.78rem' }}
                            onClick={() => {
                              setCreateForm((prev) => ({ ...prev, product_id: p.product_id }))
                              setActiveTab('create_order')
                            }}
                          >
                            <ShoppingCart size={13} /> Chọn Đặt Hàng
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'create_order' && (
            <div className="card" style={{ maxWidth: 680 }}>
              <div className="card-header">
                <div>
                  <h3 className="card-title">Tạo Lệnh Yêu Cầu Nhập Hàng B2B</h3>
                  <p className="card-subtitle">Hệ thống tự động tính đơn giá sau chiết khấu ({discountRate}%) và gửi về Bộ phận Phân phối</p>
                </div>
              </div>
              <form onSubmit={handleCreateRequest} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label className="form-label">Chọn Sản Phẩm Đang Bán</label>
                  <select
                    className="form-select"
                    value={createForm.product_id}
                    onChange={(e) => setCreateForm({ ...createForm, product_id: e.target.value })}
                    required
                  >
                    {products.map((p) => (
                      <option key={p.product_id} value={p.product_id}>
                        {p.product_name} — Giá đại lý: {formatVND(calcDiscountPrice(p))} (CK {discountRate}%)
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label className="form-label">Số Lượng Nhập ({selectedCreateProd?.unit || 'SP'})</label>
                    <input
                      type="number"
                      min="1"
                      className="form-input"
                      value={createForm.quantity_requested}
                      onChange={(e) => setCreateForm({ ...createForm, quantity_requested: Number(e.target.value) })}
                      required
                    />
                  </div>
                  <div>
                    <label className="form-label">Ngày Mong Muốn Nhận Hàng</label>
                    <input
                      type="date"
                      className="form-input"
                      value={createForm.expected_delivery_date}
                      onChange={(e) => setCreateForm({ ...createForm, expected_delivery_date: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <label className="form-label">Ghi Chú Đơn Đặt</label>
                  <input
                    className="form-input"
                    value={createForm.notes}
                    onChange={(e) => setCreateForm({ ...createForm, notes: e.target.value })}
                  />
                </div>

                <div style={{ padding: 14, borderRadius: 10, background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span>Đơn giá đại lý (CK {discountRate}%):</span>
                    <strong>{formatVND(createUnitPrice)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.05rem', color: '#10b981', fontWeight: 800 }}>
                    <span>Tổng tiền dự kiến:</span>
                    <span>{formatVND(createTotal)}</span>
                  </div>
                </div>

                <button type="submit" disabled={creating} className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
                  <PlusCircle size={16} /> {creating ? 'Đang gửi...' : 'Gửi Lệnh Đặt Hàng'}
                </button>
              </form>
            </div>
          )}
        </>
      )}

      {/* ===================================================================== */}
      {/* MỤC 2: LỊCH SỬ ĐẶT HÀNG (Tiến độ, Xác nhận nhận, Yêu cầu trả hàng)   */}
      {/* ===================================================================== */}
      {activeSection === 'history' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Lịch Sử Đặt Hàng & Tiến Độ Giao Nhận ({requests.length})</h3>
                <p className="card-subtitle">Chờ xử lý → Hẹn lịch giao / Đang giao → Hoàn thành (Xác nhận nhận hàng hoặc Yêu cầu trả hàng)</p>
              </div>
            </div>
            <div className="data-table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Mã YC</th>
                    <th>Sản Phẩm</th>
                    <th>Số Lượng</th>
                    <th>Đơn Giá Sau CK</th>
                    <th>Tổng Tiền</th>
                    <th>Trạng Thái</th>
                    <th>Hành Động</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.length === 0 ? (
                    <tr><td colSpan="7" style={{ textAlign: 'center', padding: 24, color: '#94a3b8' }}>Chưa có đơn đặt hàng nào.</td></tr>
                  ) : (
                    requests.map((r) => {
                      const canActOnDelivery = ['DANG_GIAO_HANG', 'CHO_KHO_XUAT', 'CHO_XUAT_KHO'].includes(r.status)
                      return (
                        <tr key={r.request_id}>
                          <td style={{ fontWeight: 700, color: '#38bdf8' }}>{r.request_code}</td>
                          <td style={{ fontWeight: 600 }}>{r.product_name}</td>
                          <td>{Number(r.quantity_requested).toLocaleString('vi-VN')}</td>
                          <td>{formatVND(r.unit_price)}</td>
                          <td style={{ fontWeight: 700, color: '#fbbf24' }}>{formatVND(r.total_amount)}</td>
                          <td>{getStatusBadge(r)}</td>
                          <td>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              {canActOnDelivery && (
                                <>
                                  <button type="button" className="btn btn-primary" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={() => handleConfirmReceived(r.request_id)}>
                                    Xác Nhận Nhận Hàng
                                  </button>
                                  <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.75rem', color: '#fb7185' }} onClick={() => handleOpenReturnModal(r)}>
                                    Yêu Cầu Trả Hàng
                                  </button>
                                </>
                              )}
                              {r.status === 'HOAN_THANH' && (
                                <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.75rem', color: '#fb7185' }} onClick={() => handleOpenReturnModal(r)}>
                                  Yêu Cầu Trả Hàng
                                </button>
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

          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Lịch Sử Yêu Cầu Trả Hàng & Cấn Trừ Công Nợ ({returns.length})</h3>
              </div>
            </div>
            <div className="data-table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Mã Phiếu</th>
                    <th>Sản Phẩm</th>
                    <th>SL Trả</th>
                    <th>Cấn Trừ Nợ</th>
                    <th>Lý Do</th>
                    <th>Trạng Thái</th>
                  </tr>
                </thead>
                <tbody>
                  {returns.length === 0 ? (
                    <tr><td colSpan="6" style={{ textAlign: 'center', padding: 18, color: '#94a3b8' }}>Không có yêu cầu trả hàng nào.</td></tr>
                  ) : (
                    returns.map((ret) => (
                      <tr key={ret.return_id}>
                        <td style={{ fontWeight: 700, color: '#fb7185' }}>{ret.return_code}</td>
                        <td>{ret.product_name}</td>
                        <td>{ret.quantity_returned}</td>
                        <td style={{ fontWeight: 700, color: '#10b981' }}>-{formatVND(ret.amount_compensated)}</td>
                        <td>{ret.reason}</td>
                        <td><span className="badge badge-blue">{ret.status}</span></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MỤC 3: CÔNG NỢ VÀ HÓA ĐƠN                                             */}
      {/* ===================================================================== */}
      {activeSection === 'debt_invoices' && (
        <>
          <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
            <button type="button" className={`btn ${activeTab === 'debt' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setActiveTab('debt')}>
              <CreditCard size={16} /> Thanh Toán & Công Nợ
            </button>
            <button type="button" className={`btn ${activeTab === 'invoices' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setActiveTab('invoices')}>
              <FileText size={16} /> Lưu Trữ & Xuất Hóa Đơn ({invoices.length})
            </button>
          </div>

          {activeTab === 'debt' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
                <div className="card" style={{ padding: 18, borderLeft: '4px solid #38bdf8' }}>
                  <div style={{ color: '#94a3b8', fontSize: '0.82rem' }}>HẠN MỨC TÍN DỤNG</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, marginTop: 6 }}>{formatVND(creditLimit)}</div>
                </div>
                <div className="card" style={{ padding: 18, borderLeft: `4px solid ${isOverCreditLimit ? '#ef4444' : '#f59e0b'}` }}>
                  <div style={{ color: '#94a3b8', fontSize: '0.82rem' }}>DƯ NỢ HIỆN TẠI</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: isOverCreditLimit ? '#ef4444' : '#f59e0b', marginTop: 6 }}>{formatVND(currentDebt)}</div>
                  <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Đã sử dụng {debtUsagePercent}% hạn mức</div>
                </div>
                <div className="card" style={{ padding: 18, borderLeft: '4px solid #10b981' }}>
                  <div style={{ color: '#94a3b8', fontSize: '0.82rem' }}>HẠN MỨC KHẢ DỤNG</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#10b981', marginTop: 6 }}>{formatVND(remainingCredit)}</div>
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <div>
                    <h3 className="card-title">Lịch Sử Thanh Toán Công Nợ ({payments.length})</h3>
                    <p className="card-subtitle">Các giao dịch thanh toán đã được Nhà phân phối xác nhận ghi nhận</p>
                  </div>
                </div>
                <div className="data-table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Mã Phiếu Thu</th>
                        <th>Số Tiền Đã Thanh Toán</th>
                        <th>Phương Thức</th>
                        <th>Ghi Chú</th>
                        <th>Ngày Ghi Nhận</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payments.length === 0 ? (
                        <tr><td colSpan="5" style={{ textAlign: 'center', padding: 18, color: '#94a3b8' }}>Chưa có lịch sử thanh toán.</td></tr>
                      ) : (
                        payments.map((p) => (
                          <tr key={p.payment_id}>
                            <td style={{ fontWeight: 700, color: '#10b981' }}>{p.payment_code}</td>
                            <td style={{ fontWeight: 700 }}>{formatVND(p.amount_paid)}</td>
                            <td><span className="badge badge-blue">{p.payment_method}</span></td>
                            <td>{p.notes}</td>
                            <td style={{ fontSize: '0.78rem', color: '#94a3b8' }}>{String(p.payment_date || '').slice(0, 16)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'invoices' && (
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Lưu Trữ & Xuất Hóa Đơn Các Đơn Đã Hoàn Thành</h3>
                  <p className="card-subtitle">Xem chi tiết và xuất/in hóa đơn điện tử cho các đơn đã nhận hàng thành công</p>
                </div>
              </div>
              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Số Hóa Đơn</th>
                      <th>Mã Đơn</th>
                      <th>Sản Phẩm</th>
                      <th>Số Lượng</th>
                      <th>Tổng Tiền Thanh Toán</th>
                      <th>Xuất Hóa Đơn</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.length === 0 ? (
                      <tr><td colSpan="6" style={{ textAlign: 'center', padding: 20, color: '#94a3b8' }}>Chưa có đơn hàng nào hoàn thành để xuất hóa đơn.</td></tr>
                    ) : (
                      invoices.map((inv) => (
                        <tr key={inv.request_id}>
                          <td style={{ fontWeight: 700, color: '#38bdf8' }}>{inv.invoice_code}</td>
                          <td>{inv.request_code}</td>
                          <td style={{ fontWeight: 600 }}>{inv.product_name}</td>
                          <td>{inv.quantity_requested}</td>
                          <td style={{ fontWeight: 700, color: '#10b981' }}>{formatVND(inv.total_amount)}</td>
                          <td>
                            <button type="button" className="btn btn-primary" style={{ padding: '4px 10px', fontSize: '0.76rem' }} onClick={() => setInvoiceModal(inv)}>
                              <Printer size={13} /> Xem & Xuất Hóa Đơn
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
        </>
      )}

      {/* MODAL YÊU CẦU TRẢ HÀNG */}
      {returnModalOpen && selectedRequest && (
        <div className="modal-overlay" onClick={() => setReturnModalOpen(false)}>
          <div className="modal-content" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <h3 className="card-title" style={{ marginBottom: 12 }}>Yêu Cầu Trả Hàng: {selectedRequest.request_code}</h3>
            <form onSubmit={handleSubmitReturn} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <label className="form-label">Số Lượng Trả (Tối đa {selectedRequest.quantity_requested})</label>
              <input
                type="number"
                min="1"
                max={selectedRequest.quantity_requested}
                className="form-input"
                value={returnForm.quantity_returned}
                onChange={(e) => setReturnForm({ ...returnForm, quantity_returned: Number(e.target.value) })}
                required
              />
              <label className="form-label">Lý Do Trả Hàng *</label>
              <textarea
                rows={3}
                className="form-input"
                value={returnForm.reason}
                onChange={(e) => setReturnForm({ ...returnForm, reason: e.target.value })}
                required
              />
              <label className="form-label">Chụp / Tải Ảnh Bằng Chứng (Bắt buộc) *</label>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="form-input"
                style={{ padding: '8px' }}
                onChange={handleReturnImageChange}
              />
              {returnForm.evidence_image && (
                <div style={{ position: 'relative', marginTop: 4 }}>
                  <img
                    src={returnForm.evidence_image}
                    alt="Ảnh bằng chứng trả hàng"
                    style={{ width: '100%', maxHeight: 180, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border-subtle)' }}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-action"
                    style={{ marginTop: 6 }}
                    onClick={() => setReturnForm((prev) => ({ ...prev, evidence_image: '' }))}
                  >
                    Xóa ảnh & chọn lại
                  </button>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setReturnModalOpen(false)}>Hủy</button>
                <button type="submit" disabled={submittingReturn} className="btn btn-primary" style={{ background: '#e11d48' }}>
                  Gửi Yêu Cầu Trả Hàng
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL HÓA ĐƠN CHI TIẾT */}
      {invoiceModal && (
        <div className="modal-overlay" onClick={() => setInvoiceModal(null)}>
          <div className="modal-content" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <h3 className="card-title" style={{ marginBottom: 6 }}>HÓA ĐƠN GIÁ TRỊ GIA TĂNG B2B</h3>
            <div style={{ fontSize: '0.85rem', color: '#38bdf8', marginBottom: 14 }}>Số HĐ: {invoiceModal.invoice_code} | Mã ĐH: {invoiceModal.request_code}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.88rem', marginBottom: 14 }}>
              <div>Đại lý: <strong>{customer?.customer_name || invoiceModal.customer_name}</strong></div>
              <div>Địa chỉ: {customer?.address || invoiceModal.address || 'Việt Nam'}</div>
              <div>Sản phẩm: <strong>{invoiceModal.product_name}</strong></div>
              <div>Số lượng: <strong>{invoiceModal.quantity_requested} {invoiceModal.unit}</strong></div>
              <div>Chiết khấu áp dụng: <strong>{invoiceModal.discount_rate ?? discountRate}%</strong></div>
              <div>Đơn giá sau CK: <strong>{formatVND(invoiceModal.unit_price)}</strong></div>
              <div style={{ fontSize: '1.1rem', color: '#10b981', fontWeight: 800, marginTop: 6 }}>
                Tổng Cộng Thanh Toán: {formatVND(invoiceModal.total_amount)}
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setInvoiceModal(null)}>Đóng</button>
              <button type="button" className="btn btn-primary" onClick={() => window.print()}>
                <Printer size={15} /> In / Xuất PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
