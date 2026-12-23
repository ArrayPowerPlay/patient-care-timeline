// Màn hình quản trị: tạo tài khoản, đổi vai trò, khoá/mở, đặt lại mật khẩu, xoá.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, errorMessage, type Account, type Role } from '../api'
import { useAuth } from '../auth'
import Header from '../components/Header'

const ROLE_LABEL: Record<Role, string> = { admin: 'Quản trị viên', clinician: 'Nhân viên y tế' }

/** Đổi giờ UTC của máy chủ sang giờ máy người xem. */
function localTime(text: string | null): string {
  return text ? new Date(text).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : 'Chưa lần nào'
}

type Dialog = { kind: 'password' | 'delete'; account: Account }

/** Trang quản lý tài khoản, chỉ quản trị viên vào được (backend cũng kiểm tra lại). */
export default function AdminPage() {
  const { user } = useAuth()
  const [accounts, setAccounts] = useState<Account[] | null>(null)
  const [notice, setNotice] = useState<{ text: string; failed: boolean }>({ text: '', failed: false })
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    api.accounts().then(setAccounts, (e) => setNotice({ text: errorMessage(e), failed: true }))
  }, [])

  useEffect(() => {
    if (dialog) dialogRef.current?.showModal()
  }, [dialog])

  /** Chạy một thao tác, tải lại danh sách và báo kết quả. Trả về true nếu thành công. */
  const run = async (action: () => Promise<unknown>, success: string): Promise<boolean> => {
    try {
      await action()
      setAccounts(await api.accounts())
      setNotice({ text: success, failed: false })
      return true
    } catch (e) {
      setNotice({ text: errorMessage(e), failed: true })
      return false
    }
  }

  /** Hai lần nhập mật khẩu phải giống nhau, nếu không trình duyệt chặn gửi và báo ngay tại ô. */
  const checkPasswords = (event: FormEvent<HTMLFormElement>) => {
    const fields = event.currentTarget.elements
    const password = fields.namedItem('password') as HTMLInputElement
    const again = fields.namedItem('password_again') as HTMLInputElement
    again.setCustomValidity(again.value === password.value ? '' : 'Mật khẩu nhập lại chưa khớp.')
  }

  /** Tạo tài khoản từ biểu mẫu. */
  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form)) as Record<string, string>
    const body = {
      username: values.username,
      display_name: values.display_name,
      password: values.password,
      role: values.role as Role,
    }
    if (await run(() => api.createAccount(body), `Đã tạo tài khoản ${body.username}.`)) form.reset()
  }

  /** Xác nhận trong hộp thoại: đặt lại mật khẩu hoặc xoá. */
  const confirm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const { kind, account } = dialog!
    const password = String(new FormData(event.currentTarget).get('password'))
    setDialog(null)
    if (kind === 'delete') await run(() => api.deleteAccount(account.id), `Đã xoá tài khoản ${account.username}.`)
    else await run(() => api.updateAccount(account.id, { password }), `Đã đổi mật khẩu của ${account.username}.`)
  }

  return (
    <div className="admin">
      <Header title="Quản trị tài khoản" />
      <form className="create" onInput={checkPasswords} onSubmit={create}>
        <h2>Tạo tài khoản</h2>
        <label className="filter">
          <span>Tên đăng nhập</span>
          <input name="username" required pattern="[A-Za-z0-9._\-]{3,50}" title="3-50 ký tự: chữ không dấu, số, dấu chấm, gạch" autoComplete="off" />
        </label>
        <label className="filter">
          <span>Tên hiển thị</span>
          <input name="display_name" required maxLength={100} autoComplete="off" />
        </label>
        <label className="filter">
          <span>Mật khẩu (ít nhất 6 ký tự)</span>
          <input name="password" type="password" required minLength={6} autoComplete="new-password" />
        </label>
        <label className="filter">
          <span>Nhập lại mật khẩu</span>
          <input name="password_again" type="password" required autoComplete="new-password" />
        </label>
        <label className="filter">
          <span>Vai trò</span>
          <select name="role" defaultValue="clinician">
            <option value="clinician">{ROLE_LABEL.clinician}</option>
            <option value="admin">{ROLE_LABEL.admin}</option>
          </select>
        </label>
        <button className="primary">Tạo tài khoản</button>
      </form>
      <p role="status" className={notice.failed ? 'error' : 'success'}>
        {notice.text}
      </p>
      {accounts && (
        <table>
          <thead>
            <tr>
              <th>Tên đăng nhập</th>
              <th>Tên hiển thị</th>
              <th>Vai trò</th>
              <th>Trạng thái</th>
              <th>Ngày tạo</th>
              <th>Đăng nhập gần nhất</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {accounts.map((account) => {
              const self = account.id === user.id
              return (
                <tr key={account.id} className={account.is_active ? '' : 'locked'}>
                  <td>{account.username}</td>
                  <td>{account.display_name}</td>
                  <td>
                    <select
                      aria-label={`Vai trò của ${account.username}`}
                      value={account.role}
                      disabled={self}
                      onChange={(e) =>
                        run(() => api.updateAccount(account.id, { role: e.target.value as Role }), `Đã đổi vai trò của ${account.username}.`)
                      }
                    >
                      <option value="clinician">{ROLE_LABEL.clinician}</option>
                      <option value="admin">{ROLE_LABEL.admin}</option>
                    </select>
                  </td>
                  <td>{account.is_active ? 'Đang hoạt động' : 'Đã khoá'}</td>
                  <td>{localTime(account.created_at)}</td>
                  <td>{localTime(account.last_login_at)}</td>
                  <td className="actions">
                    <button type="button" onClick={() => setDialog({ kind: 'password', account })}>
                      Đặt lại mật khẩu
                    </button>
                    {!self && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            run(
                              () => api.updateAccount(account.id, { is_active: !account.is_active }),
                              `Đã ${account.is_active ? 'khoá' : 'mở khoá'} tài khoản ${account.username}.`,
                            )
                          }
                        >
                          {account.is_active ? 'Khoá' : 'Mở khoá'}
                        </button>
                        <button type="button" className="danger" onClick={() => setDialog({ kind: 'delete', account })}>
                          Xoá
                        </button>
                      </>
                    )}
                    {self && <span className="note">Tài khoản của bạn</span>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      {dialog && (
        <dialog ref={dialogRef} onClose={() => setDialog(null)}>
          <form onSubmit={confirm}>
            {dialog.kind === 'delete' ? (
              <>
                <h2>Xoá tài khoản {dialog.account.username}?</h2>
                <p>Cài đặt đã lưu của tài khoản này cũng mất và không khôi phục được.</p>
              </>
            ) : (
              <>
                <h2>Đặt lại mật khẩu cho {dialog.account.username}</h2>
                <label className="filter">
                  <span>Mật khẩu mới (ít nhất 6 ký tự)</span>
                  <input name="password" type="password" required minLength={6} autoComplete="new-password" autoFocus />
                </label>
                <p className="note">
                  Tài khoản này sẽ bị đăng xuất khỏi mọi nơi{dialog.account.id === user.id && ', kể cả phiên bạn đang dùng'}.
                </p>
              </>
            )}
            <div className="dialog-actions">
              <button type="button" onClick={() => setDialog(null)}>
                Huỷ
              </button>
              <button className={dialog.kind === 'delete' ? 'danger' : 'primary'}>
                {dialog.kind === 'delete' ? 'Xoá tài khoản' : 'Đổi mật khẩu'}
              </button>
            </div>
          </form>
        </dialog>
      )}
    </div>
  )
}
