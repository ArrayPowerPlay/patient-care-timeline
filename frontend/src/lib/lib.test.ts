// Test các phép tính của dashboard: thời gian, lọc, sắp xếp, giai đoạn, ngoặc, xếp nhãn.
import { describe, expect, it } from 'vitest'
import type { EventTuple, Patient, Stay } from '../api'
import { createTranslator } from '../i18n'
import { DEFAULT_FILTERS, countAdmissions, filterPatients, groupRows, sortRows, splitTiers } from './patients'
import { DAY, axisTicks, dayOf, monthsBefore, parseTime, placeView } from './time'
import { buildBrackets, buildStages, groupByDay, hasCount, nearestDay, spreadLabels } from './timeline'

const NOW = parseTime('2016-07-19T08:00')
const TODAY = dayOf(NOW)
const FIVE = monthsBefore(TODAY, 5)
const TWELVE = monthsBefore(TODAY, 12)

/** Tạo bệnh nhân mẫu từ các đợt [vào, ra] và các lần chăm sóc [loại, thời điểm]. Ra = '?' là thiếu ngày ra. */
function patient(id: number, stays: [string, string | null][], care: ['physical' | 'mental', string][] = []): Patient {
  const list: Stay[] = stays.map(([admitted_at, out], i) => ({
    id: id * 100 + i,
    admitted_at,
    discharged_at: out === '?' ? null : out,
    status: out === '?' ? 'missing_discharge' : out ? 'closed' : 'current',
  }))
  const events: EventTuple[] = [
    ...care.map(([type, time]) => [0, type, time] as EventTuple),
    ...list.flatMap((s) => [
      [0, 'admission', s.admitted_at] as EventTuple,
      ...(s.discharged_at ? [[0, 'discharge', s.discharged_at] as EventTuple] : []),
    ]),
  ].sort((a, b) => a[2].localeCompare(b[2]))
  return {
    id, code: `Patient ${id}`, area_id: 1, team_id: 1, practice_id: 1, hospital_id: 1, service: '',
    los: (TODAY - dayOf(parseTime(list.at(-1)!.admitted_at))) / DAY, stays: list, events,
  }
}

const current: [string, null] = ['2016-07-18T10:00', null]

describe('thời gian', () => {
  it('lùi đúng 5 và 12 tháng', () => {
    expect(new Date(FIVE).toISOString()).toMatch(/^2016-02-19/)
    expect(new Date(TWELVE).toISOString()).toMatch(/^2015-07-19/)
  })
  it('đặt khoảng phóng to không vượt ra ngoài khung', () => {
    expect(placeView(-50, 30, [0, 100])).toEqual([0, 30])
    expect(placeView(40, 30, [0, 100])).toEqual([40, 70])
    expect(placeView(90, 30, [0, 100])).toEqual([70, 100])
    expect(placeView(10, 300, [0, 100])).toEqual([0, 100])
  })
  it('trục chia theo tháng, và theo ngày khi phóng to', () => {
    expect(axisTicks(FIVE, TODAY + DAY, TODAY, 900).map((t) => t.label)).toEqual(['T3/16', 'T4/16', 'T5/16', 'T6/16', 'T7/16'])
    expect(axisTicks(FIVE, TODAY + DAY, TODAY, 900, 'en').map((t) => t.label)[0]).toBe('Mar ’16')
    expect(axisTicks(TWELVE, TODAY + DAY, TODAY, 370).map((t) => t.label)).toEqual(['T9/15', 'T11/15', 'T1/16', 'T3/16', 'T5/16', 'T7/16'])
    expect(axisTicks(TODAY - 29 * DAY, TODAY + DAY, TODAY, 300).map((t) => t.label)).toEqual(['21/06', '28/06', '05/07', '12/07', '19/07'])
  })
})

describe('đếm, lọc và sắp xếp', () => {
  it('đếm theo khung 5/12 tháng, tính cả ngày đầu khung và lần đang nằm', () => {
    const p = patient(1, [['2015-10-01T09:00', '2015-10-05T09:00'], ['2016-02-19T00:10', '2016-02-22T09:00'], current])
    expect(countAdmissions(p, FIVE)).toBe(2)
    expect(countAdmissions(p, TWELVE)).toBe(3)
  })
  it('lọc theo ngày chăm sóc gần nhất và theo số lần nhập viện tối thiểu', () => {
    const recent = patient(1, [current], [['physical', '2016-06-19T10:00']])
    const older = patient(2, [current], [['mental', '2016-06-18T10:00']])
    const ids = (ict_days: 30 | 60, min_admissions: number | null = null) =>
      filterPatients([recent, older], { ...DEFAULT_FILTERS, ict_days, min_admissions }, FIVE, TODAY).map((r) => r.patient.id)
    expect(ids(30)).toEqual([1])
    expect(ids(60)).toEqual([1, 2])
    expect(ids(60, 1)).toEqual([1, 2])
    expect(ids(60, 2)).toEqual([])
  })
  it('xếp giảm dần, bằng nhau thì xét cột còn lại rồi tới mã', () => {
    const make = (id: number, admissions: number, los: number) => ({ admissions, patient: { ...patient(id, [current]), los } })
    const rows = [make(4, 2, 9), make(1, 3, 1), make(3, 3, 5), make(2, 3, 5)]
    const ids = (p: 'admissions' | 'los') => sortRows(rows, p).map((r) => r.patient.id)
    expect(ids('admissions')).toEqual([2, 3, 1, 4])
    expect(ids('los')).toEqual([4, 2, 3, 1])
    expect(groupRows(sortRows(rows, 'admissions'), 'admissions')).toEqual([
      { value: 3, start: 0, size: 3 },
      { value: 2, start: 3, size: 1 },
    ])
    expect(splitTiers(rows, 1).map((t) => t.length)).toEqual([1, 3])
  })
})

