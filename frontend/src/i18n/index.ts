// Đa ngôn ngữ Việt/Anh: ngôn ngữ đang chọn, hàm dịch câu chữ giao diện và hàm dịch dữ liệu từ máy chủ.
import { createContext, useContext } from 'react'
import EN_DATA from './en-data.json'
import { EN_UI, type UiKey } from './en-ui'

export type { UiKey }
export type Lang = 'vi' | 'en'
export type Params = Record<string, string | number>

const STORAGE_KEY = 'ngon-ngu'
const STAFF_TITLES: [prefix: string, english: (name: string) => string][] = [
  ['BS. Tâm thần ', (name) => `Dr. ${name} (Psychiatry)`],
  ['BS. ', (name) => `Dr. ${name}`],
  ['ĐD. ', (name) => `Nurse ${name}`],
]

/** Tên hiển thị trùng với tên vai trò, ví dụ tài khoản quản trị tạo theo README. */
const ROLE_NAMES: UiKey[] = ['Quản trị viên', 'Nhân viên y tế']

export interface Translator {
  lang: Lang
  /** Dịch câu chữ của giao diện; TypeScript báo lỗi nếu câu chưa có bản tiếng Anh. */
  t: (key: UiKey, params?: Params) => string
  /** Dịch nội dung do máy chủ gửi (tên khoa, chẩn đoán, lỗi…); chưa có bản dịch thì giữ nguyên. */
  tData: (text: string) => string
  /** Đổi chức danh trong tên người phụ trách hoặc tên tài khoản, giữ nguyên họ tên. */
  tStaff: (name: string) => string
}

/** Tạo bộ dịch cho một ngôn ngữ. */
export function createTranslator(lang: Lang): Translator {
  const data = EN_DATA as Record<string, string>
  return {
    lang,
    t: (key, params = {}) => {
      const values: Params = { ...params, s: params.n === 1 ? '' : 's' }
      return (lang === 'en' ? EN_UI[key] : key).replace(/\{(\w+)\}/g, (_, name: string) => String(values[name]))
    },
    tData: (text) => (lang === 'en' ? (data[text] ?? text) : text),
    tStaff: (name) => {
      const role = ROLE_NAMES.find((key) => key === name)
      if (lang === 'en' && role) return EN_UI[role]
      const title = lang === 'en' && STAFF_TITLES.find(([prefix]) => name.startsWith(prefix))
      return title ? title[1](name.slice(title[0].length)) : name
    },
  }
}

/** Ngôn ngữ đã chọn lần trước trên trình duyệt này; lần đầu là tiếng Việt. */
export function storedLang(): Lang {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'vi'
  } catch {
    return 'vi' // trình duyệt chặn lưu trữ thì dùng mặc định
  }
}

/** Nhớ ngôn ngữ cho lần mở sau. */
export function storeLang(lang: Lang) {
  try {
    localStorage.setItem(STORAGE_KEY, lang)
  } catch {
    // Trình duyệt chặn lưu trữ: vẫn đổi được ngôn ngữ, chỉ không nhớ cho lần sau.
  }
}

export const I18nContext = createContext<Translator & { setLang: (lang: Lang) => void }>({
  ...createTranslator('vi'),
  setLang: () => {},
})

/** Lấy bộ dịch của ngôn ngữ đang chọn; component tự vẽ lại khi đổi ngôn ngữ. */
export const useI18n = () => useContext(I18nContext)
