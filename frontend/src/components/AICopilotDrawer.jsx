import React, { useState, useEffect } from 'react'
import { Bot, Send, X, Sparkles, Loader2, ShieldAlert, ShieldCheck } from 'lucide-react'
import { api } from '../services/api'

const ROLE_COPILOT_CONFIG = {
  ADMIN: {
    badge: '👑 Admin Quản Trị',
    scope: 'Toàn quyền tra cứu & điều hành',
    themeColor: '#38bdf8',
    welcome: 'Xin chào Quản trị viên! Tôi sẵn sàng hỗ trợ bạn tra cứu toàn diện doanh thu, lợi nhuận, tồn kho, sản xuất và công nợ trên toàn hệ thống.',
    chips: [
      '📊 Doanh thu & lợi nhuận tháng này',
      '⚠️ Mặt hàng nào cảnh báo sắp hết kho?',
      '🏭 Tiến độ các lệnh sản xuất',
      '👥 Tổng dư nợ đại lý',
      'Định mức BOM Yến chưng đường phèn',
    ],
  },
  GIAM_DOC: {
    badge: '👑 Giám Đốc Điều Hành',
    scope: 'Toàn quyền tra cứu & điều hành (Doanh thu, Lợi nhuận, Kho & Sản xuất)',
    themeColor: '#10b981',
    welcome: 'Kính chào Giám Đốc! Tôi sẵn sàng báo cáo các chỉ số tài chính, doanh thu, lợi nhuận ròng, doanh số đại lý, tiến độ sản xuất và tình hình tồn kho thực tế.',
    chips: [
      '📊 Tổng doanh thu & lợi nhuận tới tháng 10',
      '📈 Doanh thu & lợi nhuận từng tháng năm 2026',
      'Xem sản phẩm bán chạy nhất tháng',
      '⚠️ Cảnh báo tồn kho thành phẩm',
      '🏭 Tiến độ các xưởng sản xuất',
      'Chính sách chiết khấu đại lý B2B',
    ],
  },
  QUAN_LY_KHO: {
    badge: '📦 Quản Lý Kho',
    scope: 'Phạm vi: Tồn kho TP, NVL & Nhập/Xuất',
    themeColor: '#f59e0b',
    welcome: 'Xin chào Quản lý kho! Tôi hỗ trợ bạn kiểm tra tồn kho thành phẩm theo lô, số lượng nguyên vật liệu khả dụng và cảnh báo thiếu hàng.',
    chips: [
      '📦 trong kho có gì?',
      'còn tồn những gì?',
      '🌾 Kiểm tra tồn kho nguyên vật liệu',
      '⚠️ Mặt hàng nào dưới mức an toàn?',
      'Phiếu xuất kho gần nhất',
    ],
  },
  QUAN_DOC_SAN_XUAT: {
    badge: '🏭 Quản Đốc Sản Xuất',
    scope: 'Phạm vi: Lệnh SX, Định mức BOM & Xưởng',
    themeColor: '#a855f7',
    welcome: 'Xin chào Quản đốc! Tôi hỗ trợ bạn theo dõi tiến độ các lệnh sản xuất, tra cứu định mức BOM và lượng nguyên vật liệu cần tiêu hao.',
    chips: [
      '🏭 Các lệnh sản xuất đang chạy',
      '🥣 Định mức BOM Yến chưng đường phèn',
      '🌾 Nguyên liệu còn đủ cho mẻ tới không?',
      'tiến độ xưởng sản xuất',
    ],
  },
  QUAN_LY_PHAN_PHOI: {
    badge: '🚚 Quản Lý Phân Phối',
    scope: 'Phạm vi: Đơn hàng, Tồn kho & Đại lý',
    themeColor: '#3b82f6',
    welcome: 'Xin chào Quản lý phân phối! Tôi hỗ trợ bạn tra cứu các đơn hàng mới, thành phẩm sẵn sàng xuất kho và hạn mức công nợ của hệ thống đại lý.',
    chips: [
      '🛍️ Thành phẩm có sẵn để giao',
      '🤝 Chính sách chiết khấu đại lý',
      'Kiểm tra đơn hàng đại lý',
      'Sản phẩm bán chạy nhất tháng',
    ],
  },
  DAI_LY: {
    badge: '🛍️ Đại Lý / Khách Hàng',
    scope: 'Phạm vi: Sản phẩm, Giá sỉ & Đơn cá nhân',
    themeColor: '#ec4899',
    welcome: 'Kính chào Quý đối tác! Tôi hỗ trợ bạn tra cứu thông tin sản phẩm, chính sách giá sỉ theo thùng, ưu đãi đại lý VIP và tư vấn sức khỏe.',
    chips: [
      '🤝 Chính sách chiết khấu sỉ theo thùng',
      '🌿 Công dụng yến lọ chưng đường phèn',
      'Giá sỉ nước yến lon',
      'Cà phê phin giấy Cầu Đất',
    ],
  },
}

