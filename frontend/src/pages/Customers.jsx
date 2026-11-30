import React, { useEffect, useState } from 'react'
import {
  Users,
  AlertCircle,
  Download,
  DollarSign,
  CheckCircle2,
  Search,
  UserCheck,
  ShieldCheck,
  Building,
  Mail,
  Phone,
  Eye,
  Edit2,
  X,
  CreditCard,
  MapPin,
  Key,
  Lock,
  Unlock,
  UserPlus,
  PlusCircle,
  Copy,
  Check,
  RotateCcw,
  ArrowRightLeft,
} from 'lucide-react'
import { api } from '../services/api'
import SortableHeader, { useTableSort, sortArrayByField } from '../components/SortableHeader'

const DEFAULT_INTERNAL_STAFF = [
  { user_id: 1, username: 'admin', full_name: 'Nguyễn Văn Admin', role: 'ADMIN', role_name: 'Quản Trị Viên Tối Cao', email: 'admin@yencafe.vn', phone: '0901 000 001', status: 'ACTIVE' },
  { user_id: 2, username: 'giamdoc', full_name: 'Trần Văn Giám Đốc', role: 'GIAM_DOC', role_name: 'Giám Đốc Điều Hành', email: 'giamdoc@yencafe.vn', phone: '0901 000 002', status: 'ACTIVE' },
  { user_id: 3, username: 'sanxuat', full_name: 'Lê Văn Sản Xuất', role: 'QUAN_DOC_SAN_XUAT', role_name: 'Quản Đốc Sản Xuất', email: 'sanxuat@yencafe.vn', phone: '0901 000 003', status: 'ACTIVE' },
  { user_id: 4, username: 'sx', full_name: 'Vũ Thị Kỹ Thuật SX', role: 'PRODUCTION_STAFF', role_name: 'Kỹ Sư Sản Xuất & Xưởng', email: 'sx@yencafe.vn', phone: '0901 000 004', status: 'ACTIVE' },
  { user_id: 5, username: 'kho', full_name: 'Nguyễn Văn Kho', role: 'QUAN_LY_KHO', role_name: 'Trưởng Kho & Logistics', email: 'kho@yencafe.vn', phone: '0901 000 005', status: 'ACTIVE' },
  { user_id: 6, username: 'thumua', full_name: 'Phạm Thị Mua', role: 'PROCUREMENT', role_name: 'Phụ Trách Thu Mua NVL', email: 'thumua@yencafe.vn', phone: '0901 000 006', status: 'ACTIVE' },
  { user_id: 7, username: 'phanphoi', full_name: 'Hoàng Văn Phân Phối', role: 'QUAN_LY_PHAN_PHOI', role_name: 'Quản Lý Kênh B2B', email: 'phanphoi@yencafe.vn', phone: '0901 000 007', status: 'ACTIVE' },
  { user_id: 8, username: 'tiepthi1', full_name: 'Đặng Tiếp Thị Vùng 1', role: 'TIEP_THI', role_name: 'Chuyên Viên Tiếp Thị Miền Nam', email: 'tiepthi1@yencafe.vn', phone: '0901 000 008', status: 'ACTIVE' },
  { user_id: 9, username: 'daily1', full_name: 'Chủ Đại Lý Cấp 1 Đông Sài Gòn', role: 'DAI_LY', role_name: 'Đại Lý Phân Phối Đối Tác', email: 'daily1@yencafe.vn', phone: '0901 000 009', status: 'ACTIVE' },
]

