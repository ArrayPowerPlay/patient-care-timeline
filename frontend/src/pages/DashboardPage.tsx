// Trang dashboard: tải dữ liệu, giữ trạng thái bộ lọc, khung thời gian, vùng phóng to và sự kiện đang xem.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api, errorMessage, type Filters, type Meta, type Patient, type Priority, type Settings, type WindowMonths } from '../api'
import { useAuth } from '../auth'
import DayPopup from '../components/DayPopup'
import DetailPanel from '../components/DetailPanel'
import FilterBar from '../components/FilterBar'
import Header from '../components/Header'
import Overview, { CLICK_DAYS } from '../components/Overview'
import PatientTier, { type Columns } from '../components/PatientTier'
import Segmented from '../components/Segmented'
import type { DayTarget } from '../components/TimelineRow'
import { DEFAULT_FILTERS, filterPatients, sortRows, splitTiers } from '../lib/patients'
import { DAY, dayOf, formatDate, formatDayMonth, monthsBefore, parseTime, placeView, type View } from '../lib/time'

const POPUP_DELAY = 180
const MAX_ADMISSIONS = 99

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
    ? { admissions: narrow ? 82 : 122, los: 44, name: 92, service: narrow ? 0 : 166 }
    : { admissions: 124, los: 50, name: 104, service: 180 }
  const tableLeft = callout + 10
  const labelsWidth = tableLeft + columns.admissions + columns.los + columns.name + columns.service
  const plotWidth = Math.max(260, width - labelsWidth - scrollbar)

  /** Lưu một phần cài đặt vào tài khoản và báo kết quả. */
  const save = (patch: Partial<Settings>, success: string) =>
    api.saveSettings(patch).then(
      () => setMessage(success),
      (e) => setMessage(`Chưa lưu được: ${errorMessage(e)}`),
    )

  /** Đổi bộ lọc và xoá thông báo cũ. */
  const changeFilters = (next: Filters) => {
    setFilters(next)
    setMessage('')
  }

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

  /** Dời khung phóng to sang đoạn liền trước (-1) hoặc liền sau (1). */
  const shift = (direction: -1 | 1) => setZoom(placeView(view[0] + direction * (view[1] - view[0]), view[1] - view[0], full))
  // Chỗ hẹp thì rút gọn chữ ở dòng hướng dẫn phóng to.
  const shortLabel = plotWidth < 620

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
          onChange={changeFilters}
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
                  <label>
                    <span>Số lần nhập viện từ</span>
                    <input
                      type="number"
                      min={1}
                      max={MAX_ADMISSIONS}
                      placeholder="Tất cả"
                      title="Chỉ hiện bệnh nhân nhập viện từ bấy nhiêu lần trở lên trong khung thời gian đang chọn. Bỏ trống để hiện tất cả."
                      value={filters.min_admissions ?? ''}
                      onChange={(e) => {
                        const count = Math.min(Math.trunc(Number(e.target.value)), MAX_ADMISSIONS)
                        changeFilters({ ...filters, min_admissions: count >= 1 ? count : null })
                      }}
                    />
                  </label>
                </div>
                <div>
                  <div className="view-label">
                    {zoom ? (
                      <>
                        <button type="button" aria-label="Xem đoạn cũ hơn" disabled={view[0] <= full[0]} onClick={() => shift(-1)}>
                          ◀{!shortLabel && ' Cũ hơn'}
                        </button>
                        <strong>
                          {formatDayMonth(view[0])} – {formatDate(view[1] - DAY)}
                        </strong>
                        <button type="button" aria-label="Xem đoạn mới hơn" disabled={view[1] >= full[1]} onClick={() => shift(1)}>
                          {!shortLabel && 'Mới hơn '}▶
                        </button>
                        <button type="button" onClick={() => setZoom(null)}>
                          Xem lại cả {months} tháng
                        </button>
                      </>
                    ) : (
                      <>
                        <strong>Tổng quan {months} tháng</strong>
                        <em>
                          ⟷ Kéo ngang trên dải để phóng to{!shortLabel && ` đoạn bất kỳ, hoặc bấm một chỗ để xem ${CLICK_DAYS} ngày quanh đó`}
                        </em>
                      </>
                    )}
                  </div>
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
