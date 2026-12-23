// Bảng chi tiết trượt ra từ bên phải.
import { useEffect, useRef } from 'react'
import { useEvent } from '../lib/useEvent'
import EventContent from './EventContent'

interface Props {
  eventId: number
  /** Sự kiện ngay trước và ngay sau của cùng bệnh nhân; null khi đã ở đầu hoặc cuối lịch sử. */
  previousId: number | null
  nextId: number | null
  onSelect: (id: number) => void
  onClose: () => void
}

/** Hiện sự kiện đang chọn; đóng bằng Esc, chuyển sự kiện trước/sau của cùng bệnh nhân. */
export default function DetailPanel({ eventId, previousId, nextId, onSelect, onClose }: Props) {
  const { event, error } = useEvent(eventId)
  const bodyRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    /** Đóng bảng khi bấm Esc. */
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    bodyRef.current?.scrollTo(0, 0)
  }, [eventId])

  return (
    <aside className="panel" aria-label="Chi tiết sự kiện">
      <div className="panel-bar">
        <strong>{event?.patient.code}</strong>
        <a className="button" href={`/su-kien/${eventId}`} target="_blank" rel="noreferrer">
          Mở trang riêng
        </a>
        <button type="button" className="close" title="Đóng (Esc)" onClick={onClose}>
          ✕ Đóng
        </button>
      </div>
      <div className="panel-body" ref={bodyRef}>
        {error && <p className="error">{error}</p>}
        {!event && !error && <p>Đang tải…</p>}
        {event && <EventContent event={event} />}
      </div>
      <div className="panel-nav">
        <button type="button" disabled={previousId === null} onClick={() => onSelect(previousId!)}>
          ← Sự kiện trước
        </button>
        <button type="button" disabled={nextId === null} onClick={() => onSelect(nextId!)}>
          Sự kiện sau →
        </button>
      </div>
    </aside>
  )
}
