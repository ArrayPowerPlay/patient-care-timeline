// Kiểu dữ liệu và các hàm gọi API của backend.

export type EventType = 'admission' | 'discharge' | 'physical' | 'mental'
export type Role = 'admin' | 'clinician'
export type Priority = 'admissions' | 'los'
export type WindowMonths = 5 | 12

export interface User {
  id: number
  username: string
  display_name: string
  role: Role
}

export interface Account extends User {
  is_active: boolean
  created_at: string
  last_login_at: string | null
}

export interface Option {
  id: number
  name: string
  parent_id: number | null
}

export interface Meta {
  data_now: string
  areas: Option[]
  teams: Option[]
  practices: Option[]
  hospitals: Option[]
}

export interface Stay {
  id: number
  admitted_at: string
  discharged_at: string | null
  status: 'current' | 'closed' | 'missing_discharge'
}

/** Sự kiện gói gọn: [id, loại, thời điểm]. */
export type EventTuple = [number, EventType, string]

export interface Patient {
  id: number
  code: string
  area_id: number
  team_id: number
  practice_id: number
  hospital_id: number
  service: string
  los: number
  stays: Stay[]
  events: EventTuple[]
}

export interface Filters {
  area_id: number | null
  team_id: number | null
  practice_id: number | null
  hospital_id: number | null
  admitted_within: number
  ict_days: 30 | 60 | 90
  /** Chỉ hiện người nhập viện từ bấy nhiêu lần; null là tất cả. */
  min_admissions: number | null
}

export interface Settings {
  filters: Filters
  priority: Priority
  window_months: WindowMonths
}

export interface Vitals {
  temp: number
  pulse: number
  blood_pressure: string
  resp: number
  spo2: number
  glucose: number
}

export interface AdmissionDetails {
  reason: string
  symptoms: string[]
  diagnosis: string
  vitals: Vitals
}

export interface DischargeDetails {
  diagnosis: string
  medicines: string[]
  destination: string
  follow_up: string
}

export interface PhysicalDetails {
  place: string
  duration_minutes: number
  vitals: Vitals
  tasks: string[]
  note: string
  next_visit: string
}

export interface MentalDetails {
  setting: string
  mood: string
  cognition: string
  risk: string
  plan: string
}

export interface StayInfo {
  hospital: string
  ward: string
  admitted_at: string
  discharged_at: string | null
  days: number | null
  previous_stay: 'none' | 'known' | 'missing_discharge'
  days_since_discharge: number | null
  next_care_at: string | null
}

interface EventBase {
  id: number
  occurred_at: string
  staff: string
  patient: {
    id: number
    code: string
    age: number
    sex: string
    condition: string
    comorbidities: string[]
    allergies: string[]
    practice: string
    team: string
    area: string
  }
  previous_id: number | null
  next_id: number | null
}

export type EventDetail = EventBase &
  (
    | { type: 'admission'; details: AdmissionDetails; stay: StayInfo }
    | { type: 'discharge'; details: DischargeDetails; stay: StayInfo }
    | { type: 'physical'; details: PhysicalDetails; stay: null }
    | { type: 'mental'; details: MentalDetails; stay: null }
  )

/** Lỗi do backend trả về, kèm mã HTTP và câu thông báo tiếng Việt. */
export class ApiError extends Error {
  status: number

  /** Lưu mã HTTP cùng thông báo. */
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

let onUnauthorized = () => {}

/** Đăng ký việc cần làm khi phiên hết hạn (ví dụ quay về trang đăng nhập). */
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

/** Gọi API dạng JSON; ném `ApiError` khi thất bại. */
async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'Không kết nối được máy chủ. Hãy thử lại.')
  }
  if (!response.ok) {
    if (response.status === 401 && path !== '/auth/login') onUnauthorized()
    const data = await response.json().catch(() => null)
    const message = typeof data?.detail === 'string' ? data.detail : 'Có lỗi xảy ra. Hãy thử lại.'
    throw new ApiError(response.status, message)
  }
  return (response.status === 204 ? undefined : await response.json()) as T
}

export const api = {
  me: () => request<User>('GET', '/auth/me'),
  login: (username: string, password: string) => request<User>('POST', '/auth/login', { username, password }),
  logout: () => request<void>('POST', '/auth/logout'),
  meta: () => request<Meta>('GET', '/meta'),
  patients: () => request<Patient[]>('GET', '/patients'),
  event: (id: number) => request<EventDetail>('GET', `/events/${id}`),
  settings: () => request<Settings>('GET', '/settings'),
  saveSettings: (patch: Partial<Settings>) => request<Settings>('PATCH', '/settings', patch),
  accounts: () => request<Account[]>('GET', '/admin/users'),
  createAccount: (body: { username: string; display_name: string; password: string; role: Role }) =>
    request<Account>('POST', '/admin/users', body),
  updateAccount: (
    id: number,
    body: Partial<{ display_name: string; role: Role; is_active: boolean; password: string }>,
  ) => request<Account>('PATCH', `/admin/users/${id}`, body),
  deleteAccount: (id: number) => request<void>('DELETE', `/admin/users/${id}`),
}

/** Lấy câu thông báo để hiện cho người dùng từ một lỗi bất kỳ. */
export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Có lỗi xảy ra. Hãy thử lại.'
}
