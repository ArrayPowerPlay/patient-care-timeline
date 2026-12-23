// Hình, màu và tên của 4 loại sự kiện, dùng chung cho mọi nơi trong giao diện.
import type { EventType } from '../api'
import type { UiKey } from '../i18n'

export const EVENT_STYLE: Record<EventType, { label: UiKey; color: string }> = {
  admission: { label: 'Nhập viện', color: '#CC3311' },
  discharge: { label: 'Xuất viện', color: '#6699CC' },
  physical: { label: 'Chăm sóc thể chất', color: '#AADDF5' },
  mental: { label: 'Chăm sóc tâm thần', color: '#C8C8C8' },
}

/** Đường vẽ SVG của một ký hiệu có tâm (x, y) và bán kính r. */
export function symbolPath(type: EventType, x: number, y: number, r: number): string {
  if (type === 'admission') return `M${x} ${y - r * 1.15}l${r * 1.2} ${r * 2.1}h${-r * 2.4}z`
  if (type === 'discharge') return `M${x} ${y + r * 1.15}l${-r * 1.2} ${-r * 2.1}h${r * 2.4}z`
  if (type === 'mental') return `M${x - r * 0.9} ${y - r * 0.9}h${r * 1.8}v${r * 1.8}h${-r * 1.8}z`
  return `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`
}
