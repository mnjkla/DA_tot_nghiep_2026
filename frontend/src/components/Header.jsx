import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import {
  Database,
  LogOut,
  User,
  ShieldCheck,
  Package,
  Factory,
  ShoppingBag,
  FileSpreadsheet,
  Workflow,
  Bell,
  CheckCheck,
  Gauge,
  Sparkles,
  Key,
  Check,
  RefreshCw,
  Sun,
  Moon,
  ExternalLink,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../services/api'
import AutomationAndTaxCenterModal from './AutomationAndTaxCenterModal'

export default function Header({ dbEngine = 'SQLITE', title = 'Tổng quan hệ thống', currentUser, onLogout }) {
  const navigate = useNavigate()
  const isPostgres = dbEngine === 'POSTGRESQL'
  const [reconnecting, setReconnecting] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [modalTab, setModalTab] = useState('TAX_EXCEL')
  const [notiOpen, setNotiOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)

  // Version 1.8.0: Google Gemini AI Config Modal
  const [aiModalOpen, setAiModalOpen] = useState(false)
  const [aiConfig, setAiConfig] = useState(null)
  const [apiKeyInput, setApiKeyInput] = useState('')
  const [aiModelInput, setAiModelInput] = useState('gemini-3.1-flash-lite')
  const [savingAI, setSavingAI] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)

  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('erp_theme') || 'light'
    } catch {
      return 'light'
    }
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try {
      localStorage.setItem('erp_theme', theme)
    } catch {
      // ignore
    }
  }, [theme])

  const getNotificationRoute = (n) => {
    const text = `${n?.title || ''} ${n?.message || ''}`.toLowerCase()
    const role = currentUser?.role || 'ADMIN'
    const isKho = role === 'QUAN_LY_KHO' || role === 'WAREHOUSE_MANAGER' || role === 'PROCUREMENT'
    const isProd = role === 'QUAN_DOC_SAN_XUAT' || role === 'PRODUCTION_STAFF'
    const isDist = role === 'QUAN_LY_PHAN_PHOI'
    const isDealer = role === 'DAI_LY'

    if (isDealer) {
      if (text.includes('công nợ') || text.includes('thanh toán') || text.includes('hóa đơn')) {
        return '/dealer-portal?section=debt_invoices'
      }
      return '/dealer-portal?section=history'
    }

    if (isKho) {
      if (text.includes('thành phẩm') || text.includes('nhập kho') || text.includes('xuất kho') || text.includes('đổi trả') || text.includes('hàng lỗi') || text.includes('đại lý')) {
        return '/inventory?section=finished_goods_io'
      }
      return '/inventory?section=materials_io'
    }

    if (isProd) {
      if (text.includes('đại lý') || text.includes('thiếu hàng')) {
        return '/production?section=dealer_requests'
      }
      return '/production?section=orders'
    }

    if (isDist) {
      if (text.includes('công nợ') || text.includes('thanh toán') || text.includes('đổi trả') || text.includes('hàng lỗi')) {
        return '/distribution?section=debt_returns'
      }
      if (text.includes('đơn hàng') || text.includes('so-')) {
        return '/sales'
      }
      return '/distribution?section=requests_orders'
    }

    // ADMIN / GIAM_DOC
    if (text.includes('từ chối cấp nvl') || text.includes('yêu cầu xuất nvl') || text.includes('req-nvl')) {
      return '/production?section=orders'
    }
    if (text.includes('lệnh sx') || text.includes('sản xuất') || text.includes('xưởng') || text.includes('po-')) {
      return '/production?section=orders'
    }
    if (text.includes('đổi trả') || text.includes('hàng lỗi')) {
      return '/distribution?section=debt_returns'
    }
    if (text.includes('nguyên vật liệu') || text.includes('nvl')) {
      return '/inventory?section=materials_io'
    }
    if (text.includes('thành phẩm') || text.includes('tồn kho') || text.includes('nhập kho') || text.includes('xuất kho') || text.includes('thiếu hàng')) {
      return '/inventory?section=finished_goods_io'
    }
    if (text.includes('công nợ') || text.includes('thanh toán')) {
      return '/distribution?section=debt_returns'
    }
    if (text.includes('đại lý') || text.includes('phân phối')) {
      return '/distribution?section=requests_orders'
    }
    if (text.includes('đơn hàng') || text.includes('so-')) {
      return '/sales'
    }
    if (text.includes('chiến dịch') || text.includes('flash sale')) {
      return '/campaigns'
    }
    return '/'
  }

  const handleNotificationClick = async (n) => {
    if (!n.is_read) {
      try {
        if (api.markNotificationsRead) {
          await api.markNotificationsRead(n.notification_id, false)
        }
        setNotifications((prev) =>
          prev.map((item) => (item.notification_id === n.notification_id ? { ...item, is_read: true } : item))
        )
        setUnreadCount((prev) => Math.max(0, prev - 1))
      } catch {
        // ignore
      }
    }
    setNotiOpen(false)
    navigate(getNotificationRoute(n))
  }

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
  }

  const fetchAIConfig = () => {
    if (!api.getAIConfig) return
    api
      .getAIConfig()
      .then((cfg) => {
        setAiConfig(cfg)
        const resolved = cfg.runtime_model || cfg.active_model
        if (resolved) setAiModelInput(resolved)
      })
      .catch(() => {})
  }

  const fetchNotifications = () => {
    if (!api.getNotifications) return
    api
      .getNotifications()
      .then((res) => {
        setNotifications(res.data || [])
        setUnreadCount(Number(res.unread_count || 0))
      })
      .catch(() => {})
  }

  useEffect(() => {
    fetchNotifications()
    fetchAIConfig()
  }, [])

  const handleSaveAIConfig = async (e) => {
    e.preventDefault()
    setSavingAI(true)
    try {
      if (api.updateAIConfig) {
        const res = await api.updateAIConfig(apiKeyInput.trim(), aiModelInput)
        setAiConfig(res)
        setSaveSuccess(true)
        setTimeout(() => setSaveSuccess(false), 3000)
        setApiKeyInput('')
      }
    } catch (err) {
      alert(`Lỗi lưu cấu hình: ${err.message}`)
    } finally {
      setSavingAI(false)
    }
  }

  const handleMarkAllRead = async () => {
    try {
      if (api.markNotificationsRead) {
        await api.markNotificationsRead(null, true)
      }
      setUnreadCount(0)
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
    } catch {
      // ignore
    }
  }

  const getRoleBadge = (role) => {
    switch (role) {
      case 'ADMIN':
      case 'GIAM_DOC':
        return { label: '👑 Giám Đốc', bg: 'rgba(16, 185, 129, 0.15)', color: '#10b981', border: 'rgba(16, 185, 129, 0.3)' }
      case 'WAREHOUSE_MANAGER':
      case 'QUAN_LY_KHO':
        return { label: '📦 Trưởng Kho', bg: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', border: 'rgba(56, 189, 248, 0.3)' }
      case 'PRODUCTION_STAFF':
      case 'QUAN_DOC_SAN_XUAT':
        return { label: '🏭 Quản Đốc SX', bg: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b', border: 'rgba(245, 158, 11, 0.3)' }
      case 'QUAN_LY_PHAN_PHOI':
        return { label: '🚚 Quản Lý Phân Phối', bg: 'rgba(59, 130, 246, 0.15)', color: '#3b82f6', border: 'rgba(59, 130, 246, 0.3)' }
      case 'DAI_LY':
        return { label: '🤝 Đại Lý B2B', bg: 'rgba(16, 185, 129, 0.15)', color: '#10b981', border: 'rgba(16, 185, 129, 0.3)' }
      case 'PROCUREMENT':
        return { label: '🛒 Thu Mua NVL', bg: 'rgba(168, 85, 247, 0.15)', color: '#c084fc', border: 'rgba(168, 85, 247, 0.3)' }
      default:
        return { label: 'Nhân Viên', bg: 'rgba(255, 255, 255, 0.08)', color: '#94a3b8', border: 'var(--border-subtle)' }
    }
  }

  const roleInfo = currentUser ? getRoleBadge(currentUser.role) : null

  const handleReconnectDB = async () => {
    if (isPostgres || reconnecting) return
    setReconnecting(true)
    try {
      if (api.reconnectDB) {
        const res = await api.reconnectDB()
        if (res.success && res.active_mode === 'POSTGRESQL') {
          window.location.reload()
          return
        } else {
          alert(res.message || 'Không thể kết nối PostgreSQL. Hãy đảm bảo Docker Desktop đã bật.')
        }
      }
    } catch (err) {
      alert(`Lỗi kết nối lại CSDL: ${err.message}`)
    } finally {
      setReconnecting(false)
    }
  }

  return (
    <header className="topbar">
      <div className="topbar-left">
        <h2 className="page-title">{title}</h2>
      </div>

      <div className="topbar-right" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button
          type="button"
          onClick={() => {
            setModalTab('TAX_EXCEL')
            setModalOpen(true)
          }}
          className="btn btn-outline"
          style={{
            padding: '5px 11px',
            fontSize: '0.76rem',
            borderColor: 'rgba(16, 185, 129, 0.4)',
            color: '#34d399',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
          title="Xuất Báo Cáo Thuế GTGT (.xlsx 4 Sheet) & Lưu trữ chống thất thoát"
        >
          <FileSpreadsheet size={14} />
          <span>Báo Cáo Thuế & Excel</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setModalTab('N8N_ENGINE')
            setModalOpen(true)
          }}
          className="btn btn-outline"
          style={{
            padding: '5px 11px',
            fontSize: '0.76rem',
            borderColor: 'rgba(56, 189, 248, 0.4)',
            color: '#38bdf8',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
          title="Trung Tâm Tự Động Hóa n8n (3 Workflows & Nhật ký Webhook)"
        >
          <Workflow size={14} />
          <span>n8n Automation</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setModalTab('LOAD_BENCHMARK')
            setModalOpen(true)
          }}
          className="btn btn-outline"
          style={{
            padding: '5px 11px',
            fontSize: '0.76rem',
            borderColor: 'rgba(245, 158, 11, 0.45)',
            color: '#fbbf24',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
          title="Kiểm thử Độ Tải & Hiệu Năng Chịu Tải Web (Load Benchmark)"
        >
          <Gauge size={14} />
          <span>Test Độ Tải</span>
        </button>

        {/* Nút Cấu Hình Google Gemini AI & RAG Engine (Version 1.8.0) */}
        <button
          type="button"
          onClick={() => {
            fetchAIConfig()
            setAiModalOpen(true)
          }}
          className="btn btn-outline"
          style={{
            padding: '5px 11px',
            fontSize: '0.76rem',
            borderColor: aiConfig?.gemini_configured ? 'rgba(168, 85, 247, 0.45)' : 'var(--border-subtle)',
            color: aiConfig?.gemini_configured ? '#9333ea' : 'var(--text-muted)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
          title="Cấu hình Google Gemini API Key & RAG Context Engine"
        >
          <Sparkles size={14} color={aiConfig?.gemini_configured ? '#c084fc' : '#94a3b8'} />
          <span>{aiConfig?.gemini_configured ? 'Gemini AI (Online)' : 'Gemini AI'}</span>
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: aiConfig?.gemini_configured ? '#10b981' : '#f59e0b',
            }}
          />
        </button>

        {/* Nút chuyển đổi giao diện Sáng / Tối */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Chuyển giao diện Sáng / Tối"
          title={theme === 'light' ? 'Chuyển sang giao diện Tối (Dark Mode)' : 'Chuyển sang giao diện Sáng (Light Mode)'}
          className="btn btn-outline"
          style={{
            padding: '6px 11px',
            fontSize: '0.76rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          {theme === 'light' ? <Moon size={14} /> : <Sun size={14} color="#fbbf24" />}
          <span>{theme === 'light' ? 'Tối' : 'Sáng'}</span>
        </button>

        {/* Chuông Thông Báo Real-time (Notification Bell) */}
        <button
          type="button"
          aria-label="Chuông thông báo"
          title="Chuông thông báo hệ thống"
          onClick={() => {
            if (!notiOpen) fetchNotifications()
            setNotiOpen((prev) => !prev)
          }}
          style={{
            position: 'relative',
            width: 36,
            height: 36,
            borderRadius: 10,
            background: notiOpen ? 'rgba(16, 185, 129, 0.2)' : 'var(--bg-elevated)',
            border: notiOpen ? '1px solid #10b981' : '1px solid var(--border-subtle)',
            color: 'var(--text-main)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <Bell size={16} />
          {unreadCount > 0 && (
            <span
              style={{
                position: 'absolute',
                top: -4,
                right: -4,
                minWidth: 18,
                height: 18,
                padding: '0 5px',
                borderRadius: 10,
                background: '#ef4444',
                color: '#ffffff',
                fontSize: '0.68rem',
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 2px 8px rgba(239, 68, 68, 0.6)',
              }}
            >
              {unreadCount}
            </span>
          )}
        </button>

        <div
          className={`db-badge ${isPostgres ? 'postgres' : 'sqlite'}`}
          onClick={handleReconnectDB}
          style={{ cursor: isPostgres ? 'default' : 'pointer' }}
          title={isPostgres ? 'Đang kết nối PostgreSQL Container' : 'Đang chạy SQLite Fallback. Bấm để kết nối lại PostgreSQL sau khi bật Docker'}
        >
          <span className="status-dot"></span>
          {reconnecting ? <RefreshCw size={14} className="animate-spin" /> : <Database size={14} />}
          <span>DB: {isPostgres ? 'PostgreSQL' : (reconnecting ? 'Đang kết nối...' : 'SQLite (Bấm kết nối lại)')}</span>
        </div>

        {currentUser ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                padding: '4px 10px',
              }}
            >
              <div
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: '50%',
                  background: 'rgba(16, 185, 129, 0.2)',
                  color: '#10b981',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                }}
              >
                <User size={14} />
              </div>

              <div>
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-main)', lineHeight: 1.2 }}>
                  {currentUser.full_name}
                </div>
                <div
                  style={{
                    fontSize: '0.68rem',
                    color: roleInfo.color,
                    fontWeight: 700,
                  }}
                >
                  {roleInfo.label}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="btn btn-outline"
              style={{
                padding: '6px 10px',
                fontSize: '0.75rem',
                color: '#f87171',
                borderColor: 'rgba(239, 68, 68, 0.3)',
              }}
              title="Đăng xuất khỏi hệ thống"
            >
              <LogOut size={14} />
              <span>Thoát</span>
            </button>
          </div>
        ) : (
          <Link
            to="/login"
            className="btn btn-primary"
            style={{ padding: '6px 14px', fontSize: '0.8rem' }}
          >
            <User size={14} />
            <span>Đăng Nhập</span>
          </Link>
        )}
      </div>

      <AutomationAndTaxCenterModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false)
          fetchNotifications()
        }}
        initialTab={modalTab}
      />

      {notiOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9998,
            }}
            onClick={() => setNotiOpen(false)}
          >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  position: 'fixed',
                  top: 68,
                  right: 24,
                  width: 400,
                  maxHeight: 480,
                  background: 'var(--bg-surface)',
                  border: '1px solid rgba(16, 185, 129, 0.45)',
                  borderRadius: 14,
                  boxShadow: 'var(--shadow-md)',
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    padding: '12px 16px',
                    borderBottom: '1px solid var(--border-subtle)',
                    background: 'var(--bg-elevated)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Bell size={15} color="#10b981" />
                    <span>Trung Tâm Thông Báo & Cảnh Báo ({notifications.length})</span>
                  </div>
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#34d399',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <CheckCheck size={14} />
                  <span>Đọc tất cả</span>
                </button>
              </div>

              <div style={{ overflowY: 'auto', flex: 1, padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {notifications.length === 0 ? (
                  <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-dim)', fontSize: '0.82rem' }}>
                    Chưa có thông báo mới.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <button
                      type="button"
                      key={n.notification_id}
                      onClick={() => handleNotificationClick(n)}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        cursor: 'pointer',
                        padding: '10px 12px',
                        borderRadius: 10,
                        background: n.is_read ? 'var(--bg-elevated)' : 'rgba(16, 185, 129, 0.12)',
                        border:
                          n.severity === 'CRITICAL'
                            ? '1px solid rgba(239, 68, 68, 0.45)'
                            : n.is_read
                            ? '1px solid var(--border-subtle)'
                            : '1px solid rgba(16, 185, 129, 0.35)',
                        transition: 'transform 0.15s ease, border-color 0.15s ease',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <span
                          style={{
                            fontWeight: 700,
                            fontSize: '0.82rem',
                            color: n.severity === 'CRITICAL' ? '#ef4444' : 'var(--text-main)',
                          }}
                        >
                          {n.title}
                        </span>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-dim)', flexShrink: 0 }}>
                          {String(n.created_at || '').slice(11, 19)}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.77rem', color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.4 }}>
                        {n.message}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4, marginTop: 6, fontSize: '0.71rem', fontWeight: 600, color: 'var(--primary)' }}>
                        <span>Mở phân hệ liên quan</span>
                        <ExternalLink size={11} />
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* MODAL CẤU HÌNH GOOGLE GEMINI AI & RAG (VERSION 1.8.0) */}
      {aiModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0, 0, 0, 0.7)',
              backdropFilter: 'blur(6px)',
              zIndex: 99999,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
            }}
            onClick={() => setAiModalOpen(false)}
          >
            <div
              style={{
                width: '100%',
                maxWidth: 520,
                background: '#0f172a',
                border: '1px solid rgba(168, 85, 247, 0.4)',
                borderRadius: 14,
                boxShadow: '0 16px 48px rgba(0, 0, 0, 0.7)',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div
                style={{
                  padding: '16px 20px',
                  background: 'linear-gradient(135deg, rgba(168, 85, 247, 0.15), rgba(15, 23, 42, 0.95))',
                  borderBottom: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Sparkles size={20} color="#c084fc" />
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#f8fafc' }}>
                      Cấu Hình Google Gemini AI & Hybrid RAG
                    </h3>
                    <p style={{ margin: 0, fontSize: '0.74rem', color: '#94a3b8' }}>
                      Kích hoạt trí tuệ nhân tạo thế hệ mới hiểu sâu ngữ cảnh CSDL ERP
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAiModalOpen(false)}
                  style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 4 }}
                >
                  ✕
                </button>
              </div>

              {/* Body */}
              <form onSubmit={handleSaveAIConfig} style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
                {/* Trạng thái hiện tại */}
                <div
                  style={{
                    background: 'rgba(30, 41, 59, 0.6)',
                    borderRadius: 10,
                    padding: 12,
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Chế độ vận hành hiện tại:</div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem', color: aiConfig?.gemini_configured ? '#34d399' : '#fbbf24', marginTop: 2 }}>
                      {aiConfig?.gemini_configured ? '🟢 Google Gemini Cloud AI (Trực Tuyến)' : '🟡 Semantic RAG Engine (Nội Bộ / Offline)'}
                    </div>
                  </div>
                  {aiConfig?.masked_key && (
                    <span style={{ fontSize: '0.72rem', color: '#94a3b8', background: 'rgba(15, 23, 42, 0.8)', padding: '4px 8px', borderRadius: 6 }}>
                      Key: {aiConfig.masked_key}
                    </span>
                  )}
                </div>

                {saveSuccess && (
                  <div
                    style={{
                      background: 'rgba(16, 185, 129, 0.15)',
                      border: '1px solid rgba(16, 185, 129, 0.4)',
                      borderRadius: 8,
                      padding: '8px 12px',
                      color: '#34d399',
                      fontSize: '0.82rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Check size={16} /> Đã cập nhật và lưu cấu hình Gemini AI thành công!
                  </div>
                )}

                <div>
                  <label style={{ fontSize: '0.78rem', color: '#cbd5e1', display: 'block', marginBottom: 6 }}>
                    Gemini API Key (Google AI Studio)
                  </label>
                  <div style={{ position: 'relative' }}>
                    <Key size={16} style={{ position: 'absolute', left: 12, top: 12, color: '#94a3b8' }} />
                    <input
                      type="password"
                      className="input-control"
                      placeholder="Dán mã API Key (AIzaSy...)"
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      style={{ paddingLeft: 38, height: 40, fontSize: '0.85rem' }}
                    />
                  </div>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: 4 }}>
                    Lấy miễn phí tại: <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" style={{ color: '#38bdf8' }}>aistudio.google.com/app/apikey</a>. Nếu bỏ trống, hệ thống sẽ tự động dùng bộ Semantic RAG Engine nội bộ.
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '0.78rem', color: '#cbd5e1', display: 'block', marginBottom: 6 }}>
                    Mô hình suy luận (Model Selection)
                  </label>
                  <select
                    className="input-control"
                    value={aiModelInput}
                    onChange={(e) => setAiModelInput(e.target.value)}
                    style={{ height: 40, fontSize: '0.85rem' }}
                  >
                    <option value="gemini-3.1-flash-lite">Google Gemini 3.1 Flash-Lite (Khuyên dùng - Nhanh, ổn định)</option>
                    <option value="gemini-flash-lite-latest">Google Gemini Flash-Lite Latest (Tự cập nhật mới nhất)</option>
                    <option value="gemini-3-flash-preview">Google Gemini 3 Flash Preview (Suy luận sâu)</option>
                    <option value="gemini-pro-latest">Google Gemini Pro Latest (Tác vụ phức tạp)</option>
                  </select>
                </div>

                <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 8 }}>
                  <button
                    type="button"
                    onClick={() => setAiModalOpen(false)}
                    className="btn btn-outline"
                    style={{ fontSize: '0.82rem', padding: '8px 16px' }}
                  >
                    Đóng
                  </button>
                  <button
                    type="submit"
                    disabled={savingAI}
                    className="btn btn-primary"
                    style={{
                      background: 'linear-gradient(135deg, #a855f7, #7c3aed)',
                      border: 'none',
                      fontSize: '0.82rem',
                      padding: '8px 18px',
                      fontWeight: 700,
                    }}
                  >
                    {savingAI ? 'Đang lưu...' : 'Lưu Cấu Hình Gemini AI'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </header>
  )
}

