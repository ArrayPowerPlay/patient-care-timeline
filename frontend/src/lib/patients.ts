// Lọc, đếm số lần nhập viện, chia hai tầng, sắp xếp và gộp nhóm bệnh nhân.
import type { Filters, Patient, Priority } from '../api'
import { DAY, dayOf, parseTime } from './time'

/** Từ mức này trở lên thì số lần nhập viện được tô đỏ. */
export const FREQUENT_ADMISSIONS = 3

export const DEFAULT_FILTERS: Filters = {
  area_id: null,
  team_id: null,
  practice_id: null,
  hospital_id: null,
  admitted_within: 1,
  ict_days: 30,
  min_admissions: null,
}

/** Bệnh nhân kèm số lần nhập viện trong khung 5/12 tháng đang chọn. */
export interface Row {
  patient: Patient
  admissions: number
}

/** Đếm mọi lần nhập viện từ đầu khung thời gian, tính cả lần đang nằm. */
export function countAdmissions(patient: Patient, windowStart: number): number {
  return patient.stays.filter((stay) => parseTime(stay.admitted_at) >= windowStart).length
}

/** Số ngày từ lần chăm sóc gần nhất tới hôm nay. */
function daysSinceCare(patient: Patient, today: number): number {
  const last = patient.events.findLast(([, type]) => type === 'physical' || type === 'mental')
  return last ? (today - dayOf(parseTime(last[2]))) / DAY : Infinity
}

/** Áp dụng bộ lọc rồi gắn số lần nhập viện cho từng bệnh nhân. */
export function filterPatients(patients: Patient[], filters: Filters, windowStart: number, today: number): Row[] {
  return patients
    .filter(
      (p) =>
        (filters.area_id === null || p.area_id === filters.area_id) &&
        (filters.team_id === null || p.team_id === filters.team_id) &&
        (filters.practice_id === null || p.practice_id === filters.practice_id) &&
        (filters.hospital_id === null || p.hospital_id === filters.hospital_id) &&
        daysSinceCare(p, today) <= filters.ict_days,
    )
    .map((patient) => ({ patient, admissions: countAdmissions(patient, windowStart) }))
    .filter((row) => row.admissions >= (filters.min_admissions ?? 0))
}

/** Xếp giảm dần theo cột ưu tiên; bằng nhau thì xét cột còn lại, cuối cùng theo mã bệnh nhân. */
export function sortRows(rows: Row[], priority: Priority): Row[] {
  return rows.toSorted((a, b) => {
    const byAdmissions = b.admissions - a.admissions
    const byLos = b.patient.los - a.patient.los
    const [first, second] = priority === 'admissions' ? [byAdmissions, byLos] : [byLos, byAdmissions]
    return first || second || a.patient.id - b.patient.id
  })
}

/** Chia hai tầng: mới nhập trong N ngày qua, và nhập trước đó mà còn nằm viện. */
export function splitTiers(rows: Row[], admittedWithin: number): [Row[], Row[]] {
  return [
    rows.filter((row) => row.patient.los <= admittedWithin),
    rows.filter((row) => row.patient.los > admittedWithin),
  ]
}

export interface Group {
  value: number
  start: number
  size: number
}

/** Gộp các dòng liền nhau có cùng giá trị ở cột ưu tiên, để chỉ ghi giá trị một lần như trong sách. */
export function groupRows(rows: Row[], priority: Priority): Group[] {
  const groups: Group[] = []
  rows.forEach((row, index) => {
    const value = priority === 'admissions' ? row.admissions : row.patient.los
    const last = groups.at(-1)
    if (last?.value === value) last.size++
    else groups.push({ value, start: index, size: 1 })
  })
  return groups
}
