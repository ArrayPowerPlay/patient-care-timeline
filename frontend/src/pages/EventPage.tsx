// Trang riêng của một sự kiện, có URL riêng và in được.
import { Link, useParams } from 'react-router-dom'
import EventContent from '../components/EventContent'
import LanguageSwitch from '../components/LanguageSwitch'
import { useI18n } from '../i18n'
import { useEvent } from '../lib/useEvent'

/** Hiện một sự kiện trên trang riêng. */
export default function EventPage() {
  const { t, tData } = useI18n()
  const { event, error } = useEvent(Number(useParams().id))
  return (
    <main className="event-page">
      <nav className="no-print">
        <Link to="/">← {t('Về dashboard')}</Link>
        {event?.previous_id && <Link to={`/su-kien/${event.previous_id}`}>{t('Sự kiện trước')}</Link>}
        {event?.next_id && <Link to={`/su-kien/${event.next_id}`}>{t('Sự kiện sau')}</Link>}
        <LanguageSwitch />
        <button type="button" onClick={() => window.print()}>
          {t('In trang này')}
        </button>
      </nav>
      {error && <p className="error">{tData(error)}</p>}
      {!event && !error && <p>{t('Đang tải…')}</p>}
      {event && (
        <>
          <h1>{event.patient.code}</h1>
          <EventContent event={event} />
        </>
      )}
    </main>
  )
}
