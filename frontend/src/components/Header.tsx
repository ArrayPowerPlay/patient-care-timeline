// Đầu trang: tên công cụ, tài khoản đang dùng và các nút chuyển trang, đăng xuất.
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../auth'
import { useI18n } from '../i18n'
import LanguageSwitch from './LanguageSwitch'

/** Thanh đầu trang dùng chung: bên trái là tên trang, bên phải lần lượt là điều hướng, ngôn ngữ, tài khoản. */
export default function Header({ title, subtitle }: { title: string; subtitle?: string }) {
  const { user, logout } = useAuth()
  const { t, tStaff } = useI18n()
  const onAdmin = useLocation().pathname === '/quan-tri'
  return (
    <header className="header">
      <h1>
        {title} {subtitle && <span>{subtitle}</span>}
      </h1>
      <nav className="account" aria-label={t('Tài khoản')}>
        {user.role === 'admin' && (
          <Link className="button" to={onAdmin ? '/' : '/quan-tri'}>
            {t(onAdmin ? 'Về dashboard' : 'Quản trị')}
          </Link>
        )}
        <LanguageSwitch />
        <span className="account-user">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <circle cx="9" cy="5.5" r="3.5" />
            <path d="M2 16.5a7 6 0 0 1 14 0z" />
          </svg>
          {tStaff(user.display_name)}
        </span>
        <button type="button" onClick={logout}>
          {t('Đăng xuất')}
        </button>
      </nav>
    </header>
  )
}
