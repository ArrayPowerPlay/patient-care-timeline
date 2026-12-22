// Trang dashboard: tải dữ liệu, giữ trạng thái bộ lọc, khung thời gian, vùng phóng to và sự kiện đang xem.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api, errorMessage, type Filters, type Meta, type Patient, type Priority, type Settings, type WindowMonths } from '../api'
import { useAuth } from '../auth'
import DayPopup from '../components/DayPopup'
import DetailPanel from '../components/DetailPanel'
import FilterBar from '../components/FilterBar'
import Header from '../components/Header'
import Overview, { type View } from '../components/Overview'
import PatientTier, { type Columns } from '../components/PatientTier'
import Segmented from '../components/Segmented'
import type { DayTarget } from '../components/TimelineRow'
import { DEFAULT_FILTERS, filterPatients, sortRows, splitTiers } from '../lib/patients'
import { DAY, dayOf, formatDate, formatDayMonth, monthsBefore, parseTime } from '../lib/time'

const POPUP_DELAY = 180

interface Data {
  meta: Meta
  patients: Patient[]
  settings: Settings
}

/** Tải mọi thứ cần cho dashboard rồi mới hiện. */
export default function DashboardPage() {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    Promise.all([api.meta(), api.patients(), api.settings()]).then(
      ([meta, patients, settings]) => setData({ meta, patients, settings }),
      (e) => setError(errorMessage(e)),
    )
  }, [])
  if (error) return <p className="page-message">{error}</p>
  if (!data) return <p className="page-message">Đang tải dữ liệu bệnh nhân…</p>
  return <Dashboard {...data} />
}

/** Bề rộng thanh cuộn của trình duyệt, để trục thời gian khớp với các dòng. */
function scrollbarWidth(): number {
  const probe = document.createElement('div')
  probe.className = 'table-body'
  probe.style.cssText = 'position:absolute;visibility:hidden;width:100px;height:50px'
  document.body.append(probe)
  const width = probe.offsetWidth - probe.clientWidth
  probe.remove()
  return width
}

