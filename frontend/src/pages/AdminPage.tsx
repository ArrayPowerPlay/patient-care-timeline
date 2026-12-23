// Màn hình quản trị: tạo tài khoản, đổi vai trò, khoá/mở, đặt lại mật khẩu, xoá.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, errorMessage, type Account, type Role } from '../api'
import { useAuth } from '../auth'
import Header from '../components/Header'
import { useI18n, type Lang, type Params, type UiKey } from '../i18n'

const ROLE_LABEL: Record<Role, UiKey> = { admin: 'Quản trị viên', clinician: 'Nhân viên y tế' }

/** Đổi giờ UTC của máy chủ sang giờ máy người xem. */
function localTime(text: string, lang: Lang): string {
  return new Date(text).toLocaleString(lang === 'en' ? 'en-GB' : 'vi-VN', { dateStyle: 'short', timeStyle: 'short' })
}

/** Thông báo chưa dịch: thành công (câu của giao diện) hoặc lỗi (câu do máy chủ gửi). */
type Notice = { done: UiKey; params: Params } | { error: string }

type Dialog = { kind: 'password' | 'delete'; account: Account }

/** Trang quản lý tài khoản, chỉ quản trị viên vào được (backend cũng kiểm tra lại). */
export default function AdminPage() {
  const { user } = useAuth()
  const { t, tData, tStaff, lang } = useI18n()
  const [accounts, setAccounts] = useState<Account[] | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    api.accounts().then(setAccounts, (e) => setNotice({ error: errorMessage(e) }))
  }, [])

  useEffect(() => {
    if (dialog) dialogRef.current?.showModal()
  }, [dialog])

  /** Chạy một thao tác, tải lại danh sách và báo kết quả. Trả về true nếu thành công. */
  const run = async (action: () => Promise<unknown>, done: UiKey, name: string): Promise<boolean> => {
    try {
      await action()
      setAccounts(await api.accounts())
      setNotice({ done, params: { name } })
      return true
    } catch (e) {
      setNotice({ error: errorMessage(e) })
      return false
    }
  }

  /** Hai lần nhập mật khẩu phải giống nhau, nếu không trình duyệt chặn gửi và báo ngay tại ô. */
  const checkPasswords = (event: FormEvent<HTMLFormElement>) => {
    const fields = event.currentTarget.elements
    const password = fields.namedItem('password') as HTMLInputElement
    const again = fields.namedItem('password_again') as HTMLInputElement
    again.setCustomValidity(again.value === password.value ? '' : t('Mật khẩu nhập lại chưa khớp.'))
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
    if (await run(() => api.createAccount(body), 'Đã tạo tài khoản {name}.', body.username)) form.reset()
  }

  /** Xác nhận trong hộp thoại: đặt lại mật khẩu hoặc xoá. */
  const confirm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const { kind, account } = dialog!
    const password = String(new FormData(event.currentTarget).get('password'))
    setDialog(null)
    if (kind === 'delete') await run(() => api.deleteAccount(account.id), 'Đã xoá tài khoản {name}.', account.username)
    else await run(() => api.updateAccount(account.id, { password }), 'Đã đổi mật khẩu của {name}.', account.username)
  }

  return (
    <>
      <Header title={t('Quản trị tài khoản')} />
      <div className="admin">
        <form className="create" onInput={checkPasswords} onSubmit={create}>
          <h2>{t('Tạo tài khoản')}</h2>
          <label className="filter">
            <span>{t('Tên đăng nhập')}</span>
            <input name="username" required pattern="[A-Za-z0-9._\-]{3,50}" title={t('3-50 ký tự: chữ không dấu, số, dấu chấm, gạch')} autoComplete="off" />
          </label>
          <label className="filter">
            <span>{t('Tên hiển thị')}</span>
            <input name="display_name" required maxLength={100} autoComplete="off" />
          </label>
          <label className="filter">
            <span>{t('Mật khẩu (ít nhất 6 ký tự)')}</span>
            <input name="password" type="password" required minLength={6} autoComplete="new-password" />
          </label>
          <label className="filter">
            <span>{t('Nhập lại mật khẩu')}</span>
            <input name="password_again" type="password" required autoComplete="new-password" />
          </label>
          <label className="filter">
            <span>{t('Vai trò')}</span>
            <select name="role" defaultValue="clinician">
              <option value="clinician">{t(ROLE_LABEL.clinician)}</option>
              <option value="admin">{t(ROLE_LABEL.admin)}</option>
            </select>
          </label>
          <button className="primary">{t('Tạo tài khoản')}</button>
        </form>
        <p role="status" className={notice && 'error' in notice ? 'error' : 'success'}>
          {notice && ('error' in notice ? tData(notice.error) : t(notice.done, notice.params))}
        </p>
        {accounts && (
          <table>
            <thead>
              <tr>
                <th>{t('Tên đăng nhập')}</th>
                <th>{t('Tên hiển thị')}</th>
                <th>{t('Vai trò')}</th>
                <th>{t('Trạng thái')}</th>
                <th>{t('Ngày tạo')}</th>
                <th>{t('Đăng nhập gần nhất')}</th>
                <th>{t('Thao tác')}</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((account) => {
                const self = account.id === user.id
                return (
                  <tr key={account.id} className={account.is_active ? '' : 'locked'}>
                    <td>{account.username}</td>
                    <td>{tStaff(account.display_name)}</td>
                    <td>
                      <select
                        aria-label={t('Vai trò của {name}', { name: account.username })}
                        value={account.role}
                        disabled={self}
                        onChange={(e) =>
                          run(() => api.updateAccount(account.id, { role: e.target.value as Role }), 'Đã đổi vai trò của {name}.', account.username)
                        }
                      >
                        <option value="clinician">{t(ROLE_LABEL.clinician)}</option>
                        <option value="admin">{t(ROLE_LABEL.admin)}</option>
                      </select>
                    </td>
                    <td>{t(account.is_active ? 'Đang hoạt động' : 'Đã khoá')}</td>
                    <td>{localTime(account.created_at, lang)}</td>
                    <td>{account.last_login_at ? localTime(account.last_login_at, lang) : t('Chưa lần nào')}</td>
                    <td className="actions">
                      <button type="button" onClick={() => setDialog({ kind: 'password', account })}>
                        {t('Đặt lại mật khẩu')}
                      </button>
                      {!self && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              run(
                                () => api.updateAccount(account.id, { is_active: !account.is_active }),
                                account.is_active ? 'Đã khoá tài khoản {name}.' : 'Đã mở khoá tài khoản {name}.',
                                account.username,
                              )
                            }
                          >
                            {t(account.is_active ? 'Khoá' : 'Mở khoá')}
                          </button>
                          <button type="button" className="danger" onClick={() => setDialog({ kind: 'delete', account })}>
                            {t('Xoá')}
                          </button>
                        </>
                      )}
                      {self && <span className="note">{t('Tài khoản của bạn')}</span>}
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
                  <h2>{t('Xoá tài khoản {name}?', { name: dialog.account.username })}</h2>
                  <p>{t('Cài đặt đã lưu của tài khoản này cũng mất và không khôi phục được.')}</p>
                </>
              ) : (
                <>
                  <h2>{t('Đặt lại mật khẩu cho {name}', { name: dialog.account.username })}</h2>
                  <label className="filter">
                    <span>{t('Mật khẩu mới (ít nhất 6 ký tự)')}</span>
                    <input name="password" type="password" required minLength={6} autoComplete="new-password" autoFocus />
                  </label>
                  <p className="note">
                    {t(
                      dialog.account.id === user.id
                        ? 'Tài khoản này sẽ bị đăng xuất khỏi mọi nơi, kể cả phiên bạn đang dùng.'
                        : 'Tài khoản này sẽ bị đăng xuất khỏi mọi nơi.',
                    )}
                  </p>
                </>
              )}
              <div className="dialog-actions">
                <button type="button" onClick={() => setDialog(null)}>
                  {t('Huỷ')}
                </button>
                <button className={dialog.kind === 'delete' ? 'danger' : 'primary'}>
                  {t(dialog.kind === 'delete' ? 'Xoá tài khoản' : 'Đổi mật khẩu')}
                </button>
              </div>
            </form>
          </dialog>
        )}
      </div>
    </>
  )
}
