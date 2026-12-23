// Ký hiệu của một loại sự kiện (▲ ▼ ● ■), dùng trong chú giải, nhãn và bảng chi tiết.
import type { EventType } from '../api'
import { useI18n } from '../i18n'
import { EVENT_STYLE, symbolPath } from '../lib/symbols'

/** Vẽ một ký hiệu đứng riêng với kích thước cho trước (px). */
export default function EventSymbol({ type, size = 14 }: { type: EventType; size?: number }) {
  const { t } = useI18n()
  return (
    <svg className="event-symbol" width={size} height={size} viewBox="-7 -7 14 14" role="img" aria-label={t(EVENT_STYLE[type].label)}>
      <path d={symbolPath(type, 0, 0, 5.4)} fill={EVENT_STYLE[type].color} />
    </svg>
  )
}
