import React, { useEffect, useState, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  DollarSign,
  Package,
  Feather,
  Factory,
  TrendingUp,
  Sparkles,
  Zap,
  Calendar,
  CheckCircle2,
  Workflow,
  FileSpreadsheet,
  Download,
  Search,
  Filter,
  RotateCcw,
  AlertTriangle,
  ShieldAlert,
  ArrowUpRight,
  TrendingDown,
  Printer,
} from 'lucide-react'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts'
import { api } from '../services/api'
import AutomationAndTaxCenterModal from '../components/AutomationAndTaxCenterModal'
import { exportForecastPdfReport } from '../utils/exportForecastPdf'

const DEFAULT_FORECAST_12M = [
  { month: 'T1', month_name: 'Tháng 1 (Sau Tết)', revenue: 420, cogs: 245, net_profit: 120, gross_margin_pct: 41.7, raw_nest_price_k: 26.5 },
  { month: 'T2', month_name: 'Tháng 2 (Xả Kho)', revenue: 360, cogs: 215, net_profit: 95, gross_margin_pct: 40.3, raw_nest_price_k: 25.0 },
  { month: 'T3', month_name: 'Tháng 3 (Ổn Định)', revenue: 390, cogs: 225, net_profit: 113, gross_margin_pct: 42.3, raw_nest_price_k: 24.0 },
  { month: 'T4', month_name: 'Tháng 4 (Chuyển Mùa)', revenue: 410, cogs: 232, net_profit: 125, gross_margin_pct: 43.4, raw_nest_price_k: 22.8 },
  { month: 'T5', month_name: 'Tháng 5 (Đáy Giá NVL)', revenue: 435, cogs: 218, net_profit: 163, gross_margin_pct: 49.9, raw_nest_price_k: 20.5 },
  { month: 'T6', month_name: 'Tháng 6 (Tích Trữ Yến)', revenue: 460, cogs: 225, net_profit: 180, gross_margin_pct: 51.1, raw_nest_price_k: 19.8 },
  { month: 'T7', month_name: 'Tháng 7 (Tích Trữ Đợt 2)', revenue: 480, cogs: 238, net_profit: 186, gross_margin_pct: 50.4, raw_nest_price_k: 20.2 },
  { month: 'T8', month_name: 'Tháng 8 (Đón Trung Thu)', revenue: 590, cogs: 310, net_profit: 215, gross_margin_pct: 47.5, raw_nest_price_k: 24.5 },
  { month: 'T9', month_name: 'Tháng 9 (Cao Điểm Biếu)', revenue: 680, cogs: 355, net_profit: 255, gross_margin_pct: 47.8, raw_nest_price_k: 25.8 },
  { month: 'T10', month_name: 'Tháng 10 (Chuẩn Bị Tết)', revenue: 640, cogs: 335, net_profit: 237, gross_margin_pct: 47.7, raw_nest_price_k: 26.8 },
  { month: 'T11', month_name: 'Tháng 11 (Bùng Nổ Cuối Năm)', revenue: 950, cogs: 465, net_profit: 400, gross_margin_pct: 51.1, raw_nest_price_k: 28.5 },
  { month: 'T12', month_name: 'Tháng 12 (Đỉnh Cận Tết)', revenue: 1280, cogs: 610, net_profit: 572, gross_margin_pct: 52.3, raw_nest_price_k: 29.8 },
]

const DEFAULT_PHASES = [
  {
    phase_code: 'ACCUMULATE_MAY_JUL',
    badge: '🟢 Giai đoạn Tích trữ (Tháng 5 - 7)',
    color: '#10b981',
    months: 'Tháng 5 – Tháng 7',
    market_signal: 'Giá Tổ yến thô chạm đáy mùa thu hoạch (~19,800 - 20,500 ₫/gram, thấp hơn 22% so với cuối năm).',
    ai_recommendation:
      'Tăng cường thu mua dự trữ Tổ yến thô giá đáy và đẩy mạnh sản xuất trước dòng Yến Lọ 70ml & Yến Lon 190ml có hạn sử dụng dài (12-24 tháng).',
    expected_impact: 'Tiết kiệm ~185 Triệu VNĐ chi phí vốn NVL, nâng biên lợi nhuận gộp lên >50%.',
    action_label: '⚡ Kích hoạt Thu Mua Tích Trữ NVL Giá Đáy',
  },
  {
    phase_code: 'ACCELERATE_AUG_OCT',
    badge: '🟡 Giai đoạn Tăng tốc (Tháng 8 - 10)',
    color: '#f59e0b',
    months: 'Tháng 8 – Tháng 10',
    market_signal: 'Nhu cầu quà biếu doanh nghiệp dịp Tết Trung Thu tăng +165%, chuẩn bị nguồn hàng cho vụ Tết.',
    ai_recommendation:
      'Khởi tạo Lệnh sản xuất PO công suất cao cho dòng Yến Chai Nguyên Chất 300ml & Yến Lọ Chưng Đường Phèn phục vụ kênh Đại lý B2B.',
    expected_impact: 'Đáp ứng 100% đơn sỉ B2B, doanh thu tăng vọt lên 640 - 680 Triệu VNĐ/tháng.',
    action_label: '⚡ Lập Lệnh Sản Xuất Tăng Tốc Đón Trung Thu',
  },
  {
    phase_code: 'HARVEST_NOV_DEC',
    badge: '🔴 Giai đoạn Thu hoạch Doanh thu đỉnh cao (Tháng 11 - 12 & cận Tết)',
    color: '#f43f5e',
    months: 'Tháng 11 – Tháng 12',
    market_signal: 'Nhu cầu tiêu thụ & quà Tết tăng 250% - 300%, giá NVL ngoài thị trường đạt đỉnh 29,800 ₫/g.',
    ai_recommendation:
      'Xuất bán tối đa tồn kho thành phẩm đã sản xuất từ nguồn NVL giá rẻ mùa hè; đẩy mạnh chiến dịch Quà Tết Toàn Quốc.',
    expected_impact: 'Đạt đỉnh doanh thu 1.28 Tỷ VNĐ/tháng, lợi nhuận ròng đạt 572 Triệu VNĐ (Biên gộp 52.3%).',
    action_label: '⚡ Kích Hoạt Chiến Dịch Cao Điểm Mùa Lễ Tết',
  },
  {
    phase_code: 'CLEARANCE_JAN_FEB',
    badge: '🔵 Giai đoạn Xả hàng tồn kho (Tháng 1 - 2)',
    color: '#38bdf8',
    months: 'Tháng 1 – Tháng 2',
    market_signal: 'Sức mua chững lại sau Tết, một số lô thành phẩm bắt đầu bước vào ngưỡng cận date.',
    ai_recommendation:
      'Kích hoạt Flash Sale giảm giá 25-28% các lô tồn sau Tết trên Storefront để thu hồi dòng tiền nhanh và tránh cận date.',
    expected_impact: 'Thu hồi 360 - 420 Triệu VNĐ tiền mặt, giảm tỷ lệ hủy hàng cận date về 0%.',
    action_label: '⚡ Bật Flash Sale Xả Kho Thu Hồi Vốn',
  },
]

