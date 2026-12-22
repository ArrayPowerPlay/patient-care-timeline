// Trang đăng nhập.
import { useState, type FormEvent } from 'react'
import { api, errorMessage, type User } from '../api'

/** Biểu mẫu đăng nhập; tài khoản do quản trị viên tạo sẵn nên không có nút đăng ký. */
export default function LoginPage({ onLogin }: { onLogin: (user: User) => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  /** Gửi tên và mật khẩu lên máy chủ. */
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      onLogin(await api.login(String(form.get('username')), String(form.get('password'))))
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <main className="login">
      <form onSubmit={submit}>
        <h1>Lịch sử chăm sóc bệnh nhân đang nằm viện</h1>
        <label>
          Tên đăng nhập
          <input name="username" autoComplete="username" required autoFocus />
        </label>
        <label>
          Mật khẩu
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy}>
          Đăng nhập
        </button>
        <p className="note">Chưa có tài khoản? Hãy liên hệ quản trị viên. Toàn bộ dữ liệu bệnh nhân là giả lập.</p>
      </form>
    </main>
  )
}
