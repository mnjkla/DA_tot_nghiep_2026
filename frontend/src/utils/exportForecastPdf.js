// Xuất báo cáo PDF (A4 Landscape) cho phân hệ Dự báo Nhu cầu AI 30 ngày tới (GD_09 / QLK_11)

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function formatStatusBadge(item) {
  const st = item.status || item.alert_level || 'SAFE'
  if (st === 'CRITICAL_SHORTAGE') {
    return '<span style="background:#fee2e2;color:#b91c1c;padding:3px 8px;border-radius:12px;font-weight:700;font-size:11px;white-space:nowrap;">Thiếu nghiêm trọng</span>'
  }
  if (st === 'LOW_STOCK' || st === 'WARNING_LOW') {
    return '<span style="background:#fef3c7;color:#b45309;padding:3px 8px;border-radius:12px;font-weight:700;font-size:11px;white-space:nowrap;">Cận ngưỡng</span>'
  }
  if (st === 'OVERSTOCK') {
    return '<span style="background:#e0f2fe;color:#0369a1;padding:3px 8px;border-radius:12px;font-weight:700;font-size:11px;white-space:nowrap;">Dư thừa tồn kho</span>'
  }
  return '<span style="background:#dcfce7;color:#15803d;padding:3px 8px;border-radius:12px;font-weight:700;font-size:11px;white-space:nowrap;">Đủ hàng an toàn</span>'
}

