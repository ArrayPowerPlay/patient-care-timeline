// Khung nhỏ hiện khi rê vào ngày có nhiều sự kiện: mỗi dòng là ký hiệu và giờ, bấm để mở.
import { EVENT_STYLE } from '../lib/symbols'
import { formatClock, parseTime } from '../lib/time'
import EventSymbol from './EventSymbol'
import type { DayTarget } from './TimelineRow'

interface Props {
  target: DayTarget
  onOpen: (eventId: number) => void
  onEnter: () => void
  onLeave: () => void
}

/** Danh sách giờ tăng dần từ trên xuống, đặt dưới chấm (hoặc phía trên nếu gần mép dưới màn hình). */
export default function DayPopup({ target, onOpen, onEnter, onLeave }: Props) {
  const height = target.group.events.length * 32 + 10
  const above = target.y + height + 14 > window.innerHeight
  return (
    <div
      className="popup"
      role="menu"
      aria-label={`Sự kiện trong ngày của ${target.code}`}
      style={{ left: Math.min(target.x, window.innerWidth - 60), top: above ? target.y - height - 11 : target.y + 11 }}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
    >
      {target.group.events.map(([id, type, time]) => (
        <button key={id} type="button" role="menuitem" aria-label={`${EVENT_STYLE[type].label} ${time.slice(11)}`} onClick={() => onOpen(id)}>
          <EventSymbol type={type} /> {formatClock(parseTime(time))}
        </button>
      ))}
    </div>
  )
}
