// Xử lý ngày giờ. Mọi thời điểm được coi là UTC để không phụ thuộc múi giờ của máy người xem.

export const DAY = 86_400_000

/** Đổi chuỗi "2016-07-18T09:45" thành mili giây. */
export function parseTime(text: string): number {
  return Date.parse(`${text.length === 10 ? `${text}T00:00` : text}Z`)
}

/** Mốc 0 giờ của ngày chứa thời điểm này. */
export function dayOf(time: number): number {
  return Math.floor(time / DAY) * DAY
}

/** Lùi lại một số tháng tính từ một ngày, ví dụ 19/07 lùi 5 tháng là 19/02. */
export function monthsBefore(day: number, months: number): number {
  const date = new Date(day)
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - months, date.getUTCDate())
}

/** Thêm số 0 ở đầu cho đủ hai chữ số. */
const pad = (n: number) => String(n).padStart(2, '0')

/** "18/07". */
export function formatDayMonth(time: number): string {
  const date = new Date(time)
  return `${pad(date.getUTCDate())}/${pad(date.getUTCMonth() + 1)}`
}

/** "18/07/2016". */
export function formatDate(time: number): string {
  return `${formatDayMonth(time)}/${new Date(time).getUTCFullYear()}`
}

/** "09:45". */
export function formatClock(time: number): string {
  const date = new Date(time)
  return `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`
}

export interface Tick {
  time: number
  label: string
}

/** Vạch chia trục: theo tháng khi xem dài, theo ngày (lùi từ hôm nay) khi phóng to. */
export function axisTicks(start: number, end: number, today: number, width: number): Tick[] {
  const ticks: Tick[] = []
  const days = (end - start) / DAY
  if (days > 75) {
    const first = new Date(start)
    for (let i = 0; ; i++) {
      const time = Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + i, 1)
      if (time > end) return ticks
      const date = new Date(time)
      if (time >= start)
        ticks.push({ time, label: `T${date.getUTCMonth() + 1}/${String(date.getUTCFullYear()).slice(2)}` })
    }
  }
  const step = [1, 2, 7, 14].find((n) => (width / days) * n >= 52) ?? 28
  for (let time = today; time >= start; time -= step * DAY) {
    if (time < end) ticks.unshift({ time: time + DAY / 2, label: formatDayMonth(time) })
  }
  return ticks
}
