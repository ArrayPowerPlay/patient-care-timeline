// Khung ứng dụng: kiểm tra đăng nhập rồi điều hướng tới dashboard, trang sự kiện hoặc trang quản trị.
import { useEffect, useMemo, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { ApiError, api, errorMessage, setUnauthorizedHandler, type User } from './api'
import { AuthContext } from './auth'
import { useI18n } from './i18n'
import AdminPage from './pages/AdminPage'
import DashboardPage from './pages/DashboardPage'
import EventPage from './pages/EventPage'
import LoginPage from './pages/LoginPage'

/** Hiện trang đăng nhập khi chưa có phiên; giữ nguyên URL để đăng nhập xong mở đúng trang đang cần. */
export default function App() {
  const { t, tData } = useI18n()
  // undefined: đang kiểm tra; null: chưa đăng nhập
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [failure, setFailure] = useState('')

  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null))
    api.me().then(setUser, (error) => {
      if (!(error instanceof ApiError && error.status === 401)) setFailure(errorMessage(error))
    })
  }, [])

  const auth = useMemo(
    () =>
      user && {
        user,
        /** Đăng xuất; dù mạng lỗi vẫn quay về trang đăng nhập. */
        logout: () => void api.logout().catch(() => {}).finally(() => setUser(null)),
      },
    [user],
  )

  if (failure) return <p className="page-message">{tData(failure)}</p>
  if (user === undefined) return <p className="page-message">{t('Đang tải…')}</p>
  if (!auth) return <LoginPage onLogin={setUser} />
  return (
    <AuthContext.Provider value={auth}>
      <Routes>
        <Route path="/" element={<DashboardPage key={auth.user.id} />} />
        <Route path="/su-kien/:id" element={<EventPage />} />
        <Route path="/quan-tri" element={auth.user.role === 'admin' ? <AdminPage /> : <Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthContext.Provider>
  )
}
