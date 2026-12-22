// Đầu trang: tên công cụ, nhãn dữ liệu giả lập và tài khoản đang dùng.
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../auth'

/** Đầu trang dùng chung cho dashboard và trang quản trị. */
export default function Header({ title }: { title: string }) {
  const { user, logout } = useAuth()
  const onAdmin = useLocation().pathname === '/quan-tri'
  return (
    <header className="header">
      <h1>{title}</h1>
      <span className="synthetic">Dữ liệu giả lập</span>
      <nav className="account">
        {user.role === 'admin' && (onAdmin ? <Link to="/">Về dashboard</Link> : <Link to="/quan-tri">Quản trị</Link>)}
        <span>{user.display_name}</span>
        <button type="button" className="link" onClick={logout}>
          Đăng xuất
        </button>
      </nav>
    </header>
  )
}
