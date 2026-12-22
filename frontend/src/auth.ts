// Ngữ cảnh đăng nhập: tài khoản hiện tại và cách thay đổi nó.
import { createContext, useContext } from 'react'
import type { User } from './api'

export interface Auth {
  user: User
  logout: () => void
}

export const AuthContext = createContext<Auth | null>(null)

/** Lấy tài khoản đang đăng nhập; chỉ dùng bên trong các trang cần đăng nhập. */
export function useAuth(): Auth {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth phải dùng trong trang đã đăng nhập')
  return auth
}
