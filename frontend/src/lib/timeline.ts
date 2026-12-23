// Tính toán cho dòng thời gian: gom sự kiện theo ngày, chia giai đoạn, ngoặc nằm viện, xếp nhãn.
import type { EventTuple, EventType, Patient } from '../api'
import { DAY, dayOf, parseTime } from './time'

export interface DayGroup {
  day: number
  events: EventTuple[]
}

/** Gom các sự kiện cùng ngày (vẫn giữ đủ từng sự kiện), bỏ những ngày trước khung thời gian. */
export function groupByDay(events: EventTuple[], windowStart: number): DayGroup[] {
  const groups: DayGroup[] = []
  for (const event of events) {
    const day = dayOf(parseTime(event[2]))
    if (day < windowStart) continue
    const last = groups.at(-1)
    if (last?.day === day) last.events.push(event)
    else groups.push({ day, events: [event] })
  }
  return groups
}

/** before: trước lần nhập viện đầu tiên; unknown: sau đợt thiếu ngày xuất viện, không rõ ở đâu. */
export type StageKind = 'before' | 'inside' | 'after' | 'unknown'

export interface Stage {
  kind: StageKind
  start: number
  end: number
  physical: number
  mental: number
  /** Bị mốc đầu khung xem cắt mất một phần (dấu *). */
  truncated: boolean
  /** Ngày của các lần chăm sóc đầu và cuối trong giai đoạn, để đặt nhãn ngay trên các chấm. */
  careDays: number[]
}

/** Chia lịch sử thành các giai đoạn theo mốc nhập/xuất viện và đếm số lần chăm sóc từng giai đoạn. */
export function buildStages(patient: Patient, windowStart: number, now: number): Stage[] {
  const spans: { kind: StageKind; start: number; end: number }[] = []
  let kind: StageKind = 'before'
  let cursor = patient.events.length ? parseTime(patient.events[0][2]) : now
  for (const stay of patient.stays) {
    const admitted = parseTime(stay.admitted_at)
    spans.push({ kind, start: cursor, end: admitted })
    if (stay.status === 'missing_discharge') {
      kind = 'unknown'
      cursor = admitted
    } else {
      const end = stay.discharged_at ? parseTime(stay.discharged_at) : now
      spans.push({ kind: 'inside', start: admitted, end })
      kind = 'after'
      cursor = end
    }
  }
  const care = patient.events
    .filter(([, type]) => type === 'physical' || type === 'mental')
    .map(([, type, text]) => ({ type, time: parseTime(text) }))
    .filter((event) => event.time >= windowStart)
  return spans
    .filter((span) => span.end >= windowStart)
    .map((span, index) => {
      const own = care.filter((e) => (index === 0 ? e.time >= span.start : e.time > span.start) && e.time <= span.end)
      return {
        ...span,
        physical: own.filter((e) => e.type === 'physical').length,
        mental: own.filter((e) => e.type === 'mental').length,
        truncated: span.start < windowStart,
        careDays: own.map((e) => dayOf(e.time)),
      }
    })
}

/** Có ghi số cho giai đoạn này không: có chăm sóc, hoặc ở nhà sau xuất viện mà 0 lần. */
export function hasCount(stage: Stage): boolean {
  return stage.physical + stage.mental > 0 || stage.kind === 'after'
}

export interface Bracket {
  id: number
  startDay: number
  endDay: number
  /** Thời gian nằm viện: số ngày, hoặc số giờ khi ra viện cùng ngày. */
  length: number
  unit: 'day' | 'hour'
}

/** Ngoặc cho các đợt có đủ ngày vào và ra. Ra viện cùng ngày thì ghi số giờ. */
export function buildBrackets(patient: Patient, windowStart: number): Bracket[] {
  return patient.stays.flatMap((stay) => {
    if (!stay.discharged_at) return []
    const start = parseTime(stay.admitted_at)
    const end = parseTime(stay.discharged_at)
    if (end < windowStart) return []
    const days = (dayOf(end) - dayOf(start)) / DAY
    const length = days || Math.max(1, Math.round((end - start) / 3_600_000))
    return [{ id: stay.id, startDay: dayOf(start), endDay: dayOf(end), length, unit: days ? 'day' : 'hour' }]
  })
}

/**
 * Dịch các nhãn vừa đủ để không đè nhau mà vẫn gần vị trí mong muốn nhất.
 * `items` phải xếp theo `center` tăng dần; trả về tâm mới của từng nhãn.
 * `weight` càng lớn thì nhãn càng ít bị đẩy khỏi vị trí mong muốn (mặc định 1).
 */
export function spreadLabels(items: { center: number; width: number; weight?: number }[], min: number, max: number): number[] {
  interface Cluster {
    members: number[]
    width: number
    weight: number
    /** Tổng (có trọng số) vị trí cạnh trái mong muốn của cụm, tính theo từng thành viên. */
    wanted: number
  }
  /** Cạnh trái tốt nhất của một cụm, không vượt ra ngoài hai biên. */
  const left = (c: Cluster) => Math.max(min, Math.min(max - c.width, c.wanted / c.weight))
  const clusters: Cluster[] = []
  items.forEach((item, index) => {
    const weight = item.weight ?? 1
    let cluster: Cluster = { members: [index], width: item.width, weight, wanted: (item.center - item.width / 2) * weight }
    let previous = clusters.at(-1)
    while (previous && left(previous) + previous.width > left(cluster)) {
      clusters.pop()
      cluster = {
        members: [...previous.members, ...cluster.members],
        width: previous.width + cluster.width,
        weight: previous.weight + cluster.weight,
        wanted: previous.wanted + cluster.wanted - cluster.weight * previous.width,
      }
      previous = clusters.at(-1)
    }
    clusters.push(cluster)
  })
  const centers: number[] = []
  for (const cluster of clusters) {
    let edge = left(cluster)
    for (const member of cluster.members) {
      centers[member] = edge + items[member].width / 2
      edge += items[member].width
    }
  }
  return centers
}

/** Tìm ngày có chấm gần con trỏ nhất, trong khoảng cách tối đa cho phép. */
export function nearestDay(
  groups: DayGroup[],
  x: (day: number) => number,
  pointer: number,
  maxDistance: number,
): DayGroup | null {
  let best: DayGroup | null = null
  let bestDistance = maxDistance
  for (const group of groups) {
    const distance = Math.abs(x(group.day) - pointer)
    if (distance <= bestDistance) {
      best = group
      bestDistance = distance
    }
  }
  return best
}

/** Thứ tự vẽ từ dưới lên trên: nhập viện luôn nằm trên cùng. */
export const DRAW_ORDER: EventType[] = ['physical', 'mental', 'discharge', 'admission']
