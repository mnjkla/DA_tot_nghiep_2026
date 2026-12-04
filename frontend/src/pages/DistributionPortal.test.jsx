import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import DistributionPortal from './DistributionPortal'
import { api } from '../services/api'

describe('DistributionPortal UI Flow (Seam 5)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(api, 'getProducts').mockResolvedValue({
      data: [
        { product_id: 1, product_code: 'SP01', product_name: 'Yến Lọ Chưng 70ml', unit: 'Lọ', selling_price: 50000, is_selling: true },
        { product_id: 2, product_code: 'SP02', product_name: 'Sản phẩm Ngừng Bán', unit: 'Hộp', selling_price: 90000, is_selling: false },
      ],
    })
    vi.spyOn(api, 'getCustomers').mockResolvedValue({
      data: [
        { customer_id: 1, customer_code: 'AGENT-001', customer_name: 'Đại lý Tâm An', customer_type: 'AGENT', discount_rate: 18, current_debt: 5000000, credit_limit: 50000000, phone: '0901234567' },
      ],
    })
    vi.spyOn(api, 'getSalesOrders').mockResolvedValue({
      data: [
        { sales_order_id: 11, order_code: 'SO-2026-011', customer_id: 1, customer_name: 'Đại lý Tâm An', final_amount: 1000000, status: 'NEW', payment_status: 'PENDING' },
      ],
    })
    vi.spyOn(api, 'getDealerRequests').mockResolvedValue({
      data: [
        { request_id: 31, request_code: 'DLR-001', customer_id: 1, customer_name: 'Đại lý Tâm An', product_id: 1, product_name: 'Yến Lọ Chưng 70ml', quantity_requested: 10, current_stock: 50, total_amount: 410000, status: 'CHO_XU_LY' },
      ],
    })
    vi.spyOn(api, 'getOrderReturns').mockResolvedValue({ data: [] })
    vi.spyOn(api, 'getDistributionPayments').mockResolvedValue({ data: [] })
    vi.spyOn(api, 'getDistributionReports').mockResolvedValue({
      summary: { total_revenue: 1000000, total_debt: 5000000, total_paid: 0, total_returned_amount: 0, total_orders: 1, total_dealers: 1, dispatched_requests: 1, scheduled_sx_requests: 0 },
      by_dealer: [{ customer_id: 1, customer_code: 'AGENT-001', customer_name: 'Đại lý Tâm An', discount_rate: 18, total_orders: 1, total_revenue: 1000000, current_debt: 5000000, total_paid: 0, total_returned_amount: 0 }],
      monthly_breakdown: [{ month: '2026-12', total_orders: 1, total_revenue: 1000000 }],
    })
  })

  it('allows toggling product selling status and updating dealer discount rate', async () => {
    const toggleSpy = vi.spyOn(api, 'updateProductSellingStatus').mockResolvedValue({ success: true, message: 'OK' })
    const discSpy = vi.spyOn(api, 'updateCustomerDiscount').mockResolvedValue({ success: true, message: 'Đã cập nhật 20%' })

    render(<DistributionPortal addToast={vi.fn()} activeSectionProp="products_pricing" />)

    expect(await screen.findByText('Yến Lọ Chưng 70ml')).toBeInTheDocument()
    const stopBtns = screen.getAllByRole('button', { name: /Ngừng bán/i })
    fireEvent.click(stopBtns[0])
    await waitFor(() => expect(toggleSpy).toHaveBeenCalled())

    fireEvent.click(screen.getByRole('button', { name: /Bảng giá & Chiết khấu Đại lý/i }))
    expect(await screen.findByText('Đại lý Tâm An')).toBeInTheDocument()

    const saveDiscBtn = screen.getByRole('button', { name: /Lưu CK/i })
    fireEvent.click(saveDiscBtn)
    await waitFor(() => expect(discSpy).toHaveBeenCalledWith(1, 18))
  })

  it('hides discontinued products in new order modal and forwards sufficient dealer request', async () => {
    const fwdSpy = vi.spyOn(api, 'forwardDealerRequestToWarehouse').mockResolvedValue({ success: true, message: 'Đã chuyển kho' })

    render(<DistributionPortal addToast={vi.fn()} activeSectionProp="requests_orders" />)

    expect(await screen.findByText('DLR-001')).toBeInTheDocument()
    const fwdBtn = screen.getByRole('button', { name: /Gửi Lệnh Xuất Kho/i })
    fireEvent.click(fwdBtn)
    await waitFor(() => expect(fwdSpy).toHaveBeenCalledWith(31))

    fireEvent.click(screen.getByRole('button', { name: /Theo Dõi Đơn Hàng/i }))
    expect(await screen.findByText('SO-2026-011')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /\+ Tạo Đơn Mới/i }))
    const prodOptions = screen.getAllByRole('option').map((o) => o.textContent)
    expect(prodOptions.some((t) => t.includes('Yến Lọ Chưng 70ml'))).toBe(true)
    expect(prodOptions.some((t) => t.includes('Sản phẩm Ngừng Bán'))).toBe(false)
  })
})