/** Theo dõi bề rộng của một phần tử. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

/** Dashboard khi đã có dữ liệu. */
function Dashboard({ meta, patients, settings }: Data) {
  const { user } = useAuth()
  const [filters, setFilters] = useState<Filters>(settings.filters)
  const [priority, setPriority] = useState<Priority>(settings.priority)
  const [months, setMonths] = useState<WindowMonths>(settings.window_months)
  const [zoom, setZoom] = useState<View | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const [popup, setPopup] = useState<DayTarget | null>(null)
  const [message, setMessage] = useState('')
  const [containerRef, width] = useWidth()
  const [scrollbar] = useState(scrollbarWidth)
  const closeTimer = useRef(0)

  const now = parseTime(meta.data_now)
  const today = dayOf(now)
  const windowStart = monthsBefore(today, months)
  const full = useMemo<View>(() => [windowStart, today + DAY], [windowStart, today])
  const view = zoom ?? full

  // Thứ tự và số lần nhập viện chỉ phụ thuộc khung 5/12 tháng, không phụ thuộc vùng phóng to.
  const [top, bottom] = useMemo(
    () => splitTiers(sortRows(filterPatients(patients, filters, windowStart, today), priority), filters.admitted_within),
    [patients, filters, windowStart, today, priority],
  )
  const allRows = useMemo(() => [...top, ...bottom], [top, bottom])

  // Lấy sự kiện trước/sau từ danh sách đã tải, nên bấm nhanh liên tục cũng không bị sót bước nào.
  const history = patients.find((p) => p.events.some(([id]) => id === selected))?.events ?? []
  const position = history.findIndex(([id]) => id === selected)

  const compact = width < 1150
  // Rất hẹp khi mở bảng chi tiết trên máy tính bảng: ẩn cột dịch vụ và thu các cột để chừa chỗ cho dòng thời gian.
  const narrow = width < 760
  const callout = narrow ? 56 : compact ? 76 : 108
  const columns: Columns = compact
    ? { admissions: narrow ? 78 : 108, los: 38, name: 84, service: narrow ? 0 : 152 }
    : { admissions: 112, los: 46, name: 100, service: 176 }
  const tableLeft = callout + 10
  const labelsWidth = tableLeft + columns.admissions + columns.los + columns.name + columns.service
  const plotWidth = Math.max(260, width - labelsWidth - scrollbar)

  /** Lưu một phần cài đặt vào tài khoản và báo kết quả. */
  const save = (patch: Partial<Settings>, success: string) =>
    api.saveSettings(patch).then(
      () => setMessage(success),
      (e) => setMessage(`Chưa lưu được: ${errorMessage(e)}`),
    )

  const cancelClose = useCallback(() => window.clearTimeout(closeTimer.current), [])
  /** Rời chấm thì đợi một chút mới đóng khung nhỏ, để người dùng kịp đưa chuột vào khung. */
  const handleHover = useCallback((target: DayTarget | null) => {
    window.clearTimeout(closeTimer.current)
    if (target) setPopup(target)
    else closeTimer.current = window.setTimeout(() => setPopup((p) => (p?.pinned ? p : null)), POPUP_DELAY)
  }, [])
  /** Mở bảng chi tiết của một sự kiện. */
  const open = useCallback((id: number) => {
    window.clearTimeout(closeTimer.current)
    setPopup(null)
    setSelected(id)
  }, [])
  const closePanel = useCallback(() => setSelected(null), [])

  useEffect(() => {
    if (!popup) return
    /** Bấm hoặc cuộn ra ngoài khung nhỏ thì đóng. */
    const dismiss = (event: Event) => {
      if (!(event.target instanceof Element && event.target.closest('.popup'))) setPopup(null)
    }
    window.addEventListener('pointerdown', dismiss)
    window.addEventListener('scroll', dismiss, true)
    return () => {
      window.removeEventListener('pointerdown', dismiss)
      window.removeEventListener('scroll', dismiss, true)
    }
  }, [popup])

  const tier = {
    priority,
    windowMonths: months,
    windowStart,
    now,
    today,
    view,
    columns,
    plotWidth,
    selectedEvent: selected,
    onHover: handleHover,
    onOpen: open,
  }
  const days = filters.admitted_within
  const known = `Bệnh nhân ICT đang theo dõi (được chăm sóc trong ${filters.ict_days} ngày qua)`

  return (
    <div className="dashboard" style={{ '--callout': `${callout}px` } as React.CSSProperties}>
      <div className="main">
        <Header title="Công cụ lập kế hoạch chăm sóc hằng ngày - Bệnh nhân ICT đang theo dõi" />
        <FilterBar
          meta={meta}
          filters={filters}
          message={message}
          onChange={(next) => {
            setFilters(next)
            setMessage('')
          }}
          onSave={() => save({ filters }, `Đã lưu bộ lọc cho tài khoản ${user.display_name}`)}
          onReset={() => {
            setFilters(DEFAULT_FILTERS)
            setMessage('Đã đưa bộ lọc về ban đầu')
          }}
        />
        <div ref={containerRef} className="content">
          {width > 0 && (
            <>
              <section className="time-controls" aria-label="Khung thời gian">
                <div className="controls" style={{ width: labelsWidth }}>
                  <div>
                    <span>Khung thời gian</span>
                    <Segmented
                      label="Khung thời gian"
                      options={[
                        { value: 5, label: '5 tháng' },
                        { value: 12, label: '12 tháng' },
                      ]}
                      value={months}
                      onChange={(value: WindowMonths) => {
                        setMonths(value)
                        setZoom(null)
                        void save({ window_months: value }, '')
                      }}
                    />
                  </div>
                  <div>
                    <span>Ưu tiên theo</span>
                    <Segmented
                      label="Ưu tiên theo"
                      options={[
                        { value: 'admissions', label: 'Số lần nhập viện' },
                        { value: 'los', label: 'LOS' },
                      ]}
                      value={priority}
                      onChange={(value: Priority) => {
                        setPriority(value)
                        void save({ priority: value }, '')
                      }}
                    />
                  </div>
                </div>
                <div>
                  <p className="view-label">
                    {zoom ? (
                      <>
                        Đang phóng to: {formatDayMonth(view[0])} – {formatDate(view[1] - DAY)}{' '}
                        <button type="button" className="link" onClick={() => setZoom(null)}>
                          Xem lại cả {months} tháng
                        </button>
                      </>
                    ) : (
                      <>
                        Tổng quan {months} tháng <em>⟷ kéo khung đỏ để phóng to</em>
                      </>
                    )}
                  </p>
                  <Overview
                    rows={allRows}
                    full={full}
                    view={view}
                    today={today}
                    width={plotWidth}
                    onChange={(next) => setZoom(next[0] <= full[0] && next[1] >= full[1] ? null : next)}
                  />
                </div>
              </section>
              <PatientTier {...tier} className="tier-top" rows={top} title={`${known}; nhập viện trong ${days} ngày qua`} />
              <PatientTier {...tier} className="tier-bottom" rows={bottom} title={`${known} hiện đang nằm viện (nhập viện cách đây hơn ${days} ngày)`} />
            </>
          )}
        </div>
        <footer>
          <span>* Chỉ tính những lần nằm trong khung {months} tháng đang chọn (từ {formatDate(windowStart)}).</span>
          <span>
            <b className="frequent">0</b>: về nhà nhưng không có lần chăm sóc nào.
          </span>
          <span>Dữ liệu giả lập, tính đến {formatDate(today)}.</span>
        </footer>
      </div>
      {selected !== null && (
        <DetailPanel
          eventId={selected}
          previousId={history[position - 1]?.[0] ?? null}
          nextId={history[position + 1]?.[0] ?? null}
          onSelect={setSelected}
          onClose={closePanel}
        />
      )}
      {popup && <DayPopup target={popup} onOpen={open} onEnter={cancelClose} onLeave={() => handleHover(null)} />}
    </div>
  )
}
