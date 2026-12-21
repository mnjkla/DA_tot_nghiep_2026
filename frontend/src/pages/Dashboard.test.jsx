import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Dashboard from './Dashboard'
import { api } from '../services/api'

describe('Dashboard Wireframe Design UI Flow', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(api, 'getDashboardStats').mockResolvedValue({
      monthly_revenue: 485000000,
      net_profit: 130950000,
      revenue_growth_pct: 12.5,
      profit_growth_pct: 8.5,
      pending_orders_count: 125,
      shortage_orders_count: 18,
      finished_goods_value: 600000000,
      low_stock_products_count: 2,
      finished_goods_count: 12500,
      raw_bird_nest_stock: 15000,
      active_production_orders: 3,
      last_updated: '08/12/2026 11:30',
      recent_6m_revenue_profit: [
        { month: 'T7/2026', revenue: 480, net_profit: 130 },
        { month: 'T8/2026', revenue: 590, net_profit: 159 },
        { month: 'T9/2026', revenue: 680, net_profit: 184 },
        { month: 'T10/2026', revenue: 640, net_profit: 173 },
        { month: 'T11/2026', revenue: 950, net_profit: 257 },
        { month: 'T12/2026', revenue: 485, net_profit: 131 },
      ],
      inventory_share_breakdown: [
        { product_id: 1, product_code: 'SP01', product_name: 'Yến Lọ Chưng Đường Phèn 70ml', unit: 'Lọ', quantity_in_stock: 6000, share_pct: 40.0, color: '#0ea5e9' },
        { product_id: 2, product_code: 'SP02', product_name: 'Yến Chai Nguyên Chất 150ml', unit: 'Chai', quantity_in_stock: 4500, share_pct: 30.0, color: '#f97316' },
      ],
      inventory_balance_status: 'Có chênh lệch',
      inventory_ai_comment: 'Cần sản xuất bổ sung mặt hàng Yến Chai Nguyên Chất 150ml.',
      database_engine: 'POSTGRESQL',
    })
    vi.spyOn(api, 'getProfitForecast').mockResolvedValue({
      summary: { annual_projected_revenue_m: 7095, annual_projected_profit_m: 2661, average_gross_margin_pct: 47.1 },
      monthly_forecast: [],
      strategic_phases: [],
    })
    vi.spyOn(api, 'getCustomerFinancials').mockResolvedValue({ data: [] })
    vi.spyOn(api, 'getStockDemandForecast').mockResolvedValue({
      data: [
        {
          product_id: 1,
          product_code: 'SP01',
          product_name: 'Yến Lọ Chưng Đường Phèn 70ml',
          unit: 'Lọ',
          current_stock: 1000,
          forecast_demand_30d: 12000,
          projected_demand_30d: 12000,
          difference: -11000,
          gap_quantity: -11000,
          days_of_supply: 2.5,
          safety_stock: 1304,
          reorder_point: 2493,
          prediction_source: 'ML_HistGradientBoostingRegressor',
          status: 'CRITICAL_SHORTAGE',
          alert_level: 'CRITICAL_SHORTAGE',
        },
      ],
      model_info: {
        best_model: 'HistGradientBoostingRegressor',
        framework: 'scikit-learn',
        metrics: { mae: 2571.32, rmse: 3333.22, mape_pct: 14.84 },
        data_source: { total_days: 731, date_range: '2024-01-01 -> 2025-12-31' },
      },
    })
  })

  it('renders 2x2 KPI cards, 6-month revenue vs net profit bar chart, pie share + stock table with AI comments, and preserves GD_09 & GD_07', async () => {
    render(
      <MemoryRouter>
        <Dashboard addToast={vi.fn()} />
      </MemoryRouter>
    )

    expect(await screen.findByText('Lợi nhuận ròng')).toBeInTheDocument()
    expect(screen.getByText('Đơn hàng cần xử lý')).toBeInTheDocument()
    expect(screen.getByText('Giá trị thành phẩm tồn kho')).toBeInTheDocument()
    expect(await screen.findByText(/18 đơn hàng cần sản xuất bổ sung/i)).toBeInTheDocument()
    expect(screen.getByText(/2 mặt hàng sắp hết/i)).toBeInTheDocument()

    expect(screen.getByText(/Biểu đồ doanh thu và lợi nhuận ròng trong vòng 6 tháng gần nhất/i)).toBeInTheDocument()
    expect(screen.getByText(/Tỷ lệ các thành phẩm trong kho/i)).toBeInTheDocument()
    expect(screen.getByText(/Bảng số liệu thành phẩm/i)).toBeInTheDocument()
    expect(screen.getByText(/Có chênh lệch/i)).toBeInTheDocument()
    expect(screen.getByText(/Cần sản xuất bổ sung mặt hàng Yến Chai Nguyên Chất 150ml/i)).toBeInTheDocument()

    expect(screen.getByText(/AI Phân Tích Dự Báo Nhu Cầu Tiêu Thụ & Cảnh Báo Tồn Kho 30 Ngày/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Xuất PDF Dự Báo AI/i })).toBeInTheDocument()
    const modelMatches = await screen.findAllByText(/HistGradientBoostingRegressor/i)
    expect(modelMatches.length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText(/14\.84%/i)).toBeInTheDocument()
    expect(screen.getByText(/SS: 1\.304 \| ROP: 2\.493/i)).toBeInTheDocument()
    expect(screen.getByText(/Báo Cáo Lợi Nhuận Gộp & Bảng Theo Dõi Công Nợ Từng Khách Hàng/i)).toBeInTheDocument()
  })

  it('applies date filter to both getDashboardStats and getCustomerFinancials and updates UI', async () => {
    api.getDashboardStats
      .mockResolvedValueOnce({
        monthly_revenue: 485000000,
        net_profit: 130950000,
        pending_orders_count: 10,
        shortage_orders_count: 2,
        finished_goods_value: 600000000,
        low_stock_products_count: 1,
        recent_6m_revenue_profit: [],
        inventory_share_breakdown: [],
        filter_applied: false,
      })
      .mockResolvedValueOnce({
        monthly_revenue: 61560000,
        net_profit: 16621200,
        pending_orders_count: 3,
        shortage_orders_count: 1,
        finished_goods_value: 600000000,
        low_stock_products_count: 1,
        recent_6m_revenue_profit: [{ month: 'T12/2026', revenue: 61.6, net_profit: 16.6 }],
        inventory_share_breakdown: [],
        filter_applied: true,
        filter_start: '2026-12-01',
        filter_end: '2026-12-20',
      })

    render(
      <MemoryRouter>
        <Dashboard addToast={vi.fn()} />
      </MemoryRouter>
    )

    expect(await screen.findByText(/485\.000\.000 ₫/i)).toBeInTheDocument()

    const dateInputs = document.querySelectorAll('input[type="date"]')
    expect(dateInputs.length).toBe(2)
    fireEvent.change(dateInputs[0], { target: { value: '2026-12-01' } })
    fireEvent.change(dateInputs[1], { target: { value: '2026-12-20' } })
    fireEvent.click(screen.getByRole('button', { name: /Lọc Dữ Liệu/i }))

    await waitFor(() => {
      expect(api.getDashboardStats).toHaveBeenCalledWith('2026-12-01', '2026-12-20')
      expect(api.getCustomerFinancials).toHaveBeenCalledWith('2026-12-01', '2026-12-20')
      expect(screen.getByText(/61\.560\.000 ₫/i)).toBeInTheDocument()
      expect(screen.getByText(/2026-12-01 → 2026-12-20/i)).toBeInTheDocument()
    })
  })
})