export function exportForecastPdfReport({
  items = [],
  modelInfo = null,
  roleTitle = 'Ban Giám Đốc / Quản Lý Kho',
  stats = null,
} = {}) {
  const nowStr = new Date().toLocaleString('vi-VN')
  const rowsHtml = items
    .map((item, idx) => {
      const stock = Number(item.current_stock ?? 0)
      const demand = Number(item.projected_demand_30d ?? item.forecast_demand_30d ?? 0)
      const gap = Number(item.gap_quantity ?? item.difference ?? stock - demand)
      const unit = item.unit || 'Đơn vị'
      const dos = item.days_of_supply != null ? `${item.days_of_supply} ngày` : '—'
      const ss = item.safety_stock != null ? Number(item.safety_stock).toLocaleString('vi-VN') : '—'
      const rop = item.reorder_point != null ? Number(item.reorder_point).toLocaleString('vi-VN') : '—'
      const gapText = gap > 0 ? `+${gap.toLocaleString('vi-VN')}` : gap.toLocaleString('vi-VN')
      const gapColor = gap < 0 ? '#dc2626' : '#15803d'
      return `
        <tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td style="font-weight:700;">${escapeHtml(item.product_code)}</td>
          <td style="font-weight:600;">${escapeHtml(item.product_name)}</td>
          <td style="text-align:right;font-weight:700;">${stock.toLocaleString('vi-VN')} ${escapeHtml(unit)}</td>
          <td style="text-align:right;font-weight:700;color:#0369a1;">${demand.toLocaleString('vi-VN')} ${escapeHtml(unit)}</td>
          <td style="text-align:right;font-weight:700;color:${gapColor};">${gapText} ${escapeHtml(unit)}</td>
          <td style="text-align:center;font-weight:600;">${escapeHtml(dos)}</td>
          <td style="text-align:center;font-size:11px;">SS: ${ss}<br/>ROP: ${rop}</td>
          <td style="text-align:center;">${formatStatusBadge(item)}</td>
          <td style="font-size:11px;line-height:1.35;">${escapeHtml(item.recommendation || '—')}</td>
        </tr>
      `
    })
    .join('')

  const totalStock = items.reduce((acc, it) => acc + Number(it.current_stock ?? 0), 0)
  const totalDemand = items.reduce((acc, it) => acc + Number(it.projected_demand_30d ?? it.forecast_demand_30d ?? 0), 0)
  const shortageCount = items.filter((it) => ['CRITICAL_SHORTAGE', 'LOW_STOCK', 'WARNING_LOW'].includes(it.status || it.alert_level)).length

  const modelHtml = modelInfo
    ? `
      <div class="meta-box">
        <div><strong>Mô hình Máy học:</strong> ${escapeHtml(modelInfo.best_model)} (${escapeHtml(modelInfo.framework || 'scikit-learn')})</div>
        <div><strong>Chỉ số đánh giá:</strong> MAE = ${Number(modelInfo.metrics?.mae ?? 0).toLocaleString('vi-VN')} &nbsp;|&nbsp; RMSE = ${Number(modelInfo.metrics?.rmse ?? 0).toLocaleString('vi-VN')} &nbsp;|&nbsp; MAPE = ${escapeHtml(modelInfo.metrics?.mape_pct ?? 0)}% &nbsp;|&nbsp; R² = ${escapeHtml(modelInfo.metrics?.r2 ?? '—')}</div>
        <div><strong>Nguồn dữ liệu huấn luyện:</strong> ${escapeHtml(modelInfo.data_source?.total_days ?? 731)} ngày (${escapeHtml(modelInfo.data_source?.date_range ?? '2024-01-01 -> 2025-12-31')}) kết hợp dữ liệu bán hàng & tồn kho thực tế từ CSDL ERP</div>
      </div>
    `
    : ''

  const kpiHtml = stats
    ? `
      <div class="kpi-grid">
        <div class="kpi-item"><div class="kpi-lbl">Doanh thu kỳ báo cáo</div><div class="kpi-val">${Number(stats.monthly_revenue || 0).toLocaleString('vi-VN')} ₫</div></div>
        <div class="kpi-item"><div class="kpi-lbl">Lợi nhuận ròng ước tính</div><div class="kpi-val">${Number(stats.net_profit || 0).toLocaleString('vi-VN')} ₫</div></div>
        <div class="kpi-item"><div class="kpi-lbl">Tổng tồn kho hiện tại</div><div class="kpi-val">${totalStock.toLocaleString('vi-VN')} SP</div></div>
        <div class="kpi-item"><div class="kpi-lbl">Tổng nhu cầu dự báo 30 ngày</div><div class="kpi-val" style="color:#0369a1;">${totalDemand.toLocaleString('vi-VN')} SP (${shortageCount} mã cần bổ sung)</div></div>
      </div>
    `
    : `
      <div class="kpi-grid">
        <div class="kpi-item"><div class="kpi-lbl">Số dòng sản phẩm phân tích</div><div class="kpi-val">${items.length} sản phẩm</div></div>
        <div class="kpi-item"><div class="kpi-lbl">Tổng tồn kho thực tế</div><div class="kpi-val">${totalStock.toLocaleString('vi-VN')} SP</div></div>
        <div class="kpi-item"><div class="kpi-lbl">Tổng dự báo nhu cầu 30 ngày</div><div class="kpi-val" style="color:#0369a1;">${totalDemand.toLocaleString('vi-VN')} SP</div></div>
        <div class="kpi-item"><div class="kpi-lbl">Sản phẩm cần lập lệnh SX</div><div class="kpi-val" style="color:#dc2626;">${shortageCount} / ${items.length} mã</div></div>
      </div>
    `

  const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>Báo Cáo Dự Báo Nhu Cầu AI 30 Ngày Tới (GD_09)</title>
  <style>
    @page { size: A4 landscape; margin: 12mm; }
    * { box-sizing: border-box; }
    body { font-family: "Times New Roman", "Segoe UI", Arial, sans-serif; color: #0f172a; margin: 0; padding: 16px; background: #fff; font-size: 12px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #1b365d; padding-bottom: 10px; margin-bottom: 14px; }
    .brand { font-size: 13px; font-weight: 700; color: #1b365d; text-transform: uppercase; }
    .title { font-size: 18px; font-weight: 800; color: #9e1b32; margin: 4px 0 2px; }
    .sub { font-size: 11px; color: #475569; }
    .meta-box { background: #f8fafc; border: 1px solid #cbd5e1; border-left: 4px solid #1b365d; padding: 8px 12px; border-radius: 4px; margin-bottom: 12px; line-height: 1.5; font-size: 11.5px; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 14px; }
    .kpi-item { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; background: #fff; }
    .kpi-lbl { font-size: 10.5px; color: #64748b; text-transform: uppercase; margin-bottom: 3px; }
    .kpi-val { font-size: 14px; font-weight: 800; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 7px; vertical-align: middle; }
    th { background: #1b365d; color: #fff; font-size: 11px; text-transform: uppercase; }
    tr:nth-child(even) { background: #f8fafc; }
    .footer-sign { display: flex; justify-content: space-between; margin-top: 24px; padding: 0 36px; text-align: center; }
    .sign-col { width: 220px; }
    .sign-title { font-weight: 700; margin-bottom: 48px; }
    @media print { .no-print { display: none !important; } body { padding: 0; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">HỆ THỐNG QUẢN TRỊ DOANH NGHIỆP YẾN SÀO &amp; CÀ PHÊ (ERP AI)</div>
      <div class="title">BÁO CÁO PHÂN TÍCH DỰ BÁO NHU CẦU &amp; CẢNH BÁO TỒN KHO 30 NGÀY TỚI (GD_09)</div>
      <div class="sub">Vai trò xuất báo cáo: <strong>${escapeHtml(roleTitle)}</strong> &nbsp;|&nbsp; Thời điểm xuất: <strong>${escapeHtml(nowStr)}</strong></div>
    </div>
    <div class="no-print">
      <button onclick="window.print()" style="background:#1b365d;color:#fff;border:none;padding:8px 14px;border-radius:6px;font-weight:700;cursor:pointer;">In / Lưu PDF</button>
    </div>
  </div>
  ${modelHtml}
  ${kpiHtml}
  <table>
    <thead>
      <tr>
        <th style="width:30px;">STT</th>
        <th style="width:55px;">Mã SP</th>
        <th style="width:165px;">Tên Sản Phẩm</th>
        <th style="width:95px;">Tồn Thực Tế</th>
        <th style="width:105px;">Dự Báo 30 Ngày</th>
        <th style="width:95px;">Chênh Lệch</th>
        <th style="width:70px;">Ngày Tồn</th>
        <th style="width:90px;">Ngưỡng SS / ROP</th>
        <th style="width:105px;">Mức Cảnh Báo</th>
        <th>Khuyến Nghị Hành Động Từ AI</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || '<tr><td colspan="10" style="text-align:center;padding:18px;">Chưa có dữ liệu dự báo</td></tr>'}
    </tbody>
  </table>
  <div class="footer-sign">
    <div class="sign-col">
      <div class="sign-title">Người Lập Báo Cáo</div>
      <div class="sub">(Ký, ghi rõ họ tên)</div>
    </div>
    <div class="sign-col">
      <div class="sign-title">Quản Lý Kho / Kế Hoạch SX</div>
      <div class="sub">(Ký, xác nhận tồn kho)</div>
    </div>
    <div class="sign-col">
      <div class="sign-title">Ban Giám Đốc Phê Duyệt</div>
      <div class="sub">(Ký, đóng dấu)</div>
    </div>
  </div>
  <script>
    window.addEventListener('load', function() {
      setTimeout(function() { window.print(); }, 250);
    });
  </script>
</body>
</html>`

  const win = typeof window !== 'undefined' && window.open ? window.open('', '_blank', 'width=1180,height=800') : null
  if (win && win.document) {
    win.document.open()
    win.document.write(html)
    win.document.close()
    return true
  }
  if (typeof window !== 'undefined' && window.print) {
    window.print()
  }
  return false
}
