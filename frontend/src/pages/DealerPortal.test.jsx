import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import DealerPortal from './DealerPortal'
import { api } from '../services/api'

describe('DealerPortal UI Flow (Seam 6)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(api, 'getCustomers').mockResolvedValue({
      data: [
        {
          customer_id: 1,
          customer_code: 'AGENT-001',
          customer_name: 'Đại Lý Tâm An',
          customer_type: 'AGENT',
          discount_rate: 20,
          credit_limit: 100000000,
          current_debt: 5000000,
          phone: '0901234567',
          address: 'TP.HCM',
        },
      ],
    })
    vi.spyOn(api, 'getProducts').mockResolvedValue({
      data: [
        { product_id: 1, product_code: 'SP01', product_name: 'Yến Lọ Chưng 70ml', unit: 'Lọ', selling_price: 50000, is_selling: true },
        { product_id: 2, product_code: 'SP02', product_name: 'SP Ngừng Kinh Doanh', unit: 'Hộp', selling_price: 100000, is_selling: false },
      ],
    })
    vi.spyOn(api, 'getDealerRequests').mockResolvedValue({
      data: [
        { request_id: 77, request_code: 'DLR-2026-077', customer_id: 1, product_id: 1, product_name: 'Yến Lọ Chưng 70ml', quantity_requested: 10, unit_price: 40000, total_amount: 400000, status: 'DANG_GIAO_HANG' },
        { request_id: 78, request_code: 'DLR-2026-078', customer_id: 1, product_id: 1, product_name: 'Yến Lọ Chưng 70ml', quantity_requested: 20, unit_price: 40000, total_amount: 800000, status: 'HOAN_THANH' },
      ],
    })
    vi.spyOn(api, 'getOrderReturns').mockResolvedValue({ data: [] })
    vi.spyOn(api, 'getDistributionPayments').mockResolvedValue({
      data: [{ payment_id: 1, payment_code: 'PAY-001', customer_id: 1, amount_paid: 2000000, payment_method: 'BANK_TRANSFER', notes: 'Thanh toán đợt 1' }],
    })
    vi.spyOn(api, 'getDealerInvoices').mockResolvedValue({
      data: [{ invoice_code: 'INV-DLR-078', request_id: 78, request_code: 'DLR-2026-078', product_name: 'Yến Lọ Chưng 70ml', quantity_requested: 20, unit_price: 40000, total_amount: 800000, discount_rate: 20, status: 'HOAN_THANH' }],
    })
  })

  it('shows only selling products with dealer discount price and creates order request', async () => {
    const createSpy = vi.spyOn(api, 'createDealerRequest').mockResolvedValue({
      success: true,
      message: 'Đã gửi yêu cầu nhập hàng',
    })

    render(<DealerPortal currentUser={{ role: 'DAI_LY', customer_id: 1 }} addToast={vi.fn()} activeSectionProp="order" />)

    expect(await screen.findByText('Yến Lọ Chưng 70ml')).toBeInTheDocument()
    expect(screen.queryByText('SP Ngừng Kinh Doanh')).not.toBeInTheDocument()
    expect(screen.getAllByText(/20%/i).length).toBeGreaterThanOrEqual(1)

    fireEvent.click(screen.getByRole('button', { name: /Tạo Lệnh Yêu Cầu Nhập Hàng/i }))
    const submitBtn = await screen.findByRole('button', { name: /Gửi Lệnh Đặt Hàng/i })
    fireEvent.click(submitBtn)

    await waitFor(() => expect(createSpy).toHaveBeenCalled())
  })

  it('supports debt settlement history and completed order invoice modal', async () => {
    render(<DealerPortal currentUser={{ role: 'DAI_LY', customer_id: 1 }} addToast={vi.fn()} activeSectionProp="debt_invoices" />)

    expect(await screen.findByText('PAY-001')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Lưu Trữ & Xuất Hóa Đơn/i }))
    expect(await screen.findByText('INV-DLR-078')).toBeInTheDocument()
  })
})