export default function Dashboard({ addToast }) {
  const [stats, setStats] = useState({
    monthly_revenue: 485000000,
    net_profit: 130950000,
    revenue_growth_pct: 12.5,
    profit_growth_pct: 8.5,
    pending_orders_count: 0,
    shortage_orders_count: 0,
    finished_goods_value: 0,
    low_stock_products_count: 0,
    finished_goods_count: 1250,
    raw_bird_nest_stock: 4500,
    active_production_orders: 2,
    last_updated: new Date().toLocaleDateString('vi-VN'),
    recent_6m_revenue_profit: [],
    inventory_share_breakdown: [],
    inventory_balance_status: 'Tồn kho ổn định',
    inventory_ai_comment: 'Trạng thái đang ổn định, không cần thay đổi.',
    database_engine: 'POSTGRESQL',
  })
  const [forecastData, setForecastData] = useState(DEFAULT_FORECAST_12M)
  const [strategicPhases, setStrategicPhases] = useState(DEFAULT_PHASES)
  const [forecastSummary, setForecastSummary] = useState({
    annual_projected_revenue_m: 7095,
    annual_projected_profit_m: 2661,
    average_gross_margin_pct: 47.1,
  })
  const [executingPhase, setExecutingPhase] = useState(null)
  const [centerModalOpen, setCenterModalOpen] = useState(false)
  const [centerModalTab, setCenterModalTab] = useState('TAX_EXCEL')
  const [syncingEtl, setSyncingEtl] = useState(false)

  // GD_06: Bộ lọc Ngày/Tháng cho doanh thu & chỉ số
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  // GD_07: Bảng Theo dõi Lợi nhuận & Công nợ Khách Hàng
  const [customerFinancials, setCustomerFinancials] = useState([])
  const [customerFinSearch, setCustomerFinSearch] = useState('')

  // GD_09: Bảng AI Dự Báo Nhu Cầu & Tồn Kho 30 Ngày
  const [stockDemandForecast, setStockDemandForecast] = useState([])
  const [forecastModelInfo, setForecastModelInfo] = useState(null)
  const [retrainingModel, setRetrainingModel] = useState(false)
  const [selectedDealerModal, setSelectedDealerModal] = useState(null)
  const dealerSectionRef = useRef(null)

  const handleSyncN8nEtl = async () => {
    try {
      setSyncingEtl(true)
      const res = api.triggerN8nWorkflow
        ? await api.triggerN8nWorkflow('01_etl_star_schema')
        : { message: 'Đã đồng bộ Data Warehouse qua n8n!' }
      addToast && addToast(res.message || 'Đồng bộ Data Warehouse thành công!', 'success')
      fetchDashboardData()
    } catch (err) {
      addToast && addToast(err.message || 'Lỗi đồng bộ ETL', 'error')
    } finally {
      setSyncingEtl(false)
    }
  }

  const fetchDashboardData = (filterStart = startDate, filterEnd = endDate) => {
    api
      .getDashboardStats(filterStart, filterEnd)
      .then((data) => setStats(data))
      .catch((err) => console.error('Error fetching dashboard stats:', err))

    if (api.getProfitForecast) {
      api
        .getProfitForecast()
        .then((res) => {
          if (res.monthly_forecast) setForecastData(res.monthly_forecast)
          if (res.strategic_phases) setStrategicPhases(res.strategic_phases)
          if (res.summary) setForecastSummary(res.summary)
        })
        .catch(() => {})
    }

    // GD_07: Lợi nhuận & Công nợ khách hàng (đồng bộ theo bộ lọc ngày)
    if (api.getCustomerFinancials) {
      api
        .getCustomerFinancials(filterStart, filterEnd)
        .then((res) => setCustomerFinancials(res.data || []))
        .catch(() => {})
    }

    // GD_09: Dự báo nhu cầu 30 ngày & cảnh báo tồn kho
    if (api.getStockDemandForecast) {
      api
        .getStockDemandForecast()
        .then((res) => {
          setStockDemandForecast(res.data || [])
          setForecastModelInfo(res.model_info || null)
        })
        .catch(() => {})
    }
  }

  useEffect(() => {
    fetchDashboardData()
  }, [])

  const handleApplyDateFilter = (e) => {
    e.preventDefault()
    if (startDate && endDate && startDate > endDate) {
      addToast && addToast('Ngày bắt đầu không được lớn hơn ngày kết thúc!', 'error')
      return
    }
    fetchDashboardData(startDate, endDate)
    addToast && addToast(`Đã lọc dữ liệu từ ${startDate || 'đầu kỳ'} đến ${endDate || 'hiện tại'}`, 'info')
  }

  const handleResetDateFilter = () => {
    setStartDate('')
    setEndDate('')
    fetchDashboardData('', '')
  }

  const handleMonthBarClick = (barData) => {
    const label = String(barData?.payload?.month || barData?.month || barData?.activeLabel || '')
    const match = label.match(/T(\d{1,2})(?:\/(\d{4}))?/i)
    if (!match) return
    const mNum = Number(match[1])
    const yNum = Number(match[2] || new Date().getFullYear())
    if (!mNum || mNum < 1 || mNum > 12) return
    const lastDay = new Date(yNum, mNum, 0).getDate()
    const mStr = String(mNum).padStart(2, '0')
    const start = `${yNum}-${mStr}-01`
    const end = `${yNum}-${mStr}-${String(lastDay).padStart(2, '0')}`
    setStartDate(start)
    setEndDate(end)
    fetchDashboardData(start, end)
    addToast && addToast(`Đang xem doanh thu & đơn hàng theo đại lý Tháng ${mNum}/${yNum} (${start} → ${end})`, 'info')
    setTimeout(() => {
      dealerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 150)
  }

  const handleOpenDealerOrders = async (cf) => {
    setSelectedDealerModal({
      customer_id: cf.customer_id,
      customer_code: cf.customer_code,
      customer_name: cf.customer_name,
      orders: [],
      loading: true,
    })
    try {
      const res = await api.getSalesOrders({
        customer_id: cf.customer_id,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
      })
      setSelectedDealerModal((prev) =>
        prev ? { ...prev, orders: res?.data || [], loading: false } : null
      )
    } catch {
      setSelectedDealerModal((prev) => (prev ? { ...prev, orders: [], loading: false } : null))
    }
  }

  const handleRetrainForecastModel = async () => {
    if (!api.retrainDemandForecast) return
    setRetrainingModel(true)
    try {
      const res = await api.retrainDemandForecast()
      if (res.model_info) setForecastModelInfo(res.model_info)
      addToast && addToast(res.message || 'Đã huấn luyện lại mô hình dự báo ML!', 'success')
      fetchDashboardData()
    } catch (err) {
      addToast && addToast(err.message || 'Lỗi huấn luyện mô hình dự báo', 'error')
    } finally {
      setRetrainingModel(false)
    }
  }

  const handleExecuteStrategy = async (phaseCode) => {
    setExecutingPhase(phaseCode)
    try {
      const res = api.executeAIStrategy
        ? await api.executeAIStrategy(phaseCode)
        : { message: 'Đã kích hoạt chiến lược AI thành công!' }
      addToast && addToast(res.message, 'success')
      fetchDashboardData()
    } catch (err) {
      addToast && addToast(err.message, 'error')
    } finally {
      setExecutingPhase(null)
    }
  }

  const nowObj = new Date()
  const currentMonthNum = nowObj.getMonth() + 1
  const currentYearNum = nowObj.getFullYear()
  const recent6mData =
    stats.recent_6m_revenue_profit && stats.recent_6m_revenue_profit.length > 0
      ? stats.recent_6m_revenue_profit
      : forecastData.slice(0, 6).map((m) => ({
          month: m.month,
          revenue: m.revenue,
          net_profit: m.net_profit,
        }))

  const inventoryShareList =
    stats.inventory_share_breakdown && stats.inventory_share_breakdown.length > 0
      ? stats.inventory_share_breakdown
      : [
          { product_id: 1, product_name: 'Yến Lọ Chưng 70ml', unit: 'Lọ', quantity_in_stock: 0, share_pct: 30, color: '#0ea5e9' },
          { product_id: 2, product_name: 'Yến Chai 150ml', unit: 'Chai', quantity_in_stock: 0, share_pct: 25, color: '#f97316' },
          { product_id: 3, product_name: 'Yến Lon 190ml', unit: 'Lon', quantity_in_stock: 0, share_pct: 20, color: '#10b981' },
          { product_id: 4, product_name: 'Cháo Yến 50g', unit: 'Gói', quantity_in_stock: 0, share_pct: 15, color: '#eab308' },
          { product_id: 5, product_name: 'Cà Phê Phin Giấy', unit: 'Hộp', quantity_in_stock: 0, share_pct: 10, color: '#a855f7' },
        ]

  // Lọc bảng GD_07
  const filteredCustomerFin = customerFinancials.filter((c) => {
    const q = customerFinSearch.toLowerCase().trim()
    if (!q) return true
    return (
      (c.customer_name && c.customer_name.toLowerCase().includes(q)) ||
      (c.customer_code && c.customer_code.toLowerCase().includes(q))
    )
  })

  return (
    <div>
      {/* Version 1.5.0 Quick Action Bar: n8n ETL Sync & Tax/Excel Reporting */}
      <div
        style={{
          background: 'var(--bg-card)',
          border: '1px solid rgba(16, 185, 129, 0.35)',
          borderRadius: 'var(--radius-md)',
          padding: '12px 18px',
          marginBottom: 20,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Workflow size={20} color="#10b981" />
          <div style={{ fontSize: '0.84rem' }}>
            <strong style={{ color: 'var(--text-main)' }}>Trung Tâm Điều Phối Dữ Liệu BI, Báo Cáo Thuế & n8n Automation:</strong>{' '}
            <span style={{ color: 'var(--text-muted)' }}>
              Đồng bộ tức thời Star Schema DW qua n8n & Xuất hồ sơ kế toán chống thất thoát (.xlsx 4 Sheet).
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            disabled={syncingEtl}
            onClick={handleSyncN8nEtl}
            className="btn btn-primary"
            style={{ fontSize: '0.78rem', padding: '7px 13px', display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <Workflow size={14} />
            <span>{syncingEtl ? 'Đang đồng bộ n8n...' : 'Đồng bộ Data Warehouse (n8n ETL)'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setCenterModalTab('TAX_EXCEL')
              setCenterModalOpen(true)
            }}
            className="btn btn-outline"
            style={{
              fontSize: '0.78rem',
              padding: '7px 13px',
              borderColor: 'rgba(56, 189, 248, 0.45)',
              color: '#38bdf8',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <FileSpreadsheet size={14} />
            <span>Trung Tâm Báo Cáo Thuế & Import Excel</span>
          </button>
        </div>
      </div>

      {/* Tiêu đề kỳ hiện tại, thời gian cập nhật & Bộ lọc ngày tháng (GD_06) */}
      <div
        className="card"
        style={{
          marginBottom: 20,
          padding: '14px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          border: '1px solid rgba(56, 189, 248, 0.25)',
        }}
      >
        <div>
          <div style={{ fontWeight: 800, fontSize: '1.02rem', color: '#f8fafc' }}>
            {stats.filter_applied
              ? `Tổng quan doanh nghiệp (${stats.filter_start || 'Đầu kỳ'} → ${stats.filter_end || 'Hiện tại'})`
              : `Tháng ${currentMonthNum} / ${currentYearNum} - Tổng quan doanh nghiệp`}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#38bdf8', marginTop: 3 }}>
            Thời gian cập nhật gần nhất: <strong>{stats.last_updated || `${nowObj.toLocaleDateString('vi-VN')}`}</strong>
          </div>
        </div>

        <form onSubmit={handleApplyDateFilter} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem' }}>
            <span style={{ color: '#cbd5e1' }}>Từ ngày:</span>
            <input
              type="date"
              className="form-input"
              style={{ width: 140, padding: '4px 8px', fontSize: '0.8rem' }}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem' }}>
            <span style={{ color: '#cbd5e1' }}>Đến ngày:</span>
            <input
              type="date"
              className="form-input"
              style={{ width: 140, padding: '4px 8px', fontSize: '0.8rem' }}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-action" style={{ padding: '6px 14px', fontSize: '0.8rem' }}>
            <Filter size={13} />
            <span>Lọc Dữ Liệu</span>
          </button>

          {(startDate || endDate) && (
            <button
              type="button"
              className="btn btn-secondary btn-action"
              style={{ padding: '6px 12px', fontSize: '0.8rem' }}
              onClick={handleResetDateFilter}
            >
              <RotateCcw size={13} />
              <span>Đặt Lại</span>
            </button>
          )}
        </form>
      </div>

      {/* KPI Cards Grid 2x2 theo đúng thiết kế */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 18, marginBottom: 24 }}>
        <div className="card stat-card" style={{ borderLeft: '4px solid #10b981' }}>
          <div className="stat-icon-wrapper">
            <DollarSign size={24} />
          </div>
          <div>
            <div className="stat-label">
              {stats.filter_applied || startDate || endDate ? 'Doanh thu theo thời gian lọc' : `Doanh thu tháng ${currentMonthNum}`}
            </div>
            <div className="stat-value" style={{ color: '#10b981' }}>
              {Number(stats.monthly_revenue || 0).toLocaleString('vi-VN')} ₫
            </div>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 4, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span>{Number(stats.completed_orders_count ?? 0)} đơn hoàn tất • TB/đơn: {Number(stats.avg_order_value ?? 0).toLocaleString('vi-VN')} ₫</span>
              <Link
                to={`/sales?month=${(startDate || endDate || `${currentYearNum}-${String(currentMonthNum).padStart(2, '0')}`).slice(0, 7)}`}
                style={{ color: '#0284c7', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 2 }}
              >
                <span>Xem DS đơn hàng</span>
                <ArrowUpRight size={13} />
              </Link>
            </div>
          </div>
        </div>

        <div className="card stat-card" style={{ borderLeft: '4px solid #38bdf8' }}>
          <div className="stat-icon-wrapper blue">
            <TrendingUp size={24} />
          </div>
          <div>
            <div className="stat-label">Lợi nhuận ròng</div>
            <div className="stat-value">
              {Number(stats.net_profit ?? Math.round((stats.monthly_revenue || 0) * 0.27)).toLocaleString('vi-VN')} ₫
            </div>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 4, fontWeight: 600 }}>
              Giá vốn & VH (~73%): {Number(stats.estimated_cogs_opex ?? Math.round((stats.monthly_revenue || 0) * 0.73)).toLocaleString('vi-VN')} ₫ • Biên LN: {stats.net_margin_pct ?? 27}%
            </div>
          </div>
        </div>

        <div className="card stat-card" style={{ borderLeft: '4px solid #f59e0b' }}>
          <div className="stat-icon-wrapper purple">
            <Factory size={24} />
          </div>
          <div>
            <div className="stat-label">Đơn hàng cần xử lý</div>
            <div className="stat-value">
              {Number(stats.pending_orders_count ?? 0).toLocaleString('vi-VN')}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: 4, fontWeight: 600 }}>
              {Number(stats.shortage_orders_count ?? 0)} đơn hàng cần sản xuất bổ sung
            </div>
          </div>
        </div>

        <div className="card stat-card" style={{ borderLeft: '4px solid #f43f5e' }}>
          <div className="stat-icon-wrapper amber">
            <Package size={24} />
          </div>
          <div>
            <div className="stat-label">Giá trị thành phẩm tồn kho</div>
            <div className="stat-value">
              {Number(stats.finished_goods_value ?? 0).toLocaleString('vi-VN')} ₫
            </div>
            <div style={{ fontSize: '0.78rem', color: '#f43f5e', marginTop: 4, fontWeight: 700 }}>
              {Number(stats.low_stock_products_count ?? 0)} mặt hàng sắp hết
            </div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 2, fontWeight: 600 }}>
              Tổng tồn: {Number(stats.finished_goods_count ?? 0).toLocaleString('vi-VN')} đv • Thu hồi nợ: {stats.debt_collection_rate_pct ?? 100}%
            </div>
          </div>
        </div>
      </div>

      {/* BIỂU ĐỒ CỘT DOANH THU VÀ LỢI NHUẬN RÒNG 6 THÁNG GẦN NHẤT */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h3 style={{ fontSize: '1.08rem', fontWeight: 800 }}>
              Biểu đồ doanh thu và lợi nhuận ròng trong vòng 6 tháng gần nhất
            </h3>
            <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: 2 }}>
              So sánh trực quan doanh thu bán hàng và lợi nhuận ròng hàng tháng (Đơn vị: Triệu VNĐ • Bấm vào cột tháng để xem chi tiết tháng đó)
            </p>
          </div>
          <TrendingUp size={20} color="#0ea5e9" />
        </div>
        <div style={{ height: 280, width: '100%' }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={recent6mData} barGap={6} onClick={handleMonthBarClick}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.45} />
              <XAxis dataKey="month" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" />
              <Tooltip
                contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: 8, color: '#fff' }}
                formatter={(val, name) => [`${Number(val).toLocaleString('vi-VN')} Tr.₫`, name]}
              />
              <Legend />
              <Bar dataKey="revenue" name="Doanh thu (Tr.₫)" fill="#0ea5e9" radius={[6, 6, 0, 0]} cursor="pointer" onClick={handleMonthBarClick} />
              <Bar dataKey="net_profit" name="Lợi nhuận ròng (Tr.₫)" fill="#10b981" radius={[6, 6, 0, 0]} cursor="pointer" onClick={handleMonthBarClick} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* KHỐI 2 CỘT: TỶ LỆ CÁC THÀNH PHẨM TRONG KHO + BẢNG SỐ LIỆU & NHẬN XÉT AI */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 22, marginBottom: 24 }}>
        <div className="card">
          <div style={{ marginBottom: 12 }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800 }}>Tỷ lệ các thành phẩm trong kho</h3>
            <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: 2 }}>
              Biểu đồ hình tròn thể hiện phần trăm các thành phẩm tồn kho thực tế
            </p>
          </div>
          <div style={{ height: 280, width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={inventoryShareList}
                  cx="50%"
                  cy="50%"
                  outerRadius={95}
                  dataKey="share_pct"
                  nameKey="product_name"
                  label={({ value }) => `${value}%`}
                >
                  {inventoryShareList.map((entry, index) => (
                    <Cell key={`fg-pie-${entry.product_id || index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', borderRadius: 8, color: '#fff' }}
                  formatter={(val) => [`${val}%`, 'Tỷ trọng']}
                />
                <Legend formatter={(value) => <span style={{ color: '#cbd5e1', fontSize: '0.78rem' }}>{value}</span>} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
          <div>
            <div style={{ marginBottom: 12 }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 800 }}>Bảng số liệu thành phẩm (đơn vị)</h3>
              <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: 2 }}>
                Chi tiết số lượng tồn kho và tỷ trọng từng mặt hàng thành phẩm
              </p>
            </div>

            <div className="data-table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Mặt hàng thành phẩm</th>
                    <th>Số lượng tồn kho</th>
                    <th>Tỷ trọng</th>
                  </tr>
                </thead>
                <tbody>
                  {inventoryShareList.map((row) => (
                    <tr key={row.product_id || row.product_name}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                          <span style={{ width: 10, height: 10, borderRadius: 3, background: row.color, display: 'inline-block', flexShrink: 0 }} />
                          <span>{row.product_name}</span>
                        </div>
                      </td>
                      <td style={{ fontWeight: 700, color: '#38bdf8' }}>
                        {Number(row.quantity_in_stock || 0).toLocaleString('vi-VN')} {row.unit}
                      </td>
                      <td style={{ fontWeight: 700 }}>{row.share_pct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid rgba(16, 185, 129, 0.35)', color: 'var(--text-main)', fontSize: '0.83rem', lineHeight: 1.55 }}>
            <div>
              <strong style={{ color: '#d97706' }}>Nhận xét:</strong>{' '}
              <span style={{ fontWeight: 600 }}>{stats.inventory_balance_status || 'Tồn kho ổn định'}</span>
            </div>
            <div style={{ marginTop: 4 }}>
              <strong style={{ color: '#059669' }}>Nhận xét của AI:</strong>{' '}
              <span style={{ color: 'var(--text-muted)' }}>{stats.inventory_ai_comment || 'Trạng thái đang ổn định, không cần thay đổi.'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* GD_09: BẢNG AI PHÂN TÍCH DỰ BÁO NHU CẦU & CẢNH BÁO TỒN KHO 30 NGÀY */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h3 style={{ fontSize: '1.08rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={18} color="#10b981" />
              <span>AI Phân Tích Dự Báo Nhu Cầu Tiêu Thụ & Cảnh Báo Tồn Kho 30 Ngày (GD_09, QLK_11)</span>
            </h3>
            <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: 2 }}>
              Dự báo nhu cầu 30 ngày tới đối chiếu với tồn kho thực tế; đánh dấu màu Đỏ/Vàng/Xanh nổi bật giúp Giám Đốc và Thủ Kho nắm bắt kịp thời.
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() =>
                exportForecastPdfReport({
                  items: stockDemandForecast,
                  modelInfo: forecastModelInfo,
                  roleTitle: 'Ban Giám Đốc (Executive BI)',
                  stats,
                })
              }
              className="btn btn-primary"
              style={{ fontSize: '0.78rem', padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <Printer size={13} />
              <span>Xuất PDF Dự Báo AI</span>
            </button>
            <button
              type="button"
              onClick={handleRetrainForecastModel}
              disabled={retrainingModel}
              className="btn btn-outline"
              style={{ fontSize: '0.78rem', borderColor: '#38bdf8', color: '#38bdf8' }}
            >
              <RotateCcw size={13} />
              <span>{retrainingModel ? 'Đang huấn luyện...' : 'Huấn luyện lại ML'}</span>
            </button>
            <Link to="/production" className="btn btn-outline" style={{ fontSize: '0.78rem', borderColor: '#10b981', color: '#34d399' }}>
              <span>Chuyển Sang Kế Hoạch PO</span>
              <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>

        {forecastModelInfo && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 12,
              alignItems: 'center',
              padding: '9px 14px',
              marginBottom: 14,
              borderRadius: 8,
              background: 'var(--bg-elevated)',
              border: '1px solid rgba(14, 165, 233, 0.35)',
              fontSize: '0.78rem',
              color: 'var(--text-main)',
            }}
          >
            <span>
              <strong style={{ color: '#0284c7' }}>Mô hình ML:</strong> {forecastModelInfo.best_model} ({forecastModelInfo.framework})
            </span>
            <span>
              <strong style={{ color: '#059669' }}>MAE:</strong> {Number(forecastModelInfo.metrics?.mae ?? 0).toLocaleString('vi-VN')}
            </span>
            <span>
              <strong style={{ color: '#059669' }}>RMSE:</strong> {Number(forecastModelInfo.metrics?.rmse ?? 0).toLocaleString('vi-VN')}
            </span>
            <span>
              <strong style={{ color: '#d97706' }}>MAPE:</strong> {forecastModelInfo.metrics?.mape_pct ?? 0}%
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              Dữ liệu: {forecastModelInfo.data_source?.total_days} ngày ({forecastModelInfo.data_source?.date_range})
            </span>
          </div>
        )}

        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Sản Phẩm</th>
                <th>Tồn Kho Thực Tế</th>
                <th>Nhu Cầu Dự Báo 30 Ngày (AI)</th>
                <th>Chênh Lệch Dư / Thiếu</th>
                <th>Số Ngày Tồn An Toàn</th>
                <th>Mức Độ Cảnh Báo AI</th>
                <th>Hành Động Đề Xuất</th>
              </tr>
            </thead>
            <tbody>
              {stockDemandForecast.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', color: '#94a3b8', padding: '24px 0' }}>
                    Đang tính toán mô hình dự báo AI...
                  </td>
                </tr>
              ) : (
                stockDemandForecast.map((item) => {
                  const isRed = (item.alert_level || item.status) === 'CRITICAL_SHORTAGE'
                  const isYellow = (item.alert_level || item.status) === 'WARNING_LOW' || item.status === 'LOW_STOCK'
                  const demand30d = Number(item.projected_demand_30d ?? item.forecast_demand_30d ?? 0)
                  const gapQty = Number(item.gap_quantity ?? item.difference ?? 0)
                  const unitLabel = item.unit || 'Đơn vị'
                  return (
                    <tr key={item.product_id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{item.product_name}</div>
                        <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Mã: {item.product_code}</div>
                      </td>
                      <td style={{ fontWeight: 700, color: '#f8fafc' }}>
                        {Number(item.current_stock ?? 0).toLocaleString('vi-VN')} {unitLabel}
                      </td>
                      <td style={{ fontWeight: 700, color: '#38bdf8' }}>
                        <div>{demand30d.toLocaleString('vi-VN')} {unitLabel}</div>
                        {item.prediction_source && (
                          <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 500 }}>
                            {item.prediction_source === 'HEURISTIC_FALLBACK' ? 'Heuristic Fallback' : item.prediction_source.replace('ML_', 'ML: ')}
                          </div>
                        )}
                      </td>
                      <td style={{ fontWeight: 700, color: gapQty < 0 ? '#f43f5e' : '#10b981' }}>
                        {gapQty > 0 ? `+${gapQty.toLocaleString('vi-VN')}` : gapQty.toLocaleString('vi-VN')} {unitLabel}
                      </td>
                      <td style={{ fontWeight: 600, color: item.days_of_supply < 15 ? '#f43f5e' : '#cbd5e1' }}>
                        <div>{item.days_of_supply} ngày</div>
                        {(item.safety_stock !== undefined || item.reorder_point !== undefined) && (
                          <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 500 }}>
                            SS: {Number(item.safety_stock ?? 0).toLocaleString('vi-VN')} | ROP: {Number(item.reorder_point ?? 0).toLocaleString('vi-VN')}
                          </div>
                        )}
                      </td>
                      <td>
                        {isRed ? (
                          <span
                            className="badge"
                            style={{
                              background: 'rgba(244,63,94,0.18)',
                              color: '#f43f5e',
                              border: '1px solid rgba(244,63,94,0.4)',
                              fontWeight: 700,
                            }}
                          >
                            <AlertTriangle size={12} /> 🔴 Thiếu Hàng Trầm Trọng
                          </span>
                        ) : isYellow ? (
                          <span
                            className="badge"
                            style={{
                              background: 'rgba(245,158,11,0.18)',
                              color: '#f59e0b',
                              border: '1px solid rgba(245,158,11,0.4)',
                              fontWeight: 700,
                            }}
                          >
                            <AlertTriangle size={12} /> 🟡 Tồn Kho Cận Ngưỡng
                          </span>
                        ) : item.status === 'OVERSTOCK' ? (
                          <span
                            className="badge"
                            style={{
                              background: 'rgba(56,189,248,0.18)',
                              color: '#38bdf8',
                              border: '1px solid rgba(56,189,248,0.4)',
                              fontWeight: 700,
                            }}
                          >
                            🔵 Dư Thừa Tồn Kho
                          </span>
                        ) : (
                          <span className="badge badge-completed" style={{ fontWeight: 700 }}>
                            <CheckCircle2 size={12} /> 🟢 Đủ Hàng An Toàn
                          </span>
                        )}
                      </td>
                      <td>
                        {isRed || isYellow ? (
                          <Link
                            to="/production"
                            className="btn btn-primary btn-action"
                            style={{ padding: '4px 10px', fontSize: '0.76rem', textDecoration: 'none' }}
                          >
                            <Factory size={13} />
                            <span>Khởi Tạo Lệnh SX</span>
                          </Link>
                        ) : (
                          <span style={{ fontSize: '0.78rem', color: '#10b981' }}>✓ Tồn tối ưu</span>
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

      {/* GD_07: BẢNG THEO DÕI LỢI NHUẬN GỘP & CÔNG NỢ TỪNG KHÁCH HÀNG / ĐẠI LÝ */}
      <div className="card" ref={dealerSectionRef} style={{ marginBottom: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h3 style={{ fontSize: '1.08rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <DollarSign size={18} color="#f59e0b" />
              <span>Báo Cáo Lợi Nhuận Gộp & Bảng Theo Dõi Công Nợ Từng Khách Hàng (GD_07)</span>
              {(startDate || endDate) && (
                <span className="badge badge-progress" style={{ fontSize: '0.72rem' }}>
                  Đang lọc: {startDate || '...'} – {endDate || '...'}
                </span>
              )}
            </h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>
              Phản ánh đúng chênh lệch Doanh thu - Chi phí vốn NVL; bấm vào từng đại lý để xem danh sách đơn hàng chi tiết trong kỳ.
            </p>
          </div>

          {/* Ô tìm kiếm tức thì theo tên / mã khách hàng (GD_07) */}
          <div style={{ position: 'relative', width: 280 }}>
            <Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: '#64748b' }} />
            <input
              type="text"
              className="form-input"
              style={{ paddingLeft: 32, fontSize: '0.82rem' }}
              placeholder="Tìm theo tên đại lý, mã KH..."
              value={customerFinSearch}
              onChange={(e) => setCustomerFinSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mã Đại Lý</th>
                <th>Tên Khách Hàng / Đại Lý</th>
                <th>Tổng Doanh Số</th>
                <th>Giá Vốn COGS</th>
                <th>Lợi Nhuận Gộp</th>
                <th>Biên LN Gộp</th>
                <th>Đã Thanh Toán</th>
                <th>Công Nợ Còn Nợ</th>
                <th>Hạn Mức Tín Dụng</th>
                <th>Rủi Ro Công Nợ</th>
              </tr>
            </thead>
            <tbody>
              {filteredCustomerFin.length === 0 ? (
                <tr>
                  <td colSpan="10" style={{ textAlign: 'center', color: '#94a3b8', padding: '24px 0' }}>
                    Chưa có số liệu tài chính khách hàng hoặc không tìm thấy kết quả.
                  </td>
                </tr>
              ) : (
                filteredCustomerFin.map((cf) => {
                  const isHighRisk = cf.risk_level === 'HIGH' || cf.risk_level === 'OVERDUE' || cf.debt_status === 'DANGER'
                  const totalSales = Number(cf.total_sales ?? cf.total_revenue ?? 0)
                  const totalCogs = Number(cf.total_cogs ?? cf.estimated_cogs ?? 0)
                  const grossProfit = Number(cf.gross_profit ?? 0)
                  const marginPct = Number(cf.gross_margin_pct ?? cf.margin_pct ?? 0)
                  const paidAmt = Number(cf.paid_amount ?? 0)
                  return (
                    <tr
                      key={cf.customer_id}
                      onClick={() => handleOpenDealerOrders(cf)}
                      style={{ cursor: 'pointer' }}
                      title={`Bấm để xem danh sách đơn hàng của ${cf.customer_name}`}
                    >
                      <td style={{ fontWeight: 700, color: '#0284c7' }}>{cf.customer_code}</td>
                      <td style={{ fontWeight: 600 }}>
                        <div>{cf.customer_name}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--primary)', fontWeight: 600 }}>Bấm để xem đơn hàng →</div>
                      </td>
                      <td style={{ fontWeight: 700, color: '#f8fafc' }}>
                        {totalSales.toLocaleString('vi-VN')} ₫
                      </td>
                      <td style={{ color: '#cbd5e1' }}>
                        {totalCogs.toLocaleString('vi-VN')} ₫
                      </td>
                      <td style={{ fontWeight: 700, color: '#10b981' }}>
                        {grossProfit.toLocaleString('vi-VN')} ₫
                      </td>
                      <td style={{ fontWeight: 600, color: '#38bdf8' }}>
                        {marginPct}%
                      </td>
                      <td style={{ color: '#94a3b8' }}>
                        {paidAmt.toLocaleString('vi-VN')} ₫
                      </td>
                      <td style={{ fontWeight: 700, color: cf.current_debt > 0 ? '#f59e0b' : '#10b981' }}>
                        {Number(cf.current_debt).toLocaleString('vi-VN')} ₫
                      </td>
                      <td style={{ color: '#cbd5e1' }}>
                        {Number(cf.credit_limit).toLocaleString('vi-VN')} ₫
                      </td>
                      <td>
                        {isHighRisk ? (
                          <span className="badge" style={{ background: 'rgba(244,63,94,0.18)', color: '#f43f5e' }}>
                            <ShieldAlert size={12} /> Vượt hạn mức
                          </span>
                        ) : cf.current_debt > 0 ? (
                          <span className="badge badge-pending">Trong hạn mức</span>
                        ) : (
                          <span className="badge badge-completed">Đã tất toán</span>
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

      {/* BI Analytics Chart (12-Month AI Profit Forecast) */}
      <div style={{ marginBottom: 28 }}>
        {/* Biểu đồ AI Dự Báo Biến Động Doanh Thu, Chi Phí NVL & Lợi Nhuận 12 Tháng */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sparkles size={18} color="#10b981" />
                <h3 style={{ fontSize: '1.08rem', fontWeight: 800 }}>
                  AI Dự Báo Biến Động Doanh Thu - Chi Phí Vốn NVL - Lợi Nhuận 1 Năm (12 Tháng)
                </h3>
              </div>
              <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: 2 }}>
                Tổng doanh thu dự kiến năm:{' '}
                <strong style={{ color: '#10b981' }}>
                  {Number(forecastSummary.annual_projected_revenue_m).toLocaleString('vi-VN')} Triệu ₫
                </strong>{' '}
                • Lợi nhuận ròng dự kiến:{' '}
                <strong style={{ color: '#38bdf8' }}>
                  {Number(forecastSummary.annual_projected_profit_m).toLocaleString('vi-VN')} Triệu ₫
                </strong>{' '}
                (Biên gộp TB: <strong>{forecastSummary.average_gross_margin_pct}%</strong>)
              </p>
            </div>
            <TrendingUp size={22} color="#10b981" />
          </div>

          <div style={{ height: 290, width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={forecastData}>
                <defs>
                  <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="colorCogs" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.5} />
                <XAxis dataKey="month" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: 8, color: '#fff' }}
                />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Doanh thu dự báo (Tr.₫)"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#colorRev)"
                />
                <Area
                  type="monotone"
                  dataKey="cogs"
                  name="Chi phí vốn NVL (Tr.₫)"
                  stroke="#f43f5e"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorCogs)"
                />
                <Area
                  type="monotone"
                  dataKey="net_profit"
                  name="Lợi nhuận ròng (Tr.₫)"
                  stroke="#38bdf8"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#colorProfit)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* BẢNG KHUYẾN NGHỊ 4 GIAI ĐOẠN CHIẾN LƯỢC TỒN KHO & SẢN XUẤT AI */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18, flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h3 style={{ fontSize: '1.12rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Calendar size={20} color="#38bdf8" />
              <span>Kế Hoạch Phân Kỳ Sản Xuất, Tích Trữ NVL & Xả Kho 4 Giai Đoạn Trong Năm (AI Strategic Engine)</span>
            </h3>
            <p style={{ fontSize: '0.82rem', color: '#94a3b8', marginTop: 4 }}>
              Mô hình AI tối ưu hóa biên lợi nhuận dựa trên chu kỳ mùa thu hoạch Tổ yến thô và đỉnh điểm cầu tiêu dùng Lễ/Tết. Bấm nút hành động để kích hoạt trực tiếp vào ERP!
            </p>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(460px, 1fr))', gap: 18 }}>
          {strategicPhases.map((phase) => (
            <div
              key={phase.phase_code}
              style={{
                background: 'var(--bg-elevated)',
                border: `1px solid ${phase.color}55`,
                borderRadius: 'var(--radius-md)',
                padding: '18px 20px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span
                    style={{
                      fontWeight: 800,
                      fontSize: '0.92rem',
                      color: phase.color,
                    }}
                  >
                    {phase.badge}
                  </span>
                  <span
                    style={{
                      fontSize: '0.74rem',
                      background: 'rgba(148, 163, 184, 0.14)',
                      padding: '3px 8px',
                      borderRadius: 12,
                      color: 'var(--text-muted)',
                      fontWeight: 600,
                    }}
                  >
                    {phase.months}
                  </span>
                </div>

                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 8, lineHeight: 1.45 }}>
                  <strong>📊 Tín hiệu thị trường:</strong> {phase.market_signal}
                </div>

                <div style={{ fontSize: '0.82rem', color: 'var(--text-main)', marginBottom: 8, lineHeight: 1.45 }}>
                  <strong>🤖 Khuyến nghị AI:</strong> {phase.ai_recommendation}
                </div>

                <div style={{ fontSize: '0.78rem', color: '#059669', fontWeight: 600 }}>
                  📈 Tác động kỳ vọng: {phase.expected_impact}
                </div>
              </div>

              <div style={{ paddingTop: 10, borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  disabled={executingPhase === phase.phase_code}
                  onClick={() => handleExecuteStrategy(phase.phase_code)}
                  className="btn btn-primary"
                  style={{
                    background: phase.color,
                    borderColor: phase.color,
                    color: phase.phase_code === 'ACCELERATE_AUG_OCT' ? '#0f172a' : '#ffffff',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    padding: '8px 14px',
                  }}
                >
                  <Zap size={14} />
                  <span>
                    {executingPhase === phase.phase_code ? 'Đang kích hoạt vào ERP...' : phase.action_label}
                  </span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <AutomationAndTaxCenterModal
        isOpen={centerModalOpen}
        onClose={() => setCenterModalOpen(false)}
        initialTab={centerModalTab}
        onDataImported={fetchDashboardData}
      />

      {selectedDealerModal && (
        <div className="modal-overlay" onClick={() => setSelectedDealerModal(null)}>
          <div className="modal-card" style={{ maxWidth: 780 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
                  Đơn Hàng Của {selectedDealerModal.customer_name} ({selectedDealerModal.customer_code})
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {startDate || endDate ? `Kỳ lọc: ${startDate || '...'} → ${endDate || '...'}` : 'Tất cả thời gian'}
                </p>
              </div>
              <button type="button" className="btn btn-secondary btn-action" onClick={() => setSelectedDealerModal(null)}>
                Đóng
              </button>
            </div>

            {selectedDealerModal.loading ? (
              <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)' }}>Đang tải danh sách đơn hàng...</div>
            ) : selectedDealerModal.orders.length === 0 ? (
              <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)' }}>
                Không có đơn hàng nào của đại lý này trong kỳ đang chọn.
              </div>
            ) : (
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Mã Đơn</th>
                      <th>Ngày Đặt</th>
                      <th>Trạng Thái</th>
                      <th>Tổng Tiền</th>
                      <th>Ghi Chú</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedDealerModal.orders.map((ord) => (
                      <tr key={ord.sales_order_id}>
                        <td style={{ fontWeight: 700, color: '#0284c7' }}>{ord.order_code}</td>
                        <td>{String(ord.order_date || '').slice(0, 10)}</td>
                        <td>
                          <span className={`badge ${ord.status === 'COMPLETED' || ord.status === 'DELIVERED' ? 'badge-completed' : 'badge-pending'}`}>
                            {ord.status}
                          </span>
                        </td>
                        <td style={{ fontWeight: 700, color: '#059669' }}>
                          {Number(ord.final_amount || 0).toLocaleString('vi-VN')} ₫
                        </td>
                        <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{ord.notes || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
