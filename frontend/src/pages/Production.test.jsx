import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import Production from './Production'
import { api } from '../services/api'

describe('Production Module UI Flow (Seam 3)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('enforces one-way flow: blocks start on PENDING and allows starting MATERIALS_APPROVED orders', async () => {
    const mockOrders = [
      {
        order_id: 101,
        order_code: 'PO-2026-101',
        product_name: 'Yến Lọ Chưng Đường Phèn 70ml',
        target_quantity: 500,
        completed_quantity: 0,
        status: 'PENDING',
        requisition_status: 'PENDING_APPROVAL',
        notes: 'Chờ kho duyệt NVL',
        unit: 'lọ',
      },
      {
        order_id: 102,
        order_code: 'PO-2026-102',
        product_name: 'Yến Lọ Chưng Đông Trùng 70ml',
        target_quantity: 300,
        completed_quantity: 0,
        status: 'MATERIALS_APPROVED',
        requisition_status: 'APPROVED',
        notes: 'Kho đã cấp NVL',
        unit: 'lọ',
      },
    ]

    const mockProducts = [
      { product_id: 1, product_name: 'Yến Lọ Chưng Đường Phèn 70ml', unit: 'lọ' },
    ]

    vi.spyOn(api, 'getProductionOrders').mockResolvedValue({ data: mockOrders })
    vi.spyOn(api, 'getProducts').mockResolvedValue({ data: mockProducts })
    const startSpy = vi.spyOn(api, 'startProductionOrder').mockResolvedValue({
      success: true,
      status: 'IN_PROGRESS',
      message: 'Đã bắt đầu chạy dây chuyền sản xuất (IN_PROGRESS)!',
    })

    const addToastMock = vi.fn()

    render(<Production addToast={addToastMock} />)

    await waitFor(() => {
      expect(screen.getByText('PO-2026-101')).toBeInTheDocument()
      expect(screen.getByText('PO-2026-102')).toBeInTheDocument()
    })

    // Filter tabs 6 bước phải đầy đủ
    expect(screen.getByRole('button', { name: 'Tất cả' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chờ duyệt NVL' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Đã duyệt NVL' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Đang sản xuất' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chờ nhập kho' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hoàn thành' })).toBeInTheDocument()

    // Chỉ có DUY NHẤT 1 nút "Bắt đầu sản xuất" (cho lệnh PO-102 MATERIALS_APPROVED), KHÔNG có ở lệnh PENDING
    const startBtns = screen.getAllByRole('button', { name: /Bắt đầu sản xuất/i })
    expect(startBtns).toHaveLength(1)
    fireEvent.click(startBtns[0])

    await waitFor(() => {
      expect(startSpy).toHaveBeenCalledWith(102)
      expect(addToastMock).toHaveBeenCalledWith(
        'Đã bắt đầu chạy dây chuyền sản xuất (IN_PROGRESS)!',
        'success'
      )
    })
  })

  it('loads BOM and BOM version history via api.getBOM / api.getBomHistory and updates via api.updateBOM', async () => {
    vi.spyOn(api, 'getProductionOrders').mockResolvedValue({ data: [] })
    vi.spyOn(api, 'getProducts').mockResolvedValue({
      data: [{ product_id: 1, product_name: 'Yến Lọ 70ml', unit: 'Lọ' }],
    })
    vi.spyOn(api, 'getMaterials').mockResolvedValue({
      data: [{ material_id: 1, material_name: 'Tổ yến tinh chế', unit: 'Gram' }],
    })
    const bomSpy = vi.spyOn(api, 'getBOM').mockResolvedValue({
      bom: [{ material_id: 1, material_name: 'Tổ yến tinh chế', material_unit: 'Gram', quantity_required: 1.5, notes: '' }],
    })
    const histSpy = vi.spyOn(api, 'getBomHistory').mockResolvedValue({
      data: [{ history_id: 1, version_code: '011026_v1', notes: 'Định mức chuẩn', items: [{ material_id: 1, quantity_required: 1.5 }] }],
    })
    const updSpy = vi.spyOn(api, 'updateBOM').mockResolvedValue({
      success: true,
      message: 'Cập nhật thành công định mức BOM (Phiên bản 031226_v2)',
      bom_version: '031226_v2',
    })

    render(<Production addToast={vi.fn()} activeSectionProp="products_bom" />)

    const bomTabBtn = await screen.findByRole('button', { name: /Định Mức BOM & Lịch Sử Phiên Bản/i })
    fireEvent.click(bomTabBtn)

    await waitFor(() => {
      expect(bomSpy).toHaveBeenCalledWith(1)
      expect(histSpy).toHaveBeenCalledWith(1)
    })

    expect(await screen.findByText(/011026_v1/i)).toBeInTheDocument()

    const saveBtn = screen.getByRole('button', { name: /Lưu Định Mức & Sinh Phiên Bản Mới/i })
    fireEvent.click(saveBtn)

    await waitFor(() => {
      expect(updSpy).toHaveBeenCalledWith(1, expect.objectContaining({ items: expect.any(Array) }))
    })
  })
})