describe('giai đoạn và ngoặc', () => {
  const labels = (p: Patient, start = FIVE) =>
    buildStages(p, start, NOW).filter(hasCount).map((s) => [s.kind, s.physical, s.mental, s.truncated])

  it('đếm trước, trong, sau; ghi 0 khi về nhà không được chăm sóc; để trống khi trong viện không có', () => {
    const p = patient(
      1,
      [['2016-06-11T16:00', '2016-07-11T11:00'], current],
      [['physical', '2015-08-01T10:00'], ['physical', '2016-05-01T10:00'], ['mental', '2016-06-28T10:00']],
    )
    expect(labels(p)).toEqual([['before', 1, 0, true], ['inside', 0, 1, false], ['after', 0, 0, false]])
    expect(labels(p, TWELVE)[0]).toEqual(['before', 2, 0, false])
  })
  it('đợt thiếu ngày ra: không vẽ ngoặc, không ghi 0', () => {
    const p = patient(1, [['2016-04-09T06:00', '?'], current])
    expect(buildBrackets(p, FIVE)).toEqual([])
    expect(labels(p)).toEqual([])
  })
  it('ghi số ngày, hoặc số giờ khi nhập và xuất cùng ngày', () => {
    const p = patient(1, [['2016-04-13T18:20', '2016-05-04T11:00'], ['2016-06-01T08:00', '2016-06-01T14:10'], current])
    expect(buildBrackets(p, FIVE).map((b) => [b.length, b.unit])).toEqual([[21, 'day'], [6, 'hour']])
  })
})

describe('chấm và nhãn', () => {
  it('gom theo ngày mà không mất sự kiện, và bắt ngày gần nhất', () => {
    const p = patient(1, [current], [['physical', '2016-07-18T08:00'], ['mental', '2016-07-10T09:00'], ['physical', '2016-01-01T09:00']])
    const groups = groupByDay(p.events, FIVE)
    expect(groups.map((g) => g.events.length)).toEqual([1, 2])
    const x = (day: number) => ((day - TODAY) / DAY) * 5
    expect(nearestDay(groups, x, -8, 16)).toBe(groups[1])
    expect(nearestDay(groups, x, 100, 16)).toBeNull()
  })
  it('nhãn không đè nhau, giữ thứ tự và nằm trong khung', () => {
    const items = [5, 12, 14, 200, 298].map((center) => ({ center, width: 30 }))
    const centers = spreadLabels(items, 0, 300)
    for (let i = 1; i < centers.length; i++) expect(centers[i] - centers[i - 1]).toBeGreaterThanOrEqual(30 - 1e-9)
    expect(centers[0]).toBeGreaterThanOrEqual(15)
    expect(centers.at(-1)).toBeLessThanOrEqual(285)
    expect(centers[3]).toBe(200)
  })
  it('nhãn có trọng số lớn ít bị đẩy lệch hơn', () => {
    const [light, heavy] = spreadLabels([{ center: 100, width: 30 }, { center: 110, width: 30, weight: 9 }], 0, 300)
    expect(heavy - light).toBe(30)
    expect(heavy).toBeCloseTo(112)
  })
})

describe('dịch Việt/Anh', () => {
  const vi = createTranslator('vi')
  const en = createTranslator('en')
  it('điền giá trị, chia số nhiều tiếng Anh, tiếng Việt giữ nguyên', () => {
    expect([en.t('{n} ngày', { n: 1 }), en.t('{n} ngày', { n: 7 }), vi.t('{n} ngày', { n: 1 })]).toEqual(['1 day', '7 days', '1 ngày'])
    expect(en.t('Đã tạo tài khoản {name}.', { name: 'lan' })).toBe('Account lan created.')
  })
  it('dịch dữ liệu và chức danh, chữ lạ thì giữ nguyên', () => {
    expect([en.tData('Trầm cảm'), en.tData('Penicillin'), vi.tData('Trầm cảm')]).toEqual(['Depression', 'Penicillin', 'Trầm cảm'])
    expect(en.tStaff('BS. Tâm thần Lê Thu Hà')).toBe('Dr. Lê Thu Hà (Psychiatry)')
    expect(en.tStaff('ĐD. Lê Thu Hà')).toBe('Nurse Lê Thu Hà')
    expect([en.tStaff('Quản trị viên'), vi.tStaff('Quản trị viên'), en.tStaff('Nam')]).toEqual(['Administrator', 'Quản trị viên', 'Nam'])
    expect(vi.tStaff('ĐD. Lê Thu Hà')).toBe('ĐD. Lê Thu Hà')
  })
})
