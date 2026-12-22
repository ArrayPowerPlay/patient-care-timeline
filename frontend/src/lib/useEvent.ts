// Hook tải chi tiết một sự kiện.
import { useEffect, useState } from 'react'
import { api, errorMessage, type EventDetail } from '../api'

/** Tải sự kiện theo id; bỏ qua kết quả cũ nếu người dùng đã chuyển sang sự kiện khác. */
export function useEvent(id: number): { event: EventDetail | null; error: string } {
  const [state, setState] = useState<{ event: EventDetail | null; error: string }>({ event: null, error: '' })
  useEffect(() => {
    let active = true
    api.event(id).then(
      (event) => active && setState({ event, error: '' }),
      (error) => active && setState({ event: null, error: errorMessage(error) }),
    )
    return () => {
      active = false
    }
  }, [id])
  return state
}
