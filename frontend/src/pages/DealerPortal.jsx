import React, { useState, useEffect } from 'react'
import {
  Store,
  CreditCard,
  DollarSign,
  AlertCircle,
  CheckCircle2,
  Package,
  Truck,
  RotateCcw,
  PlusCircle,
  Eye,
  FileText,
  Clock,
  Sparkles,
  RefreshCw,
  ShieldCheck,
  LogOut,
} from 'lucide-react'
import { api } from '../services/api'

export default function DealerPortal({ currentUser, addToast, onLogout }) {
  const [loading, setLoading] = useState(true)
  const [customer, setCustomer] = useState(null)
  const [requests, setRequests] = useState([])
  const [returns, setReturns] = useState([])
  const [products, setProducts] = useState([])

  // Modal tạo đơn nhập hàng mới
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [createForm, setCreateForm] = useState({
    product_id: '',
    quantity_requested: 50,
    notes: 'Đại lý đặt bổ sung hàng tuần',
  })
  const [creating, setCreating] = useState(false)

  // Modal yêu cầu trả hàng / báo lỗi
  const [returnModalOpen, setReturnModalOpen] = useState(false)
  const [selectedRequest, setSelectedRequest] = useState(null)
  const [returnForm, setReturnForm] = useState({
    reason: 'Vỡ hỏng do vận chuyển',
    quantity_returned: 1,
  })
  const [submittingReturn, setSubmittingReturn] = useState(false)

  const fetchData = async () => {
    setLoading(true)
    try {
      const [custRes, reqRes, retRes, prodRes] = await Promise.all([
        api.getCustomers(),
        api.getDealerRequests(),
        api.getOrderReturns(),
        api.getProducts(),
      ])

      const allCusts = custRes.data || []
      // Tìm đại lý tương ứng với user hiện tại
      let currentCust = null
      if (currentUser?.customer_id) {
        currentCust = allCusts.find((c) => c.customer_id === currentUser.customer_id)
      }
      if (!currentCust) {
        // Fallback: Tìm khách hàng đại lý đầu tiên
        currentCust = allCusts.find((c) => c.customer_type === 'AGENT') || allCusts[0]
      }
      setCustomer(currentCust)

      // Lọc danh sách yêu cầu của đại lý này
      const allRequests = reqRes.data || []
      if (currentCust) {
        setRequests(allRequests.filter((r) => r.customer_id === currentCust.customer_id))
      } else {
        setRequests(allRequests)
      }

      // Lọc danh sách trả hàng
      const allReturns = retRes.data || []
      if (currentCust) {
        setReturns(allReturns.filter((r) => r.customer_id === currentCust.customer_id))
      } else {
        setReturns(allReturns)
      }

      const prods = (prodRes.data || []).filter((p) => p.is_selling !== false && p.is_selling !== 0)
      setProducts(prods)
      if (prods.length > 0 && !createForm.product_id) {
        setCreateForm((prev) => ({ ...prev, product_id: prods[0].product_id }))
      }
    } catch (err) {
      console.error('Error fetching dealer data:', err)
      addToast && addToast(err.message || 'Lỗi nạp dữ liệu cổng đại lý', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [currentUser])

  // Tính toán chỉ số công nợ
  const creditLimit = Number(customer?.credit_limit || 100000000)
  const currentDebt = Number(customer?.current_debt || 0)
  const remainingCredit = Math.max(0, creditLimit - currentDebt)
  const debtUsagePercent = creditLimit > 0 ? Math.min(100, Math.round((currentDebt / creditLimit) * 100)) : 0
  const isOverCreditLimit = currentDebt >= creditLimit

  // Xử lý tạo đơn đặt hàng mới
  const handleCreateRequest = async (e) => {
    e.preventDefault()
    if (!customer) {
      addToast && addToast('Không xác định được mã đại lý của bạn', 'error')
      return
    }
    const selectedProd = products.find((p) => p.product_id === Number(createForm.product_id))
    const unitPrice = selectedProd ? Number(selectedProd.wholesale_price || selectedProd.retail_price || 45000) : 45000
    const estTotal = unitPrice * Number(createForm.quantity_requested)

    if (currentDebt + estTotal > creditLimit * 1.2) {
      if (!window.confirm('Đơn hàng này sẽ vượt hạn mức tín dụng cho phép. Bạn có chắc muốn gửi yêu cầu để nhà phân phối xem xét?')) {
        return
      }
    }

    setCreating(true)
    try {
      const payload = {
        customer_id: customer.customer_id,
        product_id: Number(createForm.product_id),
        quantity_requested: Number(createForm.quantity_requested),
        notes: createForm.notes,
      }
      const res = await api.createDealerRequest(payload)
      addToast && addToast(res.message || 'Gửi yêu cầu nhập hàng thành công!', 'success')
      setCreateModalOpen(false)
      fetchData()
    } catch (err) {
      addToast && addToast(err.message || 'Lỗi gửi yêu cầu nhập hàng', 'error')
    } finally {
      setCreating(false)
    }
  }

  // Bước 5: Đại lý xác nhận nhận đủ hàng
  const handleConfirmReceived = async (reqId) => {
    if (!window.confirm('Xác nhận bạn đã nhận đủ số lượng và hàng nguyên vẹn?')) return
    try {
      const res = await api.agentConfirmReceived(reqId)
      addToast && addToast(res.message || 'Đã xác nhận nhận hàng thành công!', 'success')
      fetchData()
    } catch (err) {
      addToast && addToast(err.message || 'Lỗi khi xác nhận nhận hàng', 'error')
    }
  }

  // Bước 6: Mở modal báo lỗi / trả hàng
  const handleOpenReturnModal = (req) => {
    setSelectedRequest(req)
    setReturnForm({
      reason: 'Hàng bị móp méo / vỡ trong quá trình vận chuyển',
      quantity_returned: 1,
    })
    setReturnModalOpen(true)
  }

  // Bước 6: Gửi yêu cầu đổi trả & cấn trừ nợ
  const handleSubmitReturn = async (e) => {
    e.preventDefault()
    if (!selectedRequest) return
    setSubmittingReturn(true)
    try {
      const res = await api.agentRequestReturn(selectedRequest.request_id, returnForm)
      addToast && addToast(res.message || 'Yêu cầu trả hàng đã được xử lý và cấn trừ công nợ thành công!', 'success')
      setReturnModalOpen(false)
      fetchData()
    } catch (err) {
      addToast && addToast(err.message || 'Lỗi khi gửi yêu cầu đổi trả', 'error')
    } finally {
      setSubmittingReturn(false)
    }
  }

  const getStatusBadge = (status) => {
    switch (status) {
      case 'PENDING':
        return (
          <span className="badge" style={{ background: 'rgba(234, 179, 8, 0.15)', color: '#eab308' }}>
            <Clock size={12} /> B1: Chờ Duyệt
          </span>
        )
      case 'CHO_SAN_XUAT':
        return (
          <span className="badge" style={{ background: 'rgba(249, 115, 22, 0.15)', color: '#f97316' }}>
            B2: Đang Chờ Sản Xuất
          </span>
        )
      case 'CHO_XUAT_KHO':
        return (
          <span className="badge" style={{ background: 'rgba(6, 182, 212, 0.15)', color: '#06b6d4' }}>
            B3: Kho Đang Soạn Hàng
          </span>
        )
      case 'DANG_GIAO_HANG':
        return (
          <span className="badge" style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8' }}>
            <Truck size={12} /> B4: Đang Vận Chuyển
          </span>
        )
      case 'HOAN_THANH':
        return (
          <span className="badge badge-completed">
            <CheckCircle2 size={12} /> B5: Đã Nhận Đủ Hàng
          </span>
        )
      case 'DA_HOAN_HANG':
        return (
          <span className="badge" style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444' }}>
            <RotateCcw size={12} /> B6: Đã Cấn Trừ Nợ / Trả Hàng
          </span>
        )
      default:
        return <span className="badge">{status}</span>
    }
  }

  return (
    <div className="page-container">
      {/* Tiêu đề & Thông tin chào mừng */}
      <div className="page-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: 'linear-gradient(135deg, #a855f7, #7c3aed)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
              }}
            >
              <Store size={20} />
            </div>
            <h2 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 800 }}>
              Cổng Đại Lý B2B: {customer?.customer_name || 'Đại Lý Phân Phối Đối Tác'}
            </h2>
          </div>
          <p style={{ margin: '4px 0 0', color: '#94a3b8', fontSize: '0.85rem' }}>
            Mã Đối Tác: <strong style={{ color: '#38bdf8' }}>{customer?.customer_code || 'KH_DL_01'}</strong> | SĐT:{' '}
            {customer?.phone || '—'} | Địa chỉ: {customer?.address || '—'}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={fetchData}
            title="Làm mới dữ liệu"
            style={{ display: 'flex', alignItems: 'center', gap: 6 }}
          >
            <RefreshCw size={14} className={loading ? 'spin' : ''} />
            <span>Làm mới</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setCreateModalOpen(true)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              background: 'linear-gradient(135deg, #a855f7, #6d28d9)',
              boxShadow: '0 4px 15px rgba(168, 85, 247, 0.35)',
              padding: '8px 16px',
            }}
          >
            <PlusCircle size={16} />
            <span>Tạo Yêu Cầu Nhập Hàng</span>
          </button>
          {onLogout && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onLogout}
              title="Đăng xuất khỏi Cổng Đại Lý"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                color: '#f43f5e',
                borderColor: 'rgba(239, 68, 68, 0.35)',
                background: 'rgba(239, 68, 68, 0.08)',
                padding: '8px 14px',
              }}
            >
              <LogOut size={15} />
              <span>Thoát Đại Lý</span>
            </button>
          )}
        </div>
      </div>

      {/* 3 Thẻ Chỉ Số Tài Chính & Hạn Mức Tín Dụng */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16, marginBottom: 24 }}>
        {/* Thẻ 1: Hạn mức tín dụng */}
        <div className="card" style={{ padding: 18, borderLeft: '4px solid #38bdf8' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: '#94a3b8', fontSize: '0.82rem' }}>
            <span>HẠN MỨC TÍN DỤNG B2B</span>
            <CreditCard size={18} color="#38bdf8" />
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#f8fafc', margin: '8px 0 4px' }}>
            {creditLimit.toLocaleString('vi-VN')} ₫
          </div>
          <div style={{ fontSize: '0.76rem', color: '#64748b' }}>Hạn mức bảo lãnh thanh toán trả chậm</div>
        </div>

        {/* Thẻ 2: Dư nợ hiện tại */}
        <div className="card" style={{ padding: 18, borderLeft: `4px solid ${isOverCreditLimit ? '#ef4444' : '#f59e0b'}` }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: '#94a3b8', fontSize: '0.82rem' }}>
            <span>DƯ NỢ HIỆN TẠI</span>
            <DollarSign size={18} color={isOverCreditLimit ? '#ef4444' : '#f59e0b'} />
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: isOverCreditLimit ? '#ef4444' : '#f59e0b', margin: '8px 0 4px' }}>
            {currentDebt.toLocaleString('vi-VN')} ₫
          </div>
          <div style={{ fontSize: '0.76rem', color: isOverCreditLimit ? '#f87171' : '#64748b' }}>
            {isOverCreditLimit ? '⚠️ Đã chạm/vượt trần công nợ' : `Đã sử dụng ${debtUsagePercent}% hạn mức`}
          </div>
        </div>

        {/* Thẻ 3: Hạn mức khả dụng còn lại */}
        <div className="card" style={{ padding: 18, borderLeft: '4px solid #10b981' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: '#94a3b8', fontSize: '0.82rem' }}>
            <span>HẠN MỨC KHẢ DỤNG CÒN LẠI</span>
            <ShieldCheck size={18} color="#10b981" />
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#10b981', margin: '8px 0 4px' }}>
            {remainingCredit.toLocaleString('vi-VN')} ₫
          </div>
          {/* Thanh tiến độ */}
          <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: 4, height: 6, overflow: 'hidden', marginTop: 8 }}>
            <div
              style={{
                width: `${debtUsagePercent}%`,
                height: '100%',
                background: isOverCreditLimit ? '#ef4444' : debtUsagePercent > 80 ? '#f59e0b' : '#10b981',
              }}
            />
          </div>
        </div>
      </div>

      {/* Quy trình 6 bước trực quan */}
      <div className="card" style={{ marginBottom: 24, padding: '16px 20px' }}>
        <h4 style={{ margin: '0 0 12px', fontSize: '0.9rem', fontWeight: 700, color: '#cbd5e1', display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sparkles size={16} color="#a855f7" />
          <span>Quy Trình 6 Bước Đặt Hàng & Giao Nhận B2B Minh Bạch</span>
        </h4>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: '0.75rem' }}>
          <div style={{ padding: '6px 12px', borderRadius: 8, background: 'rgba(234, 179, 8, 0.1)', color: '#fbbf24', fontWeight: 600 }}>
            1. Đại lý gửi đơn
          </div>
          <span style={{ color: '#64748b' }}>➔</span>
          <div style={{ padding: '6px 12px', borderRadius: 8, background: 'rgba(56, 189, 248, 0.1)', color: '#38bdf8', fontWeight: 600 }}>
            2. QL duyệt xuất
          </div>
          <span style={{ color: '#64748b' }}>➔</span>
          <div style={{ padding: '6px 12px', borderRadius: 8, background: 'rgba(6, 182, 212, 0.1)', color: '#06b6d4', fontWeight: 600 }}>
            3. Kho đóng gói
          </div>
          <span style={{ color: '#64748b' }}>➔</span>
          <div style={{ padding: '6px 12px', borderRadius: 8, background: 'rgba(168, 85, 247, 0.1)', color: '#c084fc', fontWeight: 600 }}>
            4. Vận chuyển
          </div>
          <span style={{ color: '#64748b' }}>➔</span>
          <div style={{ padding: '6px 12px', borderRadius: 8, background: 'rgba(16, 185, 129, 0.1)', color: '#34d399', fontWeight: 600 }}>
            5. Xác nhận nhận hàng
          </div>
          <span style={{ color: '#64748b' }}>➔</span>
          <div style={{ padding: '6px 12px', borderRadius: 8, background: 'rgba(239, 68, 68, 0.1)', color: '#f87171', fontWeight: 600 }}>
            6. Đổi trả / Trừ nợ
          </div>
        </div>
      </div>

      {/* Bảng Danh Sách Đơn Nhập Hàng */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Package size={18} color="#38bdf8" />
            <span>Theo Dõi Tiến Độ Đơn Đặt Hàng ({requests.length} đơn)</span>
          </h4>
        </div>

        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mã Yêu Cầu</th>
                <th>Sản Phẩm Đặt</th>
                <th>Số Lượng</th>
                <th>Đơn Giá</th>
                <th>Thành Tiền</th>
                <th>Mã Vận Đơn</th>
                <th>Trạng Thái Tiến Độ</th>
                <th>Thao Tác Đại Lý</th>
              </tr>
            </thead>
            <tbody>
              {requests.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', color: '#94a3b8', padding: '24px 0' }}>
                    {loading ? 'Đang nạp dữ liệu...' : 'Chưa có yêu cầu nhập hàng nào. Bấm "Tạo Yêu Cầu Nhập Hàng" để đặt đơn mới!'}
                  </td>
                </tr>
              ) : (
                requests.map((r) => {
                  const unitPrice = Number(r.unit_price || 45000)
                  const totalAmt = unitPrice * Number(r.quantity_requested || 0)
                  const canConfirm = r.status === 'DANG_GIAO_HANG' || r.status === 'CHO_XUAT_KHO'
                  const canReturn = r.status === 'DANG_GIAO_HANG' || r.status === 'HOAN_THANH'

                  return (
                    <tr key={r.request_id}>
                      <td style={{ fontWeight: 700, color: '#38bdf8', fontFamily: 'monospace' }}>
                        {r.request_code}
                      </td>
                      <td style={{ fontWeight: 600, color: '#f8fafc' }}>{r.product_name || `SP #${r.product_id}`}</td>
                      <td style={{ fontWeight: 700 }}>{Number(r.quantity_requested).toLocaleString('vi-VN')}</td>
                      <td>{unitPrice.toLocaleString('vi-VN')} ₫</td>
                      <td style={{ fontWeight: 700, color: '#f59e0b' }}>{totalAmt.toLocaleString('vi-VN')} ₫</td>
                      <td style={{ fontFamily: 'monospace', color: r.dispatch_code ? '#34d399' : '#64748b' }}>
                        {r.dispatch_code || 'Chưa cấp'}
                      </td>
                      <td>{getStatusBadge(r.status)}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          {/* Nút Bước 5: Xác nhận nhận hàng */}
                          {canConfirm && (
                            <button
                              type="button"
                              className="btn btn-action"
                              style={{
                                padding: '4px 8px',
                                fontSize: '0.72rem',
                                background: 'linear-gradient(135deg, #10b981, #059669)',
                                color: '#fff',
                                border: 'none',
                                cursor: 'pointer',
                              }}
                              onClick={() => handleConfirmReceived(r.request_id)}
                              title="Xác nhận bạn đã nhận đủ hàng"
                            >
                              <CheckCircle2 size={12} />
                              <span>Đã Nhận Hàng</span>
                            </button>
                          )}

                          {/* Nút Bước 6: Yêu cầu trả hàng / Khiếu nại */}
                          {canReturn && (
                            <button
                              type="button"
                              className="btn btn-action"
                              style={{
                                padding: '4px 8px',
                                fontSize: '0.72rem',
                                background: 'rgba(239, 68, 68, 0.15)',
                                color: '#f87171',
                                border: '1px solid rgba(239, 68, 68, 0.3)',
                                cursor: 'pointer',
                              }}
                              onClick={() => handleOpenReturnModal(r)}
                              title="Báo hàng lỗi, vỡ hỏng để cấn trừ công nợ"
                            >
                              <RotateCcw size={12} />
                              <span>Báo Lỗi / Trả Hàng</span>
                            </button>
                          )}

                          {r.status === 'HOAN_THANH' && (
                            <span style={{ fontSize: '0.74rem', color: '#10b981', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <CheckCircle2 size={13} /> Hoàn tất
                            </span>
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

      {/* Bảng Lịch Sử Đổi Trả Hàng & Phiếu Cấn Trừ Nợ */}
      <div className="card">
        <h4 style={{ margin: '0 0 14px', fontSize: '1rem', fontWeight: 700, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: 8 }}>
          <RotateCcw size={18} color="#ef4444" />
          <span>Lịch Sử Đổi Trả & Phiếu Cấn Trừ Công Nợ ({returns.length} phiếu)</span>
        </h4>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mã Phiếu Đổi Trả</th>
                <th>Sản Phẩm Trả</th>
                <th>Số Lượng Trả</th>
                <th>Số Tiền Cấn Trừ</th>
                <th>Lý Do Trả Hàng</th>
                <th>Phương Thức Xử Lý</th>
                <th>Trạng Thái</th>
              </tr>
            </thead>
            <tbody>
              {returns.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', color: '#94a3b8', padding: '20px 0' }}>
                    Chưa có phiếu khiếu nại đổi trả nào. Toàn bộ đơn hàng được giao nhận an toàn!
                  </td>
                </tr>
              ) : (
                returns.map((ret) => (
                  <tr key={ret.return_id}>
                    <td style={{ fontWeight: 700, color: '#f87171', fontFamily: 'monospace' }}>
                      {ret.return_code}
                    </td>
                    <td style={{ fontWeight: 600 }}>{ret.product_name || `SP #${ret.product_id}`}</td>
                    <td style={{ fontWeight: 700 }}>{ret.quantity_returned}</td>
                    <td style={{ fontWeight: 700, color: '#10b981' }}>
                      -{Number(ret.amount_compensated || 0).toLocaleString('vi-VN')} ₫
                    </td>
                    <td style={{ color: '#cbd5e1', fontSize: '0.82rem' }}>{ret.reason}</td>
                    <td>
                      <span className="badge" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34d399' }}>
                        Cấn trừ công nợ
                      </span>
                    </td>
                    <td>
                      <span className="badge badge-completed">Đã Xử Lý</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 1: TẠO YÊU CẦU NHẬP HÀNG MỚI */}
      {createModalOpen && (
        <div className="modal-overlay" onClick={() => setCreateModalOpen(false)}>
          <div className="modal-content" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                <PlusCircle size={18} color="#a855f7" />
                <span>Tạo Yêu Cầu Đặt Hàng B2B</span>
              </h3>
              <button
                type="button"
                className="btn-icon"
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                onClick={() => setCreateModalOpen(false)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateRequest}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Chọn Sản Phẩm Cần Nhập</label>
                  <select
                    className="form-select"
                    value={createForm.product_id}
                    onChange={(e) => setCreateForm({ ...createForm, product_id: e.target.value })}
                    required
                  >
                    {products.map((p) => (
                      <option key={p.product_id} value={p.product_id}>
                        {p.product_name} — Giá sỉ: {Number(p.wholesale_price || p.retail_price || 45000).toLocaleString('vi-VN')} ₫
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Số Lượng Đặt (Hộp / Lọ)</label>
                  <input
                    type="number"
                    min="1"
                    className="form-input"
                    value={createForm.quantity_requested}
                    onChange={(e) => setCreateForm({ ...createForm, quantity_requested: Number(e.target.value) })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Ghi Chú Đơn Đặt</label>
                  <input
                    type="text"
                    className="form-input"
                    value={createForm.notes}
                    onChange={(e) => setCreateForm({ ...createForm, notes: e.target.value })}
                  />
                </div>

                <div style={{ padding: '12px 14px', background: 'rgba(255,255,255,0.04)', borderRadius: 8, fontSize: '0.8rem', color: '#cbd5e1' }}>
                  <div>Hạn mức khả dụng hiện tại: <strong style={{ color: '#10b981' }}>{remainingCredit.toLocaleString('vi-VN')} ₫</strong></div>
                  <div style={{ marginTop: 4, color: '#94a3b8' }}>Đơn hàng sẽ được nhân viên Quản lý phân phối duyệt và điều phối kho đóng gói giao hàng.</div>
                </div>
              </div>

              <div style={{ padding: '16px 24px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setCreateModalOpen(false)}>
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="btn btn-primary"
                  style={{ background: 'linear-gradient(135deg, #a855f7, #6d28d9)' }}
                >
                  {creating ? 'Đang gửi...' : 'Gửi Yêu Cầu Nhập Hàng'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: YÊU CẦU ĐỔI TRẢ & CẤN TRỪ NỢ */}
      {returnModalOpen && selectedRequest && (
        <div className="modal-overlay" onClick={() => setReturnModalOpen(false)}>
          <div className="modal-content" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                <RotateCcw size={18} color="#ef4444" />
                <span>Khiếu Nại Đổi Trả & Cấn Trừ Công Nợ</span>
              </h3>
              <button
                type="button"
                className="btn-icon"
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                onClick={() => setReturnModalOpen(false)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSubmitReturn}>
              <div className="modal-body">
                <div style={{ padding: '10px 14px', background: 'rgba(239, 68, 68, 0.1)', borderRadius: 8, marginBottom: 14, fontSize: '0.82rem', color: '#fca5a5' }}>
                  Đơn hàng: <strong>{selectedRequest.request_code}</strong> ({selectedRequest.product_name}) - Tối đa:{' '}
                  {selectedRequest.quantity_requested} sản phẩm.
                </div>

                <div className="form-group">
                  <label className="form-label">Số Lượng Lỗi / Trả Lại</label>
                  <input
                    type="number"
                    min="1"
                    max={selectedRequest.quantity_requested}
                    className="form-input"
                    value={returnForm.quantity_returned}
                    onChange={(e) => setReturnForm({ ...returnForm, quantity_returned: Number(e.target.value) })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Lý Do Đổi Trả</label>
                  <select
                    className="form-select"
                    value={returnForm.reason}
                    onChange={(e) => setReturnForm({ ...returnForm, reason: e.target.value })}
                  >
                    <option value="Hàng bị móp méo / vỡ trong quá trình vận chuyển">Hàng bị móp méo / vỡ trong quá trình vận chuyển</option>
                    <option value="Sản phẩm bị lỗi đóng nắp / rò rỉ">Sản phẩm bị lỗi đóng nắp / rò rỉ</option>
                    <option value="Giao sai quy cách / sản phẩm so với đơn đặt">Giao sai quy cách / sản phẩm so với đơn đặt</option>
                    <option value="Sản phẩm cận date / bao bì trầy xước">Sản phẩm cận date / bao bì trầy xước</option>
                  </select>
                </div>

                <div style={{ padding: '10px 12px', background: 'rgba(16, 185, 129, 0.1)', borderRadius: 8, fontSize: '0.78rem', color: '#a7f3d0' }}>
                  💡 Sau khi gửi, hệ thống sẽ tự động lập phiếu đổi trả và <strong>trừ trực tiếp tiền vào dư nợ hiện tại</strong> của quý đại lý.
                </div>
              </div>

              <div style={{ padding: '16px 24px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setReturnModalOpen(false)}>
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submittingReturn}
                  className="btn btn-primary"
                  style={{ background: 'linear-gradient(135deg, #ef4444, #dc2626)' }}
                >
                  {submittingReturn ? 'Đang xử lý...' : 'Xác Nhận Đổi Trả & Trừ Nợ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
