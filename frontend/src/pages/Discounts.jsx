import React, { useEffect, useState } from 'react'
import { Percent, Save, RefreshCw, Users, Package } from 'lucide-react'
import { api } from '../services/api'

const POLICY_LABELS = {
  WHOLESALE_MOQ: { label: 'Sỉ theo Thùng (MOQ)', color: '#0284c7' },
  AGENT_VIP: { label: 'Đại lý Chính thức (VIP)', color: '#059669' },
}

export default function Discounts({ addToast }) {
  const [policies, setPolicies] = useState([])
  const [customers, setCustomers] = useState([])
  const [policyEdits, setPolicyEdits] = useState({})
  const [dealerEdits, setDealerEdits] = useState({})
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState(null)

  const fetchAll = () => {
    setLoading(true)
    Promise.all([
      api.getPricePolicies ? api.getPricePolicies().catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      api.getCustomers ? api.getCustomers().catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
    ])
      .then(([polRes, custRes]) => {
        const pols = polRes.data || []
        const custs = custRes.data || []
        setPolicies(pols)
        setCustomers(custs)

        const pMap = {}
        pols.forEach((p) => {
          pMap[p.policy_id] = {
            discount_pct: Math.round(Number(p.discount_rate || 0) * 1000) / 10,
            min_quantity: Number(p.min_quantity || 1),
          }
        })
        setPolicyEdits(pMap)

        const dMap = {}
        custs.forEach((c) => {
          dMap[c.customer_id] = Number(c.discount_rate ?? (c.customer_type === 'AGENT_VIP' ? 22 : 18))
        })
        setDealerEdits(dMap)
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    fetchAll()
  }, [])

  const handleSavePolicy = async (pol) => {
    const edit = policyEdits[pol.policy_id]
    if (!edit) return
    const pct = Number(edit.discount_pct)
    const minQty = Number(edit.min_quantity || 1)
    if (Number.isNaN(pct) || pct < 0 || pct > 80) {
      addToast && addToast('Chiết khấu phải từ 0% đến 80%', 'error')
      return
    }
    if (Number.isNaN(minQty) || minQty < 1) {
      addToast && addToast('Số lượng tối thiểu (MOQ) phải >= 1', 'error')
      return
    }
    setSavingId(`pol-${pol.policy_id}`)
    try {
      const res = await api.updatePricePolicy(pol.policy_id, {
        discount_rate: pct / 100,
        min_quantity: minQty,
      })
      addToast && addToast(res.message || 'Đã cập nhật chính sách chiết khấu!', 'success')
      fetchAll()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    } finally {
      setSavingId(null)
    }
  }

  const handleSaveDealerDiscount = async (cust) => {
    const val = Number(dealerEdits[cust.customer_id])
    if (Number.isNaN(val) || val < 0 || val > 80) {
      addToast && addToast('Chiết khấu đại lý phải từ 0% đến 80%', 'error')
      return
    }
    setSavingId(`cust-${cust.customer_id}`)
    try {
      const res = await api.updateCustomerDiscount(cust.customer_id, val)
      addToast && addToast(res.message || `Đã cập nhật chiết khấu cho ${cust.customer_name}`, 'success')
      fetchAll()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    } finally {
      setSavingId(null)
    }
  }

  const b2bDealers = customers.filter((c) => ['AGENT', 'AGENT_VIP', 'DISTRIBUTOR', 'ENTERPRISE'].includes(c.customer_type))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Khối 1: Chính sách chiết khấu theo Sản phẩm & Nhóm khách hàng */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
          <div>
            <h3 style={{ fontSize: '1.08rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Package size={18} color="#10b981" />
              <span>Chính Sách Chiết Khấu Theo Sản Phẩm & Bảng Giá Sỉ (MOQ / VIP)</span>
            </h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 2 }}>
              Điều chỉnh trực tiếp tỷ lệ % chiết khấu và số lượng mua tối thiểu; hệ thống tự động tính lại giá sỉ áp dụng trên Cổng Bán Hàng.
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-action" onClick={fetchAll} disabled={loading}>
            <RefreshCw size={14} />
            <span>Làm mới</span>
          </button>
        </div>

        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Sản Phẩm</th>
                <th>Giá Niêm Yết</th>
                <th>Nhóm Áp Dụng</th>
                <th>SL Tối Thiểu (MOQ)</th>
                <th>Chiết Khấu (%)</th>
                <th>Giá Sỉ Sau Chiết Khấu</th>
                <th>Lưu Thay Đổi</th>
              </tr>
            </thead>
            <tbody>
              {policies.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', color: 'var(--text-dim)', padding: '24px 0' }}>
                    {loading ? 'Đang tải chính sách chiết khấu...' : 'Chưa có chính sách chiết khấu nào.'}
                  </td>
                </tr>
              ) : (
                policies.map((pol) => {
                  const meta = POLICY_LABELS[pol.customer_type] || { label: pol.customer_type, color: '#64748b' }
                  const edit = policyEdits[pol.policy_id] || { discount_pct: 0, min_quantity: 1 }
                  const previewPrice = Math.round((Number(pol.selling_price || 0) * (1 - Number(edit.discount_pct || 0) / 100)) / 100) * 100
                  return (
                    <tr key={pol.policy_id}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{pol.product_name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>{pol.product_code} • {pol.unit}</div>
                      </td>
                      <td style={{ fontWeight: 600 }}>{Number(pol.selling_price || 0).toLocaleString('vi-VN')} ₫</td>
                      <td>
                        <span className="badge" style={{ background: `${meta.color}18`, color: meta.color, border: `1px solid ${meta.color}40` }}>
                          {meta.label}
                        </span>
                      </td>
                      <td>
                        <input
                          type="number"
                          min="1"
                          className="form-input"
                          style={{ width: 90, padding: '6px 10px', fontSize: '0.84rem' }}
                          value={edit.min_quantity}
                          onChange={(e) =>
                            setPolicyEdits((prev) => ({
                              ...prev,
                              [pol.policy_id]: { ...prev[pol.policy_id], min_quantity: e.target.value },
                            }))
                          }
                        />
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <input
                            type="number"
                            min="0"
                            max="80"
                            step="0.5"
                            className="form-input"
                            style={{ width: 90, padding: '6px 10px', fontSize: '0.84rem' }}
                            value={edit.discount_pct}
                            onChange={(e) =>
                              setPolicyEdits((prev) => ({
                                ...prev,
                                [pol.policy_id]: { ...prev[pol.policy_id], discount_pct: e.target.value },
                              }))
                            }
                          />
                          <Percent size={14} color="var(--text-muted)" />
                        </div>
                      </td>
                      <td style={{ fontWeight: 700, color: '#059669' }}>
                        {previewPrice.toLocaleString('vi-VN')} ₫
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-primary btn-action"
                          disabled={savingId === `pol-${pol.policy_id}`}
                          onClick={() => handleSavePolicy(pol)}
                        >
                          <Save size={13} />
                          <span>{savingId === `pol-${pol.policy_id}` ? 'Đang lưu...' : 'Lưu'}</span>
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Khối 2: Chiết khấu riêng từng Đại lý / Đối tác B2B */}
      <div className="card">
        <div style={{ marginBottom: 16 }}>
          <h3 style={{ fontSize: '1.08rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Users size={18} color="#0284c7" />
            <span>Chính Sách Chiết Khấu Riêng Theo Từng Đại Lý B2B</span>
          </h3>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 2 }}>
            Tùy chỉnh mức chiết khấu ưu đãi riêng cho từng đại lý / nhà phân phối trên toàn bộ đơn hàng B2B.
          </p>
        </div>

        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mã Đại Lý</th>
                <th>Tên Đại Lý / Đối Tác</th>
                <th>Phân Loại</th>
                <th>Khu Vực</th>
                <th>Chiết Khấu Riêng (%)</th>
                <th>Cập Nhật</th>
              </tr>
            </thead>
            <tbody>
              {b2bDealers.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', color: 'var(--text-dim)', padding: '24px 0' }}>
                    {loading ? 'Đang tải danh sách đại lý...' : 'Chưa có đại lý B2B nào.'}
                  </td>
                </tr>
              ) : (
                b2bDealers.map((c) => (
                  <tr key={c.customer_id}>
                    <td style={{ fontWeight: 600, color: '#0284c7' }}>{c.customer_code}</td>
                    <td style={{ fontWeight: 700 }}>{c.customer_name}</td>
                    <td>
                      <span className="badge badge-completed">{c.customer_type}</span>
                    </td>
                    <td>{c.region || 'ALL'}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <input
                          type="number"
                          min="0"
                          max="80"
                          step="0.5"
                          className="form-input"
                          style={{ width: 90, padding: '6px 10px', fontSize: '0.84rem' }}
                          value={dealerEdits[c.customer_id] ?? 18}
                          onChange={(e) =>
                            setDealerEdits((prev) => ({
                              ...prev,
                              [c.customer_id]: e.target.value,
                            }))
                          }
                        />
                        <Percent size={14} color="var(--text-muted)" />
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-primary btn-action"
                        disabled={savingId === `cust-${c.customer_id}`}
                        onClick={() => handleSaveDealerDiscount(c)}
                      >
                        <Save size={13} />
                        <span>{savingId === `cust-${c.customer_id}` ? 'Đang lưu...' : 'Lưu'}</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
