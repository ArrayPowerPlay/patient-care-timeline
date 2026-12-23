// Đầu trang: tên công cụ, tài khoản đang dùng và các nút chuyển trang, đăng xuất.
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../auth'

/** Đầu trang dùng chung cho dashboard và trang quản trị. */
export default function Header({ title }: { title: string }) {
  const { user, logout } = useAuth()
  const onAdmin = useLocation().pathname === '/quan-tri'
  return (
    <header className="header">
      <h1>{title}</h1>
      <nav className="account" aria-label="Tài khoản">
        <span className="account-user">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <circle cx="9" cy="5.5" r="3.5" />
            <path d="M2 16.5a7 6 0 0 1 14 0z" />
          </svg>
          {user.display_name}
        </span>
        {user.role === 'admin' && (
          <Link className="button primary" to={onAdmin ? '/' : '/quan-tri'}>
            {onAdmin ? 'Về dashboard' : 'Quản trị'}
          </Link>
        )}
        <button type="button" className="danger" onClick={logout}>
          Đăng xuất
        </button>
      </nav>
    </header>
  )
}