export default function Customers({ addToast, currentUser }) {
  const isAdmin = currentUser?.role === 'ADMIN'
  const [activeTab, setActiveTab] = useState('customers') // 'customers' | 'staff'
  const [customers, setCustomers] = useState([])
  const [staffList, setStaffList] = useState(DEFAULT_INTERNAL_STAFF)
  const [loading, setLoading] = useState(true)

  // Search & Filter (GD_02)
  const [customerSearch, setCustomerSearch] = useState('')
  const [staffSearch, setStaffSearch] = useState('')

  // Modal Thu hồi nợ
  const [settlingCustomer, setSettlingCustomer] = useState(null)
  const [settleAmount, setSettleAmount] = useState(0)
  const [settleNotes, setSettleNotes] = useState('Thu hồi công nợ đại lý B2B qua chuyển khoản')

  // PP_03: Modal Xem chi tiết & Chỉnh sửa hồ sơ khách hàng/đại lý
  const [viewingCustomer, setViewingCustomer] = useState(null)
  const [editingCustomer, setEditingCustomer] = useState(null)
  const [custEditForm, setCustEditForm] = useState({
    customer_name: '',
    customer_type: 'AGENT',
    phone: '',
    email: '',
    address: '',
    credit_limit: 100000000,
  })

  // Cấp tài khoản B2B cho Đại lý
  const [provisioningCustomer, setProvisioningCustomer] = useState(null)
  const [provisionForm, setProvisionForm] = useState({
    username: '',
    password: 'daily123',
    full_name: '',
    email: '',
  })

  // Thêm mới Đại Lý / Khách hàng B2B
  const [createCustModalOpen, setCreateCustModalOpen] = useState(false)
  const [custCreateForm, setCustCreateForm] = useState({
    customer_code: '',
    customer_name: '',
    customer_type: 'AGENT',
    phone: '',
    email: '',
    address: '',
    credit_limit: 100000000,
    auto_provision: true,
  })

  // Xem chi tiết & Quản lý tài khoản B2B của Đại lý
  const [accountDetailCustomer, setAccountDetailCustomer] = useState(null)
  const [copiedField, setCopiedField] = useState(null)

  // Phân quyền tiếp quản đại lý & Lọc theo nhân viên tiếp thị
  const [marketingStaffList, setMarketingStaffList] = useState([])
  const [selectedStaffFilter, setSelectedStaffFilter] = useState('')
  const [transferModalOpen, setTransferModalOpen] = useState(false)
  const [transferTargetCustomer, setTransferTargetCustomer] = useState(null)
  const [transferForm, setTransferForm] = useState({
    new_staff_user_id: '',
    update_region: true,
    notes: 'Bàn giao quyền tiếp quản địa bàn đại lý',
  })

  // Quản lý tài khoản User (Admin)
  const [userModalOpen, setUserModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState(null)
  const [userForm, setUserForm] = useState({
    username: '',
    password: '',
    full_name: '',
    role: 'QUAN_LY_KHO',
    email: '',
  })

  const { sortConfig: custSort, handleSort: handleCustSort } = useTableSort('customer_id', 'asc')
  const { sortConfig: staffSort, handleSort: handleStaffSort } = useTableSort('user_id', 'asc')

  const fetchCustomers = (staffId = null) => {
    setLoading(true)
    const effectiveStaffId = staffId !== null ? staffId : (selectedStaffFilter || null)
    api
      .getCustomers(effectiveStaffId)
      .then((res) => setCustomers(res.data || []))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false))
  }

  const fetchMarketingStaff = () => {
    api
      .getMarketingStaff()
      .then((res) => setMarketingStaffList(res.data || []))
      .catch((err) => console.error(err))
  }

  const fetchStaff = () => {
    if (!isAdmin) return
    api
      .getUsers()
      .then((res) => {
        if (res.data && res.data.length > 0) {
          const roleLabels = {
            ADMIN: 'Quản Trị Viên Tối Cao',
            GIAM_DOC: 'Giám Đốc Điều Hành',
            QUAN_DOC_SAN_XUAT: 'Quản Đốc Sản Xuất',
            PRODUCTION_STAFF: 'Kỹ Sư Sản Xuất & Xưởng',
            QUAN_LY_KHO: 'Trưởng Kho & Logistics',
            WAREHOUSE_MANAGER: 'Trưởng Kho & Logistics',
            PROCUREMENT: 'Phụ Trách Thu Mua NVL',
            QUAN_LY_PHAN_PHOI: 'Quản Lý Kênh B2B',
            TIEP_THI: 'Chuyên Viên Tiếp Thị',
            DAI_LY: 'Đại Lý Phân Phối B2B',
          }
          const mapped = res.data.map((u) => ({
            ...u,
            role_name: roleLabels[u.role] || u.role,
          }))
          setStaffList(mapped)
        }
      })
      .catch((err) => console.error(err))
  }

  useEffect(() => {
    fetchCustomers()
    fetchMarketingStaff()
    if (isAdmin) {
      fetchStaff()
    }
  }, [isAdmin])

  useEffect(() => {
    if (!isAdmin && activeTab !== 'customers') {
      setActiveTab('customers')
    }
  }, [isAdmin, activeTab])

  const handleOpenProvision = (c) => {
    const rawCode = (c.customer_code || c.customer_name || 'dl')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 10)
    setProvisioningCustomer(c)
    setProvisionForm({
      username: `dl_${rawCode}`,
      password: 'daily123',
      full_name: c.customer_name,
      email: c.email || '',
    })
  }

  const handleConfirmProvision = async (e) => {
    e.preventDefault()
    if (!provisioningCustomer) return
    try {
      const res = await api.provisionDealerAccount(provisioningCustomer.customer_id, provisionForm)
      addToast && addToast(res.message || 'Cấp tài khoản đại lý thành công!', 'success')
      setProvisioningCustomer(null)
      fetchCustomers()
      fetchStaff()
    } catch (err) {
      addToast && addToast(err.message || 'Lỗi cấp tài khoản đại lý', 'error')
    }
  }

  const handleToggleUserStatus = async (user) => {
    if (user.username === 'admin') {
      addToast && addToast('Không thể khóa tài khoản Quản trị viên (Admin) mặc định', 'error')
      return
    }
    const nextStatus = user.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE'
    const confirmMsg =
      nextStatus === 'LOCKED'
        ? `Bạn có chắc chắn muốn KHÓA tài khoản [${user.username}] không? Người dùng này sẽ bị chặn đăng nhập ngay lập tức.`
        : `Bạn có muốn MỞ KHÓA tài khoản [${user.username}] không?`
    if (!window.confirm(confirmMsg)) return

    try {
      const res = await api.updateUserStatus(user.user_id, nextStatus)
      addToast && addToast(res.message, 'success')
      fetchStaff()
      fetchCustomers()
    } catch (err) {
      addToast && addToast(err.message || 'Lỗi cập nhật trạng thái tài khoản', 'error')
    }
  }

  const handleOpenCreateUser = () => {
    setEditingUser(null)
    setUserForm({
      username: '',
      password: '',
      full_name: '',
      role: 'QUAN_LY_KHO',
      email: '',
    })
    setUserModalOpen(true)
  }

  const handleOpenEditUser = (u) => {
    setEditingUser(u)
    setUserForm({
      username: u.username,
      password: '',
      full_name: u.full_name,
      role: u.role,
      email: u.email || '',
    })
    setUserModalOpen(true)
  }

  const handleSaveUser = async (e) => {
    e.preventDefault()
    try {
      if (editingUser) {
        const payload = {
          full_name: userForm.full_name,
          role: userForm.role,
          email: userForm.email,
        }
        if (userForm.password && userForm.password.trim()) {
          payload.password = userForm.password.trim()
        }
        const res = await api.updateUser(editingUser.user_id, payload)
        addToast && addToast(res.message, 'success')
      } else {
        const res = await api.createUser(userForm)
        addToast && addToast(res.message, 'success')
      }
      setUserModalOpen(false)
      fetchStaff()
    } catch (err) {
      addToast && addToast(err.message || 'Lỗi lưu thông tin tài khoản', 'error')
    }
  }

  const handleOpenSettle = (c) => {
    setSettlingCustomer(c)
    setSettleAmount(Number(c.current_debt || 0) || 1000000)
  }

  const handleConfirmSettle = async (e) => {
    e.preventDefault()
    if (!settlingCustomer) return
    try {
      const res = await api.settleCustomerDebt(settlingCustomer.customer_id, {
        amount: Number(settleAmount),
        payment_method: 'BANK_TRANSFER',
        notes: settleNotes,
      })
      addToast && addToast(res.message, 'success')
      setSettlingCustomer(null)
      fetchCustomers()
    } catch (err) {
      addToast && addToast(err.message || 'Lỗi thu hồi công nợ', 'error')
    }
  }

  // Khởi tạo Đại Lý / Khách Hàng mới
  const handleOpenCreateCustomer = () => {
    const nextCode = `DL${String(customers.length + 1).padStart(3, '0')}`
    setCustCreateForm({
      customer_code: nextCode,
      customer_name: '',
      customer_type: 'AGENT',
      phone: '',
      email: '',
      address: '',
      credit_limit: 100000000,
      auto_provision: true,
    })
    setCreateCustModalOpen(true)
  }

  const handleSaveCreateCustomer = async (e) => {
    e.preventDefault()
    try {
      const res = await api.createCustomer(custCreateForm)
      if (res.data?.success) {
        addToast?.(
          res.data?.account_provisioned
            ? `✅ Tạo đại lý & Cấp tài khoản ${res.data.account_provisioned.username} thành công!`
            : '✅ Tạo đại lý / đối tác mới thành công!',
          'success'
        )
        setCreateCustModalOpen(false)
        fetchCustomers()
      } else {
        addToast?.(res.data?.message || 'Không thể tạo đại lý', 'error')
      }
    } catch (err) {
      addToast?.(err.response?.data?.detail || err.message || 'Lỗi khi tạo đại lý', 'error')
    }
  }

  // PP_03: Mở modal chỉnh sửa
  const handleOpenEditCustomer = (c) => {
    setEditingCustomer(c)
    setCustEditForm({
      customer_name: c.customer_name || '',
      customer_type: c.customer_type || 'AGENT',
      phone: c.phone || '',
      email: c.email || '',
      address: c.address || '',
      credit_limit: Number(c.credit_limit || 0),
    })
  }

  // Xem chi tiết & Quản lý tài khoản B2B Đại lý
  const handleOpenAccountDetails = (c) => {
    setAccountDetailCustomer(c)
    setCopiedField(null)
  }

  const handleCopyText = (text, fieldName) => {
    navigator.clipboard.writeText(text)
    setCopiedField(fieldName)
    addToast?.(`Đã sao chép ${fieldName} vào bộ nhớ tạm!`, 'success')
    setTimeout(() => setCopiedField(null), 2500)
  }

  const handleResetPassword = async (c) => {
    if (!window.confirm(`Bạn có chắc chắn muốn đặt lại mật khẩu cho đại lý [${c.customer_name}] về mặc định 'daily123'?`)) {
      return
    }
    try {
      const res = await api.resetDealerPassword(c.customer_id)
      addToast?.(res.message || 'Đặt lại mật khẩu thành công!', 'success')
      fetchCustomers()
    } catch (err) {
      addToast?.(err.message || 'Lỗi khi đặt lại mật khẩu', 'error')
    }
  }

  const handleToggleLockAccount = async (c) => {
    const isCurrentlyLocked = c.account_status === 'LOCKED'
    const newStatus = isCurrentlyLocked ? 'ACTIVE' : 'LOCKED'
    const actionText = isCurrentlyLocked ? 'Mở khóa' : 'Khóa'
    if (!window.confirm(`Bạn có chắc chắn muốn ${actionText} tài khoản [${c.account_username}] của đại lý ${c.customer_name}?`)) {
      return
    }
    try {
      const res = await api.updateUserStatus(c.account_user_id, { status: newStatus })
      addToast?.(res.message || `Đã ${actionText} tài khoản thành công!`, 'success')
      setAccountDetailCustomer((prev) => (prev ? { ...prev, account_status: newStatus } : null))
      fetchCustomers()
    } catch (err) {
      addToast?.(err.message || 'Lỗi khi cập nhật trạng thái tài khoản', 'error')
    }
  }

  const handleCopyHandover = (c) => {
    const loginUrl = `${window.location.origin}/login`
    const handoverText = `[CỔNG ĐẠI LÝ B2B - YẾN & CÀ PHÊ ERP]\nKính gửi Quý đại lý: ${c.customer_name}\nThông tin tài khoản đăng nhập Cổng Đại Lý B2B:\n- Địa chỉ đăng nhập: ${loginUrl}\n- Tên đăng nhập: ${c.account_username}\n- Mật khẩu khởi tạo: daily123\n(Lưu ý: Quý đại lý vui lòng đổi mật khẩu sau khi đăng nhập lần đầu để bảo mật tài khoản)`
    navigator.clipboard.writeText(handoverText)
    setCopiedField('handover')
    addToast?.('✅ Đã sao chép thông tin bàn giao Cổng Đại Lý vào bộ nhớ tạm!', 'success')
    setTimeout(() => setCopiedField(null), 2500)
  }

  const handleSaveCustomerEdit = async (e) => {
    e.preventDefault()
    if (!editingCustomer) return
    try {
      const res = await api.updateCustomer(editingCustomer.customer_id, custEditForm)
      addToast && addToast(res.message, 'success')
      setEditingCustomer(null)
      fetchCustomers()
    } catch (err) {
      addToast && addToast(err.message || 'Lỗi cập nhật hồ sơ khách hàng', 'error')
    }
  }

  const handleOpenTransfer = (c) => {
    setTransferTargetCustomer(c)
    const firstOther = marketingStaffList.find((s) => s.user_id !== c.assigned_staff_id)
    setTransferForm({
      new_staff_user_id: firstOther ? String(firstOther.user_id) : (marketingStaffList[0] ? String(marketingStaffList[0].user_id) : ''),
      update_region: true,
      notes: `Bàn giao quản lý đại lý ${c.customer_name} sang nhân sự mới`,
    })
    setTransferModalOpen(true)
  }

  const handleConfirmTransfer = async (e) => {
    e.preventDefault()
    if (!transferTargetCustomer) return
    if (!transferForm.new_staff_user_id) {
      addToast && addToast('Vui lòng chọn nhân viên tiếp nhận quyền tiếp quản', 'error')
      return
    }
    try {
      const res = await api.transferCustomerManager(transferTargetCustomer.customer_id, {
        new_staff_user_id: Number(transferForm.new_staff_user_id),
        update_region: Boolean(transferForm.update_region),
        notes: transferForm.notes,
      })
      addToast && addToast(res.message || 'Chuyển giao quyền tiếp quản thành công!', 'success')
      setTransferModalOpen(false)
      setTransferTargetCustomer(null)
      fetchCustomers()
      fetchMarketingStaff()
    } catch (err) {
      addToast && addToast(err.message || 'Lỗi chuyển giao quyền tiếp quản', 'error')
    }
  }

  // Filter khách hàng (GD_02)
  const filteredCustomers = customers.filter((c) => {
    const q = customerSearch.toLowerCase().trim()
    if (!q) return true
    return (
      (c.customer_name && c.customer_name.toLowerCase().includes(q)) ||
      (c.customer_code && c.customer_code.toLowerCase().includes(q)) ||
      (c.phone && c.phone.toLowerCase().includes(q)) ||
      (c.customer_type && c.customer_type.toLowerCase().includes(q)) ||
      (c.assigned_staff_name && c.assigned_staff_name.toLowerCase().includes(q)) ||
      (c.region && c.region.toLowerCase().includes(q))
    )
  })

  // Filter nhân sự (GD_02)
  const filteredStaff = staffList.filter((s) => {
    const q = staffSearch.toLowerCase().trim()
    if (!q) return true
    return (
      (s.full_name && s.full_name.toLowerCase().includes(q)) ||
      (s.username && s.username.toLowerCase().includes(q)) ||
      (s.role_name && s.role_name.toLowerCase().includes(q)) ||
      (s.email && s.email.toLowerCase().includes(q)) ||
      (s.phone && s.phone.toLowerCase().includes(q))
    )
  })

  return (
    <div>
      {/* Top Bar Header & Action */}
      <div
        className="card"
        style={{
          marginBottom: 20,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>
            {isAdmin
              ? 'Quản Lý Đối Tác, Khách Hàng B2B & Nhân Sự Nội Bộ (GD_02, PP_03)'
              : 'Quản Lý Đối Tác & Khách Hàng Phân Phối B2B (GD_02, PP_03)'}
          </h3>
          <p style={{ fontSize: '0.82rem', color: '#94a3b8' }}>
            {isAdmin
              ? 'Theo dõi hạn mức tín dụng khách hàng, hồ sơ đại lý B2B và danh sách nhân sự vận hành hệ thống.'
              : 'Theo dõi hạn mức tín dụng khách hàng, hồ sơ đại lý B2B và chính sách công nợ phân phối.'}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <a
            href={api.getTaxExportUrl('ALL', 8, 'xlsx', '04_So_Cong_No_Khach_Hang')}
            download
            className="btn btn-outline"
            style={{
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              borderColor: 'rgba(16, 185, 129, 0.45)',
              color: '#34d399',
              fontSize: '0.82rem',
            }}
          >
            <Download size={15} />
            <span>Xuất Sổ Công Nợ (.XLSX)</span>
          </a>
        </div>
      </div>

      {/* Tabs Chuyển Đổi: Khách Hàng vs Nhân Sự (Chỉ hiển thị Tab Nhân sự cho ADMIN) */}
      {isAdmin && (
        <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
          <button
            type="button"
            className={`btn ${activeTab === 'customers' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('customers')}
          >
            <Building size={16} />
            <span>Danh Sách Khách Hàng & Đại Lý ({customers.length})</span>
          </button>

          <button
            type="button"
            className={`btn ${activeTab === 'staff' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('staff')}
          >
            <UserCheck size={16} />
            <span>Danh Sách Nhân Sự & Phân Quyền Nội Bộ ({staffList.length})</span>
          </button>
        </div>
      )}

      {/* TAB 1: KHÁCH HÀNG & CÔNG NỢ B2B */}
      {activeTab === 'customers' && (
        <div className="card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 16,
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <h4 style={{ fontSize: '0.98rem', fontWeight: 700, color: '#f8fafc' }}>
              Danh Sách Đại Lý & Khách Hàng B2B
            </h4>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              {/* Lọc theo nhân viên tiếp thị phụ trách (Admin & Giám Đốc) */}
              {(isAdmin || currentUser?.role === 'GIAM_DOC') && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <label style={{ fontSize: '0.8rem', color: '#94a3b8', whiteSpace: 'nowrap' }}>Tiếp thị phụ trách:</label>
                  <select
                    className="form-select"
                    style={{ fontSize: '0.82rem', padding: '6px 10px', minWidth: 170 }}
                    value={selectedStaffFilter}
                    onChange={(e) => {
                      const val = e.target.value
                      setSelectedStaffFilter(val)
                      fetchCustomers(val ? Number(val) : null)
                    }}
                  >
                    <option value="">-- Tất Cả Tiếp Thị --</option>
                    {marketingStaffList.map((st) => (
                      <option key={st.user_id} value={st.user_id}>
                        {st.full_name} ({st.assigned_agent_count || 0} ĐL)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Ô tìm kiếm khách hàng tức thì (GD_02) */}
              <div style={{ position: 'relative', width: 240 }}>
                <Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: '#64748b' }} />
                <input
                  type="text"
                  className="form-input"
                  style={{ paddingLeft: 32, fontSize: '0.82rem' }}
                  placeholder="Tìm theo tên, mã KH, SĐT..."
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                />
              </div>

              <button
                type="button"
                className="btn btn-primary"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '7px 14px',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  background: 'linear-gradient(135deg, #0284c7, #0369a1)',
                  boxShadow: '0 2px 8px rgba(2, 132, 199, 0.3)',
                }}
                onClick={handleOpenCreateCustomer}
              >
                <PlusCircle size={15} />
                <span>+ Thêm Đại Lý Mới</span>
              </button>
            </div>
          </div>

          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <SortableHeader label="Mã KH" field="customer_code" sortConfig={custSort} onSort={handleCustSort} />
                  <SortableHeader label="Tên khách hàng / Đại lý" field="customer_name" sortConfig={custSort} onSort={handleCustSort} />
                  <SortableHeader label="Phân loại" field="customer_type" sortConfig={custSort} onSort={handleCustSort} />
                  <SortableHeader label="Tài khoản B2B" field="account_username" sortConfig={custSort} onSort={handleCustSort} />
                  <SortableHeader label="Phụ trách & Khu vực" field="assigned_staff_name" sortConfig={custSort} onSort={handleCustSort} />
                  <SortableHeader label="Liên hệ" field="phone" sortConfig={custSort} onSort={handleCustSort} />
                  <SortableHeader label="Hạn mức tín dụng" field="credit_limit" sortConfig={custSort} onSort={handleCustSort} />
                  <SortableHeader label="Công nợ hiện tại" field="current_debt" sortConfig={custSort} onSort={handleCustSort} />
                  <th>Trạng thái rủi ro</th>
                  <th>Thao tác quản lý & Kế toán</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan="10" style={{ textAlign: 'center', color: '#94a3b8', padding: '24px 0' }}>
                      {loading ? 'Đang tải...' : 'Không tìm thấy khách hàng phù hợp.'}
                    </td>
                  </tr>
                ) : (
                  sortArrayByField(filteredCustomers, custSort).map((c) => {
                    const debt = Number(c.current_debt || 0)
                    const limit = Number(c.credit_limit || 0)
                    const isOverLimit = limit > 0 && debt >= limit

                    return (
                      <tr key={c.customer_id}>
                        <td style={{ fontWeight: 600, color: '#38bdf8' }}>{c.customer_code || `KH-${c.customer_id}`}</td>
                        <td style={{ fontWeight: 600 }}>{c.customer_name}</td>
                        <td>
                          <span className="badge" style={{ background: 'rgba(255,255,255,0.06)' }}>
                            {c.customer_type}
                          </span>
                        </td>
                        <td>
                          {c.has_account ? (
                            <button
                              type="button"
                              className="btn btn-action"
                              style={{
                                padding: '4px 10px',
                                fontSize: '0.74rem',
                                fontWeight: 700,
                                background: c.account_status === 'LOCKED' ? 'rgba(239,68,68,0.15)' : 'rgba(16,185,129,0.15)',
                                border: c.account_status === 'LOCKED' ? '1px solid rgba(239,68,68,0.45)' : '1px solid rgba(16,185,129,0.45)',
                                color: c.account_status === 'LOCKED' ? '#ef4444' : '#34d399',
                                borderRadius: 6,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                cursor: 'pointer',
                                transition: 'all 0.15s ease',
                              }}
                              onClick={() => handleOpenAccountDetails(c)}
                              title="Bấm để xem tài khoản, mật khẩu, sao chép bàn giao hoặc đặt lại mật khẩu"
                            >
                              <Key size={12} />
                              <span>{c.account_username}</span>
                              <span style={{ fontSize: '0.68rem', opacity: 0.85 }}>
                                {c.account_status === 'LOCKED' ? '(Khóa)' : '(Xem TK)'}
                              </span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-action"
                              style={{
                                padding: '4px 10px',
                                fontSize: '0.74rem',
                                fontWeight: 700,
                                background: 'linear-gradient(135deg, rgba(168,85,247,0.25), rgba(147,51,234,0.35))',
                                border: '1.5px solid #a855f7',
                                color: '#e9d5ff',
                                borderRadius: 6,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                cursor: 'pointer',
                                boxShadow: '0 2px 8px rgba(168,85,247,0.25)',
                                whiteSpace: 'nowrap',
                              }}
                              onClick={() => handleOpenProvision(c)}
                              title={`Cấp tài khoản đăng nhập B2B cho ${c.customer_name}`}
                            >
                              <Key size={12} color="#c084fc" />
                              <span>Cấp Tài Khoản</span>
                            </button>
                          )}
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                            <span style={{ fontWeight: 600, color: c.assigned_staff_name ? '#38bdf8' : '#94a3b8', fontSize: '0.82rem' }}>
                              {c.assigned_staff_name || 'Chưa gán'}
                            </span>
                            <span style={{ fontSize: '0.72rem', color: '#a78bfa' }}>
                              Khu vực: {c.region === 'NORTH' ? 'Miền Bắc' : c.region === 'CENTRAL' ? 'Miền Trung' : 'Miền Nam'}
                            </span>
                          </div>
                        </td>
                        <td style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>
                          <div>{c.phone || '—'}</div>
                          <div style={{ color: '#94a3b8', fontSize: '0.78rem' }}>{c.email || c.address || ''}</div>
                        </td>
                        <td>{Number(limit).toLocaleString('vi-VN')} ₫</td>
                        <td style={{ fontWeight: 700, color: debt > 0 ? '#f59e0b' : '#10b981' }}>
                          {Number(debt).toLocaleString('vi-VN')} ₫
                        </td>
                        <td>
                          {isOverLimit ? (
                            <span className="badge" style={{ background: 'rgba(244,63,94,0.15)', color: '#f43f5e' }}>
                              <AlertCircle size={12} /> Vượt hạn mức
                            </span>
                          ) : (
                            <span className="badge badge-completed">An toàn</span>
                          )}
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            {/* PP_03: Nút xem chi tiết */}
                            <button
                              type="button"
                              className="btn btn-secondary btn-action"
                              style={{ padding: '4px 8px', fontSize: '0.74rem' }}
                              onClick={() => setViewingCustomer(c)}
                              title="Xem chi tiết hồ sơ đối tác"
                            >
                              <Eye size={13} />
                              <span>Chi tiết</span>
                            </button>

                            {/* PP_03: Nút chỉnh sửa hồ sơ */}
                            <button
                              type="button"
                              className="btn btn-outline btn-action"
                              style={{ padding: '4px 8px', fontSize: '0.74rem', borderColor: 'rgba(56,189,248,0.4)', color: '#38bdf8' }}
                              onClick={() => handleOpenEditCustomer(c)}
                              title="Chỉnh sửa thông tin & hạn mức công nợ"
                            >
                              <Edit2 size={13} />
                              <span>Sửa</span>
                            </button>

                            {/* Nút Chuyển Tiếp Quản Đại Lý */}
                            <button
                              type="button"
                              className="btn btn-outline btn-action"
                              style={{
                                padding: '4px 8px',
                                fontSize: '0.74rem',
                                borderColor: 'rgba(234, 179, 8, 0.5)',
                                color: '#eab308',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                              }}
                              onClick={() => handleOpenTransfer(c)}
                              title="Chuyển giao quyền tiếp quản đại lý cho nhân viên khác"
                            >
                              <ArrowRightLeft size={12} />
                              <span>Tiếp quản</span>
                            </button>

                            {/* Nút cấp tài khoản B2B trực tiếp nếu chưa có */}
                            {!c.has_account ? (
                              <button
                                type="button"
                                className="btn btn-outline btn-action"
                                style={{ padding: '4px 8px', fontSize: '0.74rem', borderColor: '#a855f7', color: '#c084fc', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                                onClick={() => handleOpenProvision(c)}
                                title={`Cấp tài khoản đăng nhập B2B cho ${c.customer_name}`}
                              >
                                <Key size={12} />
                                <span>Cấp TK</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-outline btn-action"
                                style={{ padding: '4px 8px', fontSize: '0.74rem', borderColor: '#10b981', color: '#34d399', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                                onClick={() => handleOpenAccountDetails(c)}
                                title="Xem lại tài khoản, mật khẩu, bàn giao và đặt lại MK"
                              >
                                <Key size={12} />
                                <span>Xem TK</span>
                              </button>
                            )}

                            {debt > 0 ? (
                              <button
                                type="button"
                                className="btn btn-primary btn-action"
                                style={{ padding: '4px 8px', fontSize: '0.74rem' }}
                                onClick={() => handleOpenSettle(c)}
                              >
                                <DollarSign size={13} />
                                <span>Thu nợ</span>
                              </button>
                            ) : (
                              <span style={{ fontSize: '0.74rem', color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                                <CheckCircle2 size={12} color="#10b981" /> Đã thu hết
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: NHÂN SỰ & PHÂN QUYỀN NỘI BỘ (GD_02) */}
      {activeTab === 'staff' && (
        <div className="card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 16,
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <div>
              <h4 style={{ fontSize: '0.98rem', fontWeight: 700, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={17} color="#10b981" />
                <span>Danh Sách Người Dùng & Quản Lý Tài Khoản (RBAC)</span>
              </h4>
              <p style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: 2 }}>
                Quản lý phân quyền, chức vụ và trạng thái hoạt động của các tài khoản hệ thống.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              {/* Nút thêm người dùng mới dành riêng cho Admin */}
              {isAdmin && (
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', padding: '6px 12px' }}
                  onClick={handleOpenCreateUser}
                >
                  <UserPlus size={14} />
                  <span>+ Thêm Tài Khoản</span>
                </button>
              )}

              {/* Ô tìm kiếm nhân sự (GD_02) */}
              <div style={{ position: 'relative', width: 260 }}>
                <Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: '#64748b' }} />
                <input
                  type="text"
                  className="form-input"
                  style={{ paddingLeft: 32, fontSize: '0.82rem' }}
                  placeholder="Tìm theo tên, username, chức danh..."
                  value={staffSearch}
                  onChange={(e) => setStaffSearch(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <SortableHeader label="Mã NV" field="user_id" sortConfig={staffSort} onSort={handleStaffSort} />
                  <SortableHeader label="Tên Đăng Nhập" field="username" sortConfig={staffSort} onSort={handleStaffSort} />
                  <SortableHeader label="Họ & Tên Người Dùng" field="full_name" sortConfig={staffSort} onSort={handleStaffSort} />
                  <SortableHeader label="Chức Danh / Phân Quyền" field="role_name" sortConfig={staffSort} onSort={handleStaffSort} />
                  <th>Email & Liên Hệ</th>
                  <th>Mã Vai Trò</th>
                  <th>Trạng Thái</th>
                  {isAdmin && <th>Thao tác Admin</th>}
                </tr>
              </thead>
              <tbody>
                {filteredStaff.length === 0 ? (
                  <tr>
                    <td colSpan={isAdmin ? 8 : 7} style={{ textAlign: 'center', color: '#94a3b8', padding: '24px 0' }}>
                      Không tìm thấy nhân viên nào phù hợp.
                    </td>
                  </tr>
                ) : (
                  sortArrayByField(filteredStaff, staffSort).map((s) => (
                    <tr key={s.user_id}>
                      <td style={{ fontWeight: 600, color: '#38bdf8' }}>NV-{String(s.user_id).padStart(3, '0')}</td>
                      <td style={{ fontWeight: 700, color: '#f8fafc' }}>{s.username}</td>
                      <td style={{ fontWeight: 600 }}>{s.full_name}</td>
                      <td style={{ color: '#cbd5e1' }}>
                        <div style={{ fontWeight: 600, color: '#38bdf8' }}>{s.role_name}</div>
                        {s.customer_name && (
                          <div style={{ fontSize: '0.72rem', color: '#a855f7' }}>Đại lý: {s.customer_name}</div>
                        )}
                      </td>
                      <td style={{ fontSize: '0.82rem', color: '#94a3b8' }}>
                        <div>{s.email || '—'}</div>
                        <div style={{ color: '#64748b' }}>{s.phone || ''}</div>
                      </td>
                      <td>
                        <span className="badge" style={{ background: 'rgba(255,255,255,0.06)', fontFamily: 'monospace' }}>
                          {s.role}
                        </span>
                      </td>
                      <td>
                        {s.status === 'LOCKED' ? (
                          <span className="badge" style={{ background: 'rgba(239,68,68,0.2)', color: '#ef4444' }}>
                            <Lock size={12} /> Đã khóa
                          </span>
                        ) : (
                          <span className="badge badge-completed">
                            <CheckCircle2 size={12} /> Đang hoạt động
                          </span>
                        )}
                      </td>
                      {isAdmin && (
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-action"
                              style={{ padding: '3px 7px', fontSize: '0.72rem' }}
                              onClick={() => handleOpenEditUser(s)}
                              title="Sửa thông tin tài khoản"
                            >
                              <Edit2 size={12} />
                              <span>Sửa</span>
                            </button>
                            {s.username !== 'admin' && (
                              <button
                                type="button"
                                className="btn btn-action"
                                style={{
                                  padding: '3px 7px',
                                  fontSize: '0.72rem',
                                  background: s.status === 'LOCKED' ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)',
                                  color: s.status === 'LOCKED' ? '#34d399' : '#f87171',
                                  border: s.status === 'LOCKED' ? '1px solid rgba(16,185,129,0.3)' : '1px solid rgba(239,68,68,0.3)',
                                  cursor: 'pointer',
                                }}
                                onClick={() => handleToggleUserStatus(s)}
                                title={s.status === 'LOCKED' ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}
                              >
                                {s.status === 'LOCKED' ? <Unlock size={12} /> : <Lock size={12} />}
                                <span>{s.status === 'LOCKED' ? 'Mở' : 'Khóa'}</span>
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PP_03: MODAL XEM CHI TIẾT KHÁCH HÀNG / ĐẠI LÝ */}
      {viewingCustomer && (
        <div className="modal-overlay" onClick={() => setViewingCustomer(null)}>
          <div className="modal-content" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Building size={18} color="#38bdf8" />
                <span>Chi Tiết Hồ Sơ Khách Hàng & Đại Lý</span>
              </h3>
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: '4px 8px', borderRadius: '50%' }}
                onClick={() => setViewingCustomer(null)}
              >
                ✕
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ background: 'rgba(15,23,42,0.6)', padding: '12px 16px', borderRadius: 8 }}>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#f8fafc' }}>
                  {viewingCustomer.customer_name}
                </div>
                <div style={{ fontSize: '0.78rem', color: '#38bdf8', marginTop: 2 }}>
                  Mã đối tác: {viewingCustomer.customer_code || `KH-${viewingCustomer.customer_id}`} • Nhóm: {viewingCustomer.customer_type}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: 12, borderRadius: 6, fontSize: '0.85rem' }}>
                  <div style={{ color: '#94a3b8', fontSize: '0.75rem', marginBottom: 4 }}>Số điện thoại liên hệ</div>
                  <div style={{ fontWeight: 600, color: '#10b981' }}>{viewingCustomer.phone || '—'}</div>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: 12, borderRadius: 6, fontSize: '0.85rem' }}>
                  <div style={{ color: '#94a3b8', fontSize: '0.75rem', marginBottom: 4 }}>Email đối tác</div>
                  <div style={{ fontWeight: 600 }}>{viewingCustomer.email || '—'}</div>
                </div>
              </div>

              <div style={{ background: 'rgba(255,255,255,0.03)', padding: 12, borderRadius: 6, fontSize: '0.85rem' }}>
                <div style={{ color: '#94a3b8', fontSize: '0.75rem', marginBottom: 4 }}>Địa chỉ giao hàng / Trụ sở</div>
                <div style={{ fontWeight: 500 }}>{viewingCustomer.address || '—'}</div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: 12, borderRadius: 6, fontSize: '0.85rem' }}>
                  <div style={{ color: '#94a3b8', fontSize: '0.75rem', marginBottom: 4 }}>Hạn mức tín dụng</div>
                  <div style={{ fontWeight: 700, color: '#38bdf8' }}>
                    {Number(viewingCustomer.credit_limit || 0).toLocaleString('vi-VN')} ₫
                  </div>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: 12, borderRadius: 6, fontSize: '0.85rem' }}>
                  <div style={{ color: '#94a3b8', fontSize: '0.75rem', marginBottom: 4 }}>Dư nợ hiện tại</div>
                  <div style={{ fontWeight: 700, color: Number(viewingCustomer.current_debt || 0) > 0 ? '#f59e0b' : '#10b981' }}>
                    {Number(viewingCustomer.current_debt || 0).toLocaleString('vi-VN')} ₫
                  </div>
                </div>
              </div>

              <div style={{ background: 'rgba(255,255,255,0.03)', padding: 12, borderRadius: 6, fontSize: '0.85rem' }}>
                <div style={{ color: '#94a3b8', fontSize: '0.75rem', marginBottom: 4 }}>Nhân sự tiếp thị phụ trách & Khu vực</div>
                <div style={{ fontWeight: 600, color: '#38bdf8' }}>
                  {viewingCustomer.assigned_staff_name || 'Chưa phân công'} • Khu vực: {viewingCustomer.region === 'NORTH' ? 'Miền Bắc' : viewingCustomer.region === 'CENTRAL' ? 'Miền Trung' : 'Miền Nam'}
                </div>
              </div>
            </div>
            <div style={{ padding: '14px 20px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setViewingCustomer(null)}
              >
                Đóng
              </button>
              <button
                type="button"
                className="btn btn-outline"
                style={{ borderColor: 'rgba(234, 179, 8, 0.6)', color: '#eab308', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                onClick={() => {
                  const c = viewingCustomer
                  setViewingCustomer(null)
                  handleOpenTransfer(c)
                }}
              >
                <ArrowRightLeft size={14} />
                <span>Chuyển Quyền Tiếp Quản</span>
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const c = viewingCustomer
                  setViewingCustomer(null)
                  handleOpenEditCustomer(c)
                }}
              >
                <Edit2 size={14} />
                <span>Chỉnh Sửa Hồ Sơ Này</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PP_03: MODAL CHỈNH SỬA THÔNG TIN KHÁCH HÀNG / ĐẠI LÝ */}
      {editingCustomer && (
        <div className="modal-overlay" onClick={() => setEditingCustomer(null)}>
          <div className="modal-content" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Edit2 size={18} color="#38bdf8" />
                <span>Chỉnh Sửa Thông Tin & Hạn Mức Tín Dụng (PP_03)</span>
              </h3>
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: '4px 8px', borderRadius: '50%' }}
                onClick={() => setEditingCustomer(null)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveCustomerEdit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Tên Khách Hàng / Đại Lý</label>
                  <input
                    type="text"
                    className="form-input"
                    value={custEditForm.customer_name}
                    onChange={(e) => setCustEditForm({ ...custEditForm, customer_name: e.target.value })}
                    required
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="form-group">
                    <label className="form-label">Phân Loại Khách Hàng</label>
                    <select
                      className="form-select"
                      value={custEditForm.customer_type}
                      onChange={(e) => setCustEditForm({ ...custEditForm, customer_type: e.target.value })}
                    >
                      <option value="RETAIL">Khách Lẻ (RETAIL)</option>
                      <option value="AGENT">Đại Lý Cấp 1 & 2 (AGENT)</option>
                      <option value="DISTRIBUTOR">Nhà Phân Phối Vùng (DISTRIBUTOR)</option>
                      <option value="ENTERPRISE">Doanh Nghiệp / B2B (ENTERPRISE)</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Số Điện Thoại</label>
                    <input
                      type="text"
                      className="form-input"
                      value={custEditForm.phone}
                      onChange={(e) => setCustEditForm({ ...custEditForm, phone: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Email Đối Tác</label>
                  <input
                    type="email"
                    className="form-input"
                    value={custEditForm.email}
                    onChange={(e) => setCustEditForm({ ...custEditForm, email: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Địa Chỉ Kho / Trụ Sở</label>
                  <input
                    type="text"
                    className="form-input"
                    value={custEditForm.address}
                    onChange={(e) => setCustEditForm({ ...custEditForm, address: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Hạn Mức Tín Dụng Bán Chịu (VNĐ)</label>
                  <input
                    type="number"
                    min="0"
                    step="1000000"
                    className="form-input"
                    value={custEditForm.credit_limit}
                    onChange={(e) => setCustEditForm({ ...custEditForm, credit_limit: Number(e.target.value) })}
                    required
                  />
                  <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: 4 }}>
                    Khi dư nợ vượt quá hạn mức này, hệ thống sẽ cảnh báo rủi ro khi đại lý đặt đơn mới.
                  </div>
                </div>
              </div>

              <div style={{ padding: '16px 24px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setEditingCustomer(null)}
                >
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary">
                  Lưu Thay Đổi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CẤP TÀI KHOẢN B2B CHO ĐẠI LÝ */}
      {provisioningCustomer && (
        <div className="modal-overlay" onClick={() => setProvisioningCustomer(null)}>
          <div className="modal-content" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Key size={18} color="#a855f7" />
                <span>Cấp Tài Khoản B2B Cho Đại Lý</span>
              </h3>
              <button
                type="button"
                className="btn-icon"
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                onClick={() => setProvisioningCustomer(null)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleConfirmProvision}>
              <div className="modal-body">
                <div style={{ padding: '10px 14px', background: 'rgba(168,85,247,0.1)', borderRadius: 8, marginBottom: 14, fontSize: '0.82rem', color: '#e9d5ff' }}>
                  Cấp tài khoản đăng nhập Cổng Đại lý cho: <strong>{provisioningCustomer.customer_name}</strong> ({provisioningCustomer.customer_code})
                </div>

                <div className="form-group">
                  <label className="form-label">Tên đăng nhập (Username B2B)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={provisionForm.username}
                    onChange={(e) => setProvisionForm({ ...provisionForm, username: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Mật khẩu khởi tạo</label>
                  <input
                    type="text"
                    className="form-input"
                    value={provisionForm.password}
                    onChange={(e) => setProvisionForm({ ...provisionForm, password: e.target.value })}
                    required
                  />
                  <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>
                    Mặc định: daily123. Đại lý có thể đổi mật khẩu sau khi đăng nhập.
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Tên đại diện đại lý</label>
                  <input
                    type="text"
                    className="form-input"
                    value={provisionForm.full_name}
                    onChange={(e) => setProvisionForm({ ...provisionForm, full_name: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Email nhận thông báo</label>
                  <input
                    type="email"
                    className="form-input"
                    value={provisionForm.email}
                    onChange={(e) => setProvisionForm({ ...provisionForm, email: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ padding: '16px 24px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setProvisioningCustomer(null)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" style={{ background: 'linear-gradient(135deg, #a855f7, #9333ea)' }}>
                  Kích Hoạt Tài Khoản B2B
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL THÊM / SỬA TÀI KHOẢN (ADMIN) */}
      {userModalOpen && (
        <div className="modal-overlay" onClick={() => setUserModalOpen(false)}>
          <div className="modal-content" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={18} color="#10b981" />
                <span>{editingUser ? `Chỉnh Sửa Tài Khoản: [${editingUser.username}]` : 'Thêm Mới Tài Khoản Hệ Thống'}</span>
              </h3>
              <button
                type="button"
                className="btn-icon"
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                onClick={() => setUserModalOpen(false)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveUser}>
              <div className="modal-body">
                {!editingUser && (
                  <div className="form-group">
                    <label className="form-label">Tên đăng nhập (Username)</label>
                    <input
                      type="text"
                      className="form-input"
                      value={userForm.username}
                      onChange={(e) => setUserForm({ ...userForm, username: e.target.value })}
                      required
                    />
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">
                    {editingUser ? 'Mật khẩu mới (Để trống nếu không đổi)' : 'Mật khẩu khởi tạo'}
                  </label>
                  <input
                    type="password"
                    className="form-input"
                    value={userForm.password}
                    onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                    required={!editingUser}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Họ và tên người dùng</label>
                  <input
                    type="text"
                    className="form-input"
                    value={userForm.full_name}
                    onChange={(e) => setUserForm({ ...userForm, full_name: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Phân quyền vai trò (RBAC)</label>
                  <select
                    className="form-select"
                    value={userForm.role}
                    onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                  >
                    <option value="ADMIN">Quản Trị Viên Tối Cao (ADMIN)</option>
                    <option value="GIAM_DOC">Giám Đốc Điều Hành (GIAM_DOC)</option>
                    <option value="QUAN_DOC_SAN_XUAT">Quản Đốc Sản Xuất (QUAN_DOC_SAN_XUAT)</option>
                    <option value="PRODUCTION_STAFF">Kỹ Sư Sản Xuất & Xưởng (PRODUCTION_STAFF)</option>
                    <option value="QUAN_LY_KHO">Trưởng Kho & Logistics (QUAN_LY_KHO)</option>
                    <option value="PROCUREMENT">Phụ Trách Thu Mua (PROCUREMENT)</option>
                    <option value="QUAN_LY_PHAN_PHOI">Quản Lý Phân Phối (QUAN_LY_PHAN_PHOI)</option>
                    <option value="TIEP_THI">Chuyên Viên Tiếp Thị (TIEP_THI)</option>
                    <option value="DAI_LY">Đại Lý Phân Phối B2B (DAI_LY)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Email liên hệ</label>
                  <input
                    type="email"
                    className="form-input"
                    value={userForm.email}
                    onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ padding: '16px 24px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setUserModalOpen(false)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingUser ? 'Lưu Thay Đổi' : 'Tạo Tài Khoản'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL THÊM ĐẠI LÝ / KHÁCH HÀNG MỚI */}
      {createCustModalOpen && (
        <div className="modal-overlay" onClick={() => setCreateCustModalOpen(false)}>
          <div className="modal-content" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Building size={18} color="#38bdf8" />
                <span>Khởi Tạo Hồ Sơ Đại Lý / Đối Tác B2B Mới</span>
              </h3>
              <button
                type="button"
                className="btn-icon"
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                onClick={() => setCreateCustModalOpen(false)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveCreateCustomer}>
              <div className="modal-body">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="form-group">
                    <label className="form-label">Mã Đại Lý / Khách Hàng</label>
                    <input
                      type="text"
                      className="form-input"
                      value={custCreateForm.customer_code}
                      onChange={(e) => setCustCreateForm({ ...custCreateForm, customer_code: e.target.value })}
                      placeholder="VD: DL006, AG002..."
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Phân loại đối tác</label>
                    <select
                      className="form-select"
                      value={custCreateForm.customer_type}
                      onChange={(e) => setCustCreateForm({ ...custCreateForm, customer_type: e.target.value })}
                    >
                      <option value="AGENT">AGENT (Đại Lý Phân Phối)</option>
                      <option value="DISTRIBUTOR">DISTRIBUTOR (Nhà Phân Phối Lớn)</option>
                      <option value="ENTERPRISE">ENTERPRISE (Doanh Nghiệp B2B)</option>
                      <option value="RETAIL">RETAIL (Khách Hàng Bán Lẻ)</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Tên Đại Lý / Doanh Nghiệp</label>
                  <input
                    type="text"
                    className="form-input"
                    value={custCreateForm.customer_name}
                    onChange={(e) => setCustCreateForm({ ...custCreateForm, customer_name: e.target.value })}
                    placeholder="VD: Đại Lý Yến Sào Sài Gòn Cấp 1..."
                    required
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="form-group">
                    <label className="form-label">Số điện thoại liên hệ</label>
                    <input
                      type="text"
                      className="form-input"
                      value={custCreateForm.phone}
                      onChange={(e) => setCustCreateForm({ ...custCreateForm, phone: e.target.value })}
                      placeholder="09xx xxx xxx"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Email đại diện</label>
                    <input
                      type="email"
                      className="form-input"
                      value={custCreateForm.email}
                      onChange={(e) => setCustCreateForm({ ...custCreateForm, email: e.target.value })}
                      placeholder="daily@domain.vn"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Địa chỉ trụ sở / Cửa hàng</label>
                  <input
                    type="text"
                    className="form-input"
                    value={custCreateForm.address}
                    onChange={(e) => setCustCreateForm({ ...custCreateForm, address: e.target.value })}
                    placeholder="Số nhà, đường, quận/huyện, tỉnh/thành..."
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Hạn mức tín dụng công nợ (VNĐ)</label>
                  <input
                    type="number"
                    step="1000000"
                    min="0"
                    className="form-input"
                    value={custCreateForm.credit_limit}
                    onChange={(e) => setCustCreateForm({ ...custCreateForm, credit_limit: Number(e.target.value) })}
                    required
                  />
                </div>

                {/* Tự động kích hoạt tài khoản B2B */}
                <div
                  style={{
                    marginTop: 14,
                    padding: '12px 14px',
                    borderRadius: 8,
                    background: 'rgba(56, 189, 248, 0.08)',
                    border: '1px solid rgba(56, 189, 248, 0.25)',
                  }}
                >
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      color: '#e2e8f0',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={custCreateForm.auto_provision}
                      onChange={(e) => setCustCreateForm({ ...custCreateForm, auto_provision: e.target.checked })}
                      style={{ width: 16, height: 16, accentColor: '#0284c7' }}
                    />
                    <span>Tự động cấp luôn tài khoản đăng nhập B2B (Cổng Đại Lý)</span>
                  </label>
                  {custCreateForm.auto_provision && (
                    <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: 6, paddingLeft: 24 }}>
                      Username mặc định: <b>dl_{(custCreateForm.customer_code || 'ma').toLowerCase()}</b> | Mật khẩu ban đầu: <b>daily123</b>
                    </div>
                  )}
                </div>
              </div>

              <div
                style={{
                  padding: '16px 24px',
                  borderTop: '1px solid var(--border-subtle)',
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: 10,
                }}
              >
                <button type="button" className="btn btn-secondary" onClick={() => setCreateCustModalOpen(false)}>
                  Hủy
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ background: 'linear-gradient(135deg, #0284c7, #0369a1)' }}
                >
                  Tạo Mới Đại Lý
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL XEM CHI TIẾT & BÀN GIAO TÀI KHOẢN B2B ĐẠI LÝ */}
      {accountDetailCustomer && (
        <div className="modal-overlay" onClick={() => setAccountDetailCustomer(null)}>
          <div className="modal-content" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Key size={18} color="#10b981" />
                <span>Tài Khoản Cổng B2B: {accountDetailCustomer.customer_name}</span>
              </h3>
              <button
                type="button"
                className="btn-icon"
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                onClick={() => setAccountDetailCustomer(null)}
              >
                ✕
              </button>
            </div>

            <div className="modal-body">
              {/* Thông tin định danh đại lý */}
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 8,
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid var(--border-subtle)',
                  marginBottom: 16,
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 8,
                  fontSize: '0.82rem',
                }}
              >
                <div>
                  <span style={{ color: '#94a3b8' }}>Mã đối tác: </span>
                  <strong style={{ color: '#38bdf8' }}>{accountDetailCustomer.customer_code}</strong>
                </div>
                <div>
                  <span style={{ color: '#94a3b8' }}>Phân loại: </span>
                  <strong>{accountDetailCustomer.customer_type}</strong>
                </div>
                <div>
                  <span style={{ color: '#94a3b8' }}>Điện thoại: </span>
                  <strong>{accountDetailCustomer.phone || '—'}</strong>
                </div>
                <div>
                  <span style={{ color: '#94a3b8' }}>Trạng thái: </span>
                  <span
                    style={{
                      color: accountDetailCustomer.account_status === 'LOCKED' ? '#ef4444' : '#10b981',
                      fontWeight: 700,
                    }}
                  >
                    {accountDetailCustomer.account_status === 'LOCKED' ? '🔒 ĐANG BỊ KHÓA' : '🟢 ĐANG HOẠT ĐỘNG'}
                  </span>
                </div>
                <div>
                  <span style={{ color: '#94a3b8' }}>Tiếp thị phụ trách: </span>
                  <strong style={{ color: '#38bdf8' }}>{accountDetailCustomer.assigned_staff_name || 'Chưa gán'}</strong>
                </div>
                <div>
                  <span style={{ color: '#94a3b8' }}>Khu vực: </span>
                  <strong style={{ color: '#a78bfa' }}>
                    {accountDetailCustomer.region === 'NORTH' ? 'Miền Bắc' : accountDetailCustomer.region === 'CENTRAL' ? 'Miền Trung' : 'Miền Nam'}
                  </strong>
                </div>
              </div>

              {/* Khối thông tin đăng nhập B2B */}
              <div
                style={{
                  padding: 16,
                  borderRadius: 10,
                  background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.08), rgba(6, 182, 212, 0.08))',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                  marginBottom: 16,
                }}
              >
                <div style={{ marginBottom: 12 }}>
                  <label style={{ fontSize: '0.75rem', color: '#94a3b8', display: 'block', marginBottom: 4 }}>
                    TÊN ĐĂNG NHẬP (USERNAME B2B)
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div
                      style={{
                        flex: 1,
                        background: 'rgba(15, 23, 42, 0.8)',
                        padding: '8px 12px',
                        borderRadius: 6,
                        fontFamily: 'monospace',
                        fontSize: '0.95rem',
                        fontWeight: 700,
                        color: '#38bdf8',
                        border: '1px solid rgba(56, 189, 248, 0.3)',
                      }}
                    >
                      {accountDetailCustomer.account_username}
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: '8px 12px', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: 4 }}
                      onClick={() => handleCopyText(accountDetailCustomer.account_username, 'Tên đăng nhập')}
                    >
                      {copiedField === 'Tên đăng nhập' ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
                      <span>{copiedField === 'Tên đăng nhập' ? 'Đã chép' : 'Sao chép'}</span>
                    </button>
                  </div>
                </div>

                <div style={{ marginBottom: 12 }}>
                  <label style={{ fontSize: '0.75rem', color: '#94a3b8', display: 'block', marginBottom: 4 }}>
                    MẬT KHẨU KHỞI TẠO / MẶC ĐỊNH
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div
                      style={{
                        flex: 1,
                        background: 'rgba(15, 23, 42, 0.8)',
                        padding: '8px 12px',
                        borderRadius: 6,
                        fontFamily: 'monospace',
                        fontSize: '0.95rem',
                        fontWeight: 700,
                        color: '#34d399',
                        border: '1px solid rgba(16, 185, 129, 0.3)',
                      }}
                    >
                      daily123
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: '8px 12px', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: 4 }}
                      onClick={() => handleCopyText('daily123', 'Mật khẩu')}
                    >
                      {copiedField === 'Mật khẩu' ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
                      <span>{copiedField === 'Mật khẩu' ? 'Đã chép' : 'Sao chép'}</span>
                    </button>
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: 4 }}>
                    * Mật khẩu khởi tạo chuẩn của hệ thống: <b>daily123</b>. Nếu đại lý quên mật khẩu, bấm nút bên dưới để khôi phục về giá trị này.
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '0.75rem', color: '#94a3b8', display: 'block', marginBottom: 4 }}>
                    ĐƯỜNG DẪN CỔNG ĐẠI LÝ B2B
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input
                      type="text"
                      className="form-input"
                      readOnly
                      value={`${window.location.origin}/login`}
                      style={{ fontSize: '0.8rem', padding: '6px 10px', color: '#cbd5e1' }}
                    />
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: '6px 10px', fontSize: '0.78rem' }}
                      onClick={() => handleCopyText(`${window.location.origin}/login`, 'Đường dẫn đăng nhập')}
                    >
                      <Copy size={14} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Các thao tác quản lý mật khẩu & trạng thái */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{
                    background: 'linear-gradient(135deg, #10b981, #059669)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    padding: '9px 16px',
                    fontWeight: 600,
                  }}
                  onClick={() => handleCopyHandover(accountDetailCustomer)}
                >
                  {copiedField === 'handover' ? <Check size={16} /> : <Copy size={16} />}
                  <span>Sao Chép Toàn Bộ Tin Nhắn Bàn Giao (Gửi Zalo/Email)</span>
                </button>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 4 }}>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{
                      borderColor: '#f59e0b',
                      color: '#f59e0b',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      fontSize: '0.8rem',
                    }}
                    onClick={() => handleResetPassword(accountDetailCustomer)}
                    title="Khôi phục mật khẩu đại lý về 'daily123'"
                  >
                    <RotateCcw size={14} />
                    <span>Reset MK (daily123)</span>
                  </button>

                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{
                      borderColor: accountDetailCustomer.account_status === 'LOCKED' ? '#10b981' : '#f43f5e',
                      color: accountDetailCustomer.account_status === 'LOCKED' ? '#34d399' : '#f87171',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      fontSize: '0.8rem',
                    }}
                    onClick={() => handleToggleLockAccount(accountDetailCustomer)}
                  >
                    {accountDetailCustomer.account_status === 'LOCKED' ? (
                      <>
                        <Unlock size={14} />
                        <span>Mở Khóa Tài Khoản</span>
                      </>
                    ) : (
                      <>
                        <Lock size={14} />
                        <span>Khóa Tài Khoản</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Chuyển quyền tiếp quản đại lý */}
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{
                    borderColor: 'rgba(234, 179, 8, 0.6)',
                    color: '#eab308',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    fontSize: '0.8rem',
                    marginTop: 6,
                  }}
                  onClick={() => {
                    const c = accountDetailCustomer
                    setAccountDetailCustomer(null)
                    handleOpenTransfer(c)
                  }}
                  title="Bàn giao quyền tiếp quản đại lý này cho nhân viên tiếp thị khác"
                >
                  <ArrowRightLeft size={14} />
                  <span>Chuyển Quyền Tiếp Quản Cho Nhân Viên Khác</span>
                </button>
              </div>
            </div>

            <div
              style={{
                padding: '12px 24px',
                borderTop: '1px solid var(--border-subtle)',
                display: 'flex',
                justifyContent: 'flex-end',
              }}
            >
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setAccountDetailCustomer(null)}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CHUYỂN GIAO QUYỀN TIẾP QUẢN ĐẠI LÝ */}
      {transferModalOpen && transferTargetCustomer && (
        <div className="modal-overlay" onClick={() => setTransferModalOpen(false)}>
          <div className="modal-content" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                <ArrowRightLeft size={18} color="#eab308" />
                <span>Chuyển Giao Quyền Tiếp Quản Đại Lý</span>
              </h3>
              <button
                type="button"
                className="btn-icon"
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                onClick={() => setTransferModalOpen(false)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleConfirmTransfer}>
              <div className="modal-body">
                <div style={{ padding: '12px 14px', background: 'rgba(234, 179, 8, 0.08)', border: '1px solid rgba(234, 179, 8, 0.3)', borderRadius: 8, marginBottom: 14, fontSize: '0.82rem' }}>
                  <div style={{ color: '#fef08a', fontWeight: 600, marginBottom: 4 }}>
                    Đại lý bàn giao: {transferTargetCustomer.customer_name} ({transferTargetCustomer.customer_code})
                  </div>
                  <div style={{ color: '#cbd5e1' }}>
                    Người phụ trách hiện tại: <strong>{transferTargetCustomer.assigned_staff_name || 'Chưa phân công'}</strong>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Chọn nhân sự tiếp thị tiếp nhận bàn giao (*)</label>
                  <select
                    className="form-select"
                    value={transferForm.new_staff_user_id}
                    onChange={(e) => setTransferForm({ ...transferForm, new_staff_user_id: e.target.value })}
                    required
                  >
                    <option value="">-- Chọn nhân viên tiếp thị --</option>
                    {marketingStaffList.map((st) => (
                      <option key={st.user_id} value={st.user_id}>
                        {st.full_name} ({st.username}) - Đang phụ trách: {st.assigned_agent_count || 0} đại lý
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      color: '#e2e8f0',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={transferForm.update_region}
                      onChange={(e) => setTransferForm({ ...transferForm, update_region: e.target.checked })}
                      style={{ width: 16, height: 16, accentColor: '#eab308' }}
                    />
                    <span>Tự động cập nhật khu vực (region) theo địa bàn của nhân sự mới</span>
                  </label>
                  <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4, paddingLeft: 24 }}>
                    (Hệ thống tự động lưu vùng miền Bắc / Trung / Nam theo nhân viên tiếp thị phụ trách)
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Ghi chú bàn giao địa bàn</label>
                  <input
                    type="text"
                    className="form-input"
                    value={transferForm.notes}
                    onChange={(e) => setTransferForm({ ...transferForm, notes: e.target.value })}
                    placeholder="VD: Bàn giao khách hàng phát triển kinh doanh quý mới..."
                  />
                </div>
              </div>

              <div style={{ padding: '16px 24px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setTransferModalOpen(false)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" style={{ background: 'linear-gradient(135deg, #eab308, #ca8a04)' }}>
                  Xác Nhận Bàn Giao
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Thu Hồi Nợ */}
      {settlingCustomer && (
        <div className="modal-overlay" onClick={() => setSettlingCustomer(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                Thu Hồi Công Nợ: {settlingCustomer.customer_name}
              </h3>
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: '4px 8px', borderRadius: '50%' }}
                onClick={() => setSettlingCustomer(null)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleConfirmSettle}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">
                    Số tiền thanh toán công nợ (Dư nợ hiện tại:{' '}
                    {Number(settlingCustomer.current_debt || 0).toLocaleString('vi-VN')} ₫)
                  </label>
                  <input
                    type="number"
                    min="1000"
                    className="form-input"
                    value={settleAmount}
                    onChange={(e) => setSettleAmount(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Ghi chú phiếu thu kế toán</label>
                  <input
                    type="text"
                    className="form-input"
                    value={settleNotes}
                    onChange={(e) => setSettleNotes(e.target.value)}
                  />
                </div>
              </div>
              <div
                style={{
                  padding: '16px 24px',
                  borderTop: '1px solid var(--border-subtle)',
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: 10,
                }}
              >
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setSettlingCustomer(null)}
                >
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary">
                  Xác Nhận Thu Nợ & Ghi Sổ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