export default function AICopilotDrawer({ currentUser }) {
  const [isOpen, setIsOpen] = useState(false)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)

  // Resolve current active role
  const resolvedRole = (() => {
    if (currentUser?.role) return currentUser.role.toUpperCase()
    try {
      const stored = localStorage.getItem('erp_user')
      if (stored) {
        const u = JSON.parse(stored)
        if (u?.role) return u.role.toUpperCase()
      }
    } catch (_) {}
    return 'GIAM_DOC'
  })()

  const config = ROLE_COPILOT_CONFIG[resolvedRole] || ROLE_COPILOT_CONFIG.GIAM_DOC

  const [messages, setMessages] = useState([
    {
      sender: 'bot',
      text: config.welcome,
    },
  ])

  // Update initial message and chips when role changes
  useEffect(() => {
    setMessages([
      {
        sender: 'bot',
        text: config.welcome,
      },
    ])
  }, [resolvedRole])

  const handleSend = async (questionText) => {
    const query = (questionText || input).trim()
    if (!query || loading) return

    const userMsg = { sender: 'user', text: query }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setLoading(true)

    try {
      const res = await api.askAIChat(query, resolvedRole)
      setMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          text: res.answer,
          sources: res.sources || [],
          model_used: res.model_used || 'Semantic RAG Engine',
          denied: res.denied || false,
        },
      ])
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { sender: 'bot', text: `⚠️ Lỗi kết nối trợ lý AI: ${err.message}` },
      ])
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <button
        type="button"
        className="ai-copilot-btn"
        onClick={() => setIsOpen(true)}
      >
        <Sparkles size={18} />
        <span>AI Copilot</span>
      </button>

      {isOpen && (
        <>
          <div
            className="ai-drawer-overlay"
            onClick={() => setIsOpen(false)}
          />
          <div className="ai-drawer" role="dialog" aria-label="AI Assistant Drawer">
            <div className="ai-drawer-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Bot size={22} color={config.themeColor} />
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <h3 style={{ fontSize: '0.95rem', fontWeight: 700, margin: 0 }}>Trợ lý AI Doanh Nghiệp</h3>
                    <span
                      style={{
                        fontSize: '0.65rem',
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: '12px',
                        background: `${config.themeColor}22`,
                        color: config.themeColor,
                        border: `1px solid ${config.themeColor}55`,
                      }}
                    >
                      {config.badge}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.72rem', color: '#94a3b8', margin: '2px 0 0 0' }}>
                    {config.scope}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: '6px 8px', borderRadius: '50%' }}
                onClick={() => setIsOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="ai-drawer-messages">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`ai-msg ${m.sender}`}
                  style={
                    m.denied
                      ? {
                          borderLeft: '3px solid #ef4444',
                          background: 'rgba(239, 68, 68, 0.08)',
                        }
                      : {}
                  }
                >
                  <div style={{ whiteSpace: 'pre-line', lineHeight: 1.5 }}>
                    {m.denied && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6, color: '#f87171', fontWeight: 600, fontSize: '0.8rem' }}>
                        <ShieldAlert size={16} />
                        <span>Phân Quyền Giới Hạn</span>
                      </div>
                    )}
                    {m.text}
                  </div>
                  {m.sender === 'bot' && (m.sources?.length > 0 || m.model_used) && (
                    <div
                      style={{
                        marginTop: 8,
                        paddingTop: 6,
                        borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                        fontSize: '0.68rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 6,
                      }}
                    >
                      <span style={{ color: m.denied ? '#f87171' : '#34d399', fontWeight: 600 }}>
                        {m.denied ? '🛡️ RBAC Guardrail' : `⚡ ${m.model_used || 'Semantic RAG'}`}
                      </span>
                      {m.sources && m.sources.length > 0 && (
                        <span style={{ color: '#94a3b8' }}>
                          Nguồn: <code style={{ color: m.denied ? '#fca5a5' : '#38bdf8' }}>{m.sources.join(', ')}</code>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ))}
              {loading && (
                <div className="ai-msg bot" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Đang đối chiếu thẩm quyền & tra cứu CSDL...</span>
                </div>
              )}
            </div>

            <div className="quick-chips-wrapper">
              {config.chips.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="quick-chip"
                  onClick={() => handleSend(p)}
                >
                  {p}
                </button>
              ))}
            </div>

            <form
              className="ai-drawer-input"
              onSubmit={(e) => {
                e.preventDefault()
                handleSend()
              }}
            >
              <input
                type="text"
                placeholder={`Hỏi tra cứu với quyền ${config.badge}...`}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={loading}
              />
              <button
                type="submit"
                className="btn btn-primary"
                style={{ padding: '0 16px' }}
                disabled={loading}
              >
                <Send size={16} />
              </button>
            </form>
          </div>
        </>
      )}
    </>
  )
}
