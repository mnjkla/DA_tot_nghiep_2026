import React from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  Factory,
  Layers,
  ShoppingCart,
  Warehouse,
  Users,
  Sparkles,
  Store,
  Megaphone,
  FileBarChart,
  PackageCheck,
  Boxes,
  ClipboardList,
  Percent,
} from 'lucide-react'

export default function Sidebar({ currentUser }) {
  const location = useLocation()
  const role = currentUser?.role || ''
  const isWarehouseRole = role === 'QUAN_LY_KHO' || role === 'WAREHOUSE_MANAGER'
  const isProductionRole = role === 'QUAN_DOC_SAN_XUAT' || role === 'PRODUCTION_STAFF'
  const isDistributionRole = role === 'QUAN_LY_PHAN_PHOI'
  const isDealerRole = role === 'DAI_LY'

  const warehouseNavItems = [
    { to: '/inventory?section=warehouses_suppliers', section: 'warehouses_suppliers', label: 'Kho và nhà cung cấp', icon: Warehouse },
    { to: '/inventory?section=materials_io', section: 'materials_io', label: 'Nhập và xuất nguyên vật liệu', icon: Boxes },
    { to: '/inventory?section=finished_goods_io', section: 'finished_goods_io', label: 'Nhập và xuất thành phẩm', icon: PackageCheck },
    { to: '/inventory?section=reports', section: 'reports', label: 'Tạo báo cáo', icon: FileBarChart },
  ]

  const productionNavItems = [
    { to: '/production?section=products_bom', section: 'products_bom', label: 'Sản phẩm & Định mức BOM', icon: Layers },
    { to: '/production?section=workshops', section: 'workshops', label: 'Xưởng sản xuất', icon: Factory },
    { to: '/production?section=orders', section: 'orders', label: 'Tạo lệnh sản xuất', icon: ClipboardList },
    { to: '/production?section=dealer_requests', section: 'dealer_requests', label: 'Yêu cầu lệnh SX bổ sung từ đại lý', icon: ShoppingCart },
    { to: '/production?section=reports', section: 'reports', label: 'Báo cáo', icon: FileBarChart },
  ]

  const distributionNavItems = [
    { to: '/distribution?section=products_pricing', section: 'products_pricing', label: 'Sản phẩm & Chính sách giá', icon: Layers },
    { to: '/distribution?section=dealers', section: 'dealers', label: 'Đại lý', icon: Users },
    { to: '/distribution?section=requests_orders', section: 'requests_orders', label: 'Yêu cầu / Đơn hàng', icon: ShoppingCart },
    { to: '/distribution?section=debt_returns', section: 'debt_returns', label: 'Thanh toán, công nợ và đổi trả', icon: PackageCheck },
    { to: '/discounts', label: 'Chính sách Chiết khấu', icon: Percent },
    { to: '/distribution?section=reports', section: 'reports', label: 'Báo cáo phân phối', icon: FileBarChart },
  ]

  const dealerNavItems = [
    { to: '/dealer-portal?section=order', section: 'order', label: 'Đặt hàng', icon: ShoppingCart },
    { to: '/dealer-portal?section=history', section: 'history', label: 'Lịch sử đặt hàng', icon: ClipboardList },
    { to: '/dealer-portal?section=debt_invoices', section: 'debt_invoices', label: 'Công nợ và hóa đơn', icon: FileBarChart },
  ]

  const allNavItems = [
    { to: '/', label: 'Tổng quan BI', icon: LayoutDashboard, roles: ['ADMIN', 'GIAM_DOC'] },
    { to: '/production', label: 'Sản xuất & Xưởng', icon: Factory, roles: ['ADMIN', 'GIAM_DOC', 'PRODUCTION_STAFF', 'QUAN_DOC_SAN_XUAT'] },
    { to: '/bom', label: 'Định mức BOM', icon: Layers, roles: ['ADMIN', 'GIAM_DOC', 'PROCUREMENT'] },
    {
      to: '/sales',
      label: 'Bán hàng & Đơn',
      icon: ShoppingCart,
      roles: ['ADMIN', 'GIAM_DOC', 'QUAN_LY_PHAN_PHOI', 'DAI_LY'],
    },
    {
      to: '/dealer-portal',
      label: 'Cổng Đại Lý B2B',
      icon: Store,
      roles: ['ADMIN', 'GIAM_DOC', 'QUAN_LY_PHAN_PHOI', 'DAI_LY'],
      badge: 'B2B',
    },
    { to: '/inventory', label: 'Kho hàng & Thu mua', icon: Warehouse, roles: ['ADMIN', 'GIAM_DOC', 'PROCUREMENT'] },
    { to: '/customers', label: 'Khách hàng', icon: Users, roles: ['ADMIN', 'GIAM_DOC', 'QUAN_LY_PHAN_PHOI'] },
    { to: '/discounts', label: 'Chính sách Chiết khấu', icon: Percent, roles: ['ADMIN', 'GIAM_DOC', 'QUAN_LY_PHAN_PHOI'] },
    { to: '/campaigns', label: 'Chiến Dịch & CMS', icon: Megaphone, roles: ['ADMIN', 'GIAM_DOC'], badge: 'CMS' },
    { to: '/store', label: 'Cổng Bán Hàng', icon: Store, badge: 'Sỉ & Lẻ', roles: ['ADMIN', 'GIAM_DOC', 'QUAN_LY_PHAN_PHOI', 'DAI_LY'] },
  ]

  let navItems = []
  if (isWarehouseRole) {
    navItems = warehouseNavItems
  } else if (isProductionRole) {
    navItems = productionNavItems
  } else if (isDistributionRole) {
    navItems = distributionNavItems
  } else if (isDealerRole) {
    navItems = dealerNavItems
  } else {
    navItems = allNavItems.filter((item) => {
      if (!item.roles) return true
      if (!currentUser) return false
      return item.roles.includes(role) || role === 'ADMIN'
    })
  }

  const currentSearchParams = new URLSearchParams(location.search)
  const currentSection = currentSearchParams.get('section')

  return (
    <aside className="sidebar">
      <div className="brand-section">
        <div className="brand-logo-badge">
          <Sparkles size={20} />
        </div>
        <div>
          <h1 className="brand-title">Yến & Cà Phê ERP</h1>
          <p className="brand-subtitle">
            {isWarehouseRole ? 'Phân Hệ Quản Lý Kho' : isProductionRole ? 'Phân Hệ Quản Đốc SX' : isDistributionRole ? 'Phân Hệ Phân Phối B2B' : isDealerRole ? 'Cổng Đại Lý B2B' : 'SMB AI Enterprise'}
          </p>
        </div>
      </div>

      <nav className="nav-menu">
        {navItems.map((item, idx) => {
          const Icon = item.icon
          const customActive = item.section
            ? currentSection
              ? currentSection === item.section
              : idx === 0
            : undefined

          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-link ${(item.section ? customActive : isActive) ? 'active' : ''}`}
              end={item.to === '/'}
            >
              <Icon size={18} />
              <span>{item.label}</span>
              {item.badge && (
                <span
                  style={{
                    marginLeft: 'auto',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    background: 'rgba(16, 185, 129, 0.2)',
                    color: '#10b981',
                    padding: '2px 6px',
                    borderRadius: 10,
                  }}
                >
                  {item.badge}
                </span>
              )}
            </NavLink>
          )
        })}
      </nav>

      <div className="sidebar-footer">
        <div>Hệ thống Quản trị & AI v2.3.0</div>
        <div style={{ color: '#10b981', marginTop: 4 }}>● Bảo mật RBAC Đa Cấp</div>
      </div>
    </aside>
  )
}
