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

/** Khoảng ngày đang xem: [đầu, cuối), tính bằng mili giây. */
export type View = [number, number]

/** Đặt một khoảng dài `length` bắt đầu gần `start` nhất mà vẫn nằm trọn trong `full`. */
export function placeView(start: number, length: number, full: View): View {
  const size = Math.min(length, full[1] - full[0])
  const from = Math.min(Math.max(start, full[0]), full[1] - size)
  return [from, from + size]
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
    // Chỗ hẹp thì ghi cách 2, 3 hoặc 6 tháng một lần để nhãn không đè nhau; luôn giữ tháng gần nhất.
    const every = [1, 2, 3].find((n) => (width / days) * 30 * n >= 46) ?? 6
    const latest = new Date(end)
    for (let i = 0; ; i += every) {
      const time = Date.UTC(latest.getUTCFullYear(), latest.getUTCMonth() - i, 1)
      if (time < start) return ticks
      const date = new Date(time)
      ticks.unshift({ time, label: `T${date.getUTCMonth() + 1}/${String(date.getUTCFullYear()).slice(2)}` })
    }
  }
  const step = [1, 2, 7, 14].find((n) => (width / days) * n >= 52) ?? 28
  for (let time = today; time >= start; time -= step * DAY) {
    if (time < end) ticks.unshift({ time: time + DAY / 2, label: formatDayMonth(time) })
  }
  return ticks
}

/** Kéo nhãn ở sát mép vào trong một chút để không bị cắt chữ; vạch chia vẫn ở đúng ngày. */
export function labelPosition(x: number, width: number): number {
  return Math.min(Math.max(x, 18), width - 18)
}
