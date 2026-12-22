// Trang riêng của một sự kiện, có URL riêng và in được.
import { Link, useParams } from 'react-router-dom'
import EventContent from '../components/EventContent'
import { useEvent } from '../lib/useEvent'

/** Hiện một sự kiện trên trang riêng. */
export default function EventPage() {
  const { event, error } = useEvent(Number(useParams().id))
  return (
    <main className="event-page">
      <nav className="no-print">
        <Link to="/">← Về dashboard</Link>
        {event?.previous_id && <Link to={`/su-kien/${event.previous_id}`}>Sự kiện trước</Link>}
        {event?.next_id && <Link to={`/su-kien/${event.next_id}`}>Sự kiện sau</Link>}
        <button type="button" onClick={() => window.print()}>
          In trang này
        </button>
      </nav>
      {error && <p className="error">{error}</p>}
      {!event && !error && <p>Đang tải…</p>}
      {event && (
        <>
          <h1>{event.patient.code}</h1>
          <EventContent event={event} />
        </>
      )}
    </main>
  )
}
