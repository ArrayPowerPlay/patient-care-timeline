// Một tầng của dashboard: thanh tiêu đề xanh, ô số lớn, bảng bệnh nhân và dòng thời gian (bố cục như sách).
import { useEffect, useRef, useState } from 'react'
import type { EventType, Priority, WindowMonths } from '../api'
import { useI18n } from '../i18n'
import { FREQUENT_ADMISSIONS, groupRows, type Row } from '../lib/patients'
import { EVENT_STYLE } from '../lib/symbols'
import { axisTicks, labelPosition, type View } from '../lib/time'
import EventSymbol from './EventSymbol'
import { PLOT_PADDING } from './Overview'
import TimelineRow, { ROW_HEIGHT, type DayTarget } from './TimelineRow'

const EXTRA_ROWS = 4
const LEGEND: EventType[] = ['admission', 'discharge', 'physical', 'mental']

export interface Columns {
  admissions: number
  los: number
  name: number
  /** 0 nghĩa là ẩn cột. */
  service: number
}

interface Props {
  title: string
  /** Điều kiện chung của cả hai tầng, ghi nhạt cạnh tiêu đề. */
  subtitle: string
  rows: Row[]
  priority: Priority
  windowMonths: WindowMonths
  windowStart: number
  now: number
  today: number
  view: View
  columns: Columns
  plotWidth: number
  selectedEvent: number | null
  onHover: (target: DayTarget | null) => void
  onOpen: (eventId: number) => void
  className: string
}

/** Vẽ một tầng. Chỉ dựng các dòng đang nằm trong vùng cuộn để vẫn mượt khi có 500 bệnh nhân. */
export default function PatientTier(props: Props) {
  const { title, rows, priority, windowMonths, view, today, columns, plotWidth, className } = props
  const { t, tData, lang } = useI18n()
  const bodyRef = useRef<HTMLDivElement>(null)
  const [scroll, setScroll] = useState({ top: 0, height: 800 })

  useEffect(() => {
    const body = bodyRef.current!
    const observer = new ResizeObserver(() => setScroll({ top: body.scrollTop, height: body.clientHeight }))
    observer.observe(body)
    return () => observer.disconnect()
  }, [])

  const selectedIndex =
    props.selectedEvent === null ? -1 : rows.findIndex(({ patient }) => patient.events.some(([id]) => id === props.selectedEvent))

  useEffect(() => {
    // Mở bảng chi tiết làm trang hẹp lại và đẩy các dòng xuống, nên cuộn để dòng đang xem luôn hiện đủ.
    const body = bodyRef.current!
    if (selectedIndex < 0) return
    const top = selectedIndex * ROW_HEIGHT
    body.scrollTop = Math.max(top + ROW_HEIGHT - body.clientHeight, Math.min(body.scrollTop, top))
    const bottomEdge = body.getBoundingClientRect().top + top + ROW_HEIGHT - body.scrollTop
    if (bottomEdge > window.innerHeight) window.scrollBy(0, bottomEdge - window.innerHeight)
  }, [selectedIndex, scroll.height, plotWidth])

  const first = Math.max(0, Math.floor(scroll.top / ROW_HEIGHT) - EXTRA_ROWS)
  const last = Math.min(rows.length, Math.ceil((scroll.top + scroll.height) / ROW_HEIGHT) + EXTRA_ROWS)
  const groups = groupRows(rows, priority)
  const left = { admissions: 0, los: columns.admissions, name: columns.admissions + columns.los }
  const plotLeft = left.name + columns.name + columns.service
  const scale = (plotWidth - 2 * PLOT_PADDING) / (view[1] - view[0])
  const grouped = priority === 'admissions' ? { left: left.admissions, width: columns.admissions } : { left: left.los, width: columns.los }

  return (
    <section className={`tier ${className}`} aria-label={title}>
      <h2 className="tier-title">
        {title} <span>{props.subtitle}</span>
      </h2>
      <div className="tier-content">
        <div className="callout">
          <strong data-testid="callout">{rows.length}</strong>
          {t('bệnh nhân')}
        </div>
        <div className="table">
          <div className="table-head">
            <span style={{ width: columns.admissions }}>{t('Số lần nhập viện')} <span className="nowrap">({t('{n} tháng', { n: windowMonths })})</span></span>
            <span style={{ width: columns.los }}>
              <abbr title={t('Số ngày đã nằm viện trong đợt này')}>LOS</abbr>
            </span>
            <span style={{ width: columns.name }}>{t('Bệnh nhân')}</span>
            {columns.service > 0 && <span style={{ width: columns.service }}>{t('Dịch vụ hiện tại')}</span>}
            <span className="legend">
              {LEGEND.map((type) => (
                <span key={type}>
                  <EventSymbol type={type} /> {t(EVENT_STYLE[type].label)}
                </span>
              ))}
            </span>
          </div>
          <div
            className="table-body"
            ref={bodyRef}
            style={{ '--rows': rows.length } as React.CSSProperties}
            onScroll={(e) => {
              props.onHover(null)
              setScroll({ top: e.currentTarget.scrollTop, height: e.currentTarget.clientHeight })
            }}
          >
            {rows.length === 0 && <p className="empty">{t('Không có bệnh nhân nào khớp với bộ lọc.')}</p>}
            <div className="canvas" style={{ height: rows.length * ROW_HEIGHT }}>
              <div className="plot-frame" style={{ left: plotLeft, width: plotWidth }} />
              {groups
                .filter((group) => group.start < last && group.start + group.size > first)
                .map((group) => (
                  <div
                    key={group.start}
                    className="group"
                    style={{ top: group.start * ROW_HEIGHT, height: group.size * ROW_HEIGHT, ...grouped }}
                  >
                    <span className={priority === 'admissions' && group.value >= FREQUENT_ADMISSIONS ? 'frequent' : ''}>
                      {group.value}
                    </span>
                  </div>
                ))}
              {rows.slice(first, last).map(({ patient, admissions }, index) => (
                <div key={patient.id} className="row" data-testid="row" style={{ top: (first + index) * ROW_HEIGHT, height: ROW_HEIGHT }}>
                  <span className={priority === 'los' ? 'cell line' : 'cell'} style={{ width: columns.admissions }} data-admissions={admissions}>
                    {priority === 'los' && (
                      <span className={admissions >= FREQUENT_ADMISSIONS ? 'frequent' : ''}>{admissions}</span>
                    )}
                  </span>
                  <span className={priority === 'admissions' ? 'cell line' : 'cell'} style={{ width: columns.los }} data-los={patient.los}>
                    {priority === 'admissions' && patient.los}
                  </span>
                  <span className="cell line" style={{ width: columns.name }}>
                    <button
                      type="button"
                      className="patient"
                      title={t('Mở sự kiện mới nhất')}
                      onClick={() => props.onOpen(patient.events.at(-1)![0])}
                    >
                      {patient.code}
                    </button>
                  </span>
                  {columns.service > 0 && (
                    <span className="cell line" style={{ width: columns.service }}>
                      {tData(patient.service)}
                    </span>
                  )}
                  <span className="line">
                    <TimelineRow
                      patient={patient}
                      windowStart={props.windowStart}
                      now={props.now}
                      view={view}
                      width={plotWidth}
                      selectedEvent={
                        props.selectedEvent !== null && patient.events.some(([id]) => id === props.selectedEvent)
                          ? props.selectedEvent
                          : null
                      }
                      onHover={props.onHover}
                      onOpen={props.onOpen}
                    />
                  </span>
                </div>
              ))}
            </div>
          </div>
          <svg className="axis" width={plotWidth} height={24} style={{ marginLeft: plotLeft }} aria-hidden="true">
            {axisTicks(view[0], view[1], today, plotWidth, lang).map((tick) => {
              const x = PLOT_PADDING + (tick.time - view[0]) * scale
              return (
                <g key={tick.time}>
                  <line x1={x} x2={x} y1={0} y2={5} />
                  <text x={labelPosition(x, plotWidth)} y={18} textAnchor="middle">
                    {tick.label}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>
      </div>
    </section>
  )
}
