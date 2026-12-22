// Dòng thời gian của một bệnh nhân: chấm sự kiện, ngoặc nằm viện, số lần chăm sóc từng giai đoạn.
import { memo, useMemo, useState, type PointerEvent } from 'react'
import type { EventType, Patient } from '../api'
import { EVENT_STYLE, symbolPath } from '../lib/symbols'
import { DAY, dayOf } from '../lib/time'
import { DRAW_ORDER, buildBrackets, buildStages, groupByDay, hasCount, nearestDay, spreadLabels, type DayGroup, type Stage } from '../lib/timeline'
import { PLOT_PADDING, type View } from './Overview'

export const ROW_HEIGHT = 46
const COUNT_Y = 10
const MARK_Y = 22
const BRACKET_Y = 30
const BRACKET_TEXT_Y = 43.5
const RADIUS = 5
/** Hạ ký hiệu trong nhãn xuống một chút cho ngang tâm chữ số. */
const SYMBOL_DROP = 2
const CATCH_DISTANCE = 16

export interface DayTarget {
  code: string
  group: DayGroup
  /** Vị trí chấm trên màn hình, để đặt khung nhỏ. */
  x: number
  y: number
  pinned: boolean
}

interface Props {
  patient: Patient
  windowStart: number
  now: number
  view: View
  width: number
  selectedEvent: number | null
  onHover: (target: DayTarget | null) => void
  onOpen: (eventId: number) => void
}

/** Ước lượng bề rộng nhãn "22* ● / 3 ■" để xếp không đè nhau. */
function countWidth(stage: Stage): number {
  const text = [stage.physical, stage.mental].filter(Boolean).join('') || '0'
  const kinds = Number(stage.physical > 0) + Number(stage.mental > 0)
  return text.length * 6.2 + kinds * 13 + (kinds === 2 ? 8 : 0) + (stage.truncated ? 5 : 0) + 7
}

/** Nội dung nhãn số lần chăm sóc: `5 ● / 3 ■`, hoặc `0` màu đỏ. */
function CountLabel({ stage, x, scale }: { stage: Stage; x: number; scale: number }) {
  const star = stage.truncated ? '*' : ''
  const parts = (['physical', 'mental'] as const).filter((type) => stage[type] > 0)
  return (
    <text className={parts.length ? 'count' : 'count count-zero'} transform={`translate(${x} ${COUNT_Y}) scale(${scale})`} textAnchor="middle">
      {parts.length === 0 && `0${star}`}
      {parts.map((type, index) => (
        <tspan key={type} dy={index > 0 ? -SYMBOL_DROP : 0}>
          {index > 0 && ' / '}
          {stage[type]}
          {star}{' '}
          <tspan className={`count-${type}`} dy={SYMBOL_DROP} fill={EVENT_STYLE[type].color}>
            {type === 'physical' ? '●' : '■'}
          </tspan>
        </tspan>
      ))}
    </text>
  )
}

/** Vẽ một dòng. Chuột hay ngón tay luôn bắt vào ngày có chấm gần nhất. */
export default memo(function TimelineRow({ patient, windowStart, now, view, width, selectedEvent, onHover, onOpen }: Props) {
  const [hoveredDay, setHoveredDay] = useState<number | null>(null)
  const days = useMemo(() => groupByDay(patient.events, windowStart), [patient, windowStart])
  const stages = useMemo(() => buildStages(patient, windowStart, now).filter(hasCount), [patient, windowStart, now])
  const brackets = useMemo(() => buildBrackets(patient, windowStart), [patient, windowStart])

  const [from, to] = view
  const scale = (width - 2 * PLOT_PADDING) / (to - from)
  /** Toạ độ ngang của giữa một ngày. */
  const x = (day: number) => PLOT_PADDING + (day + DAY / 2 - from) * scale
  /** Ngày có nằm trong khoảng đang xem không. */
  const visible = (day: number) => day >= from && day < to
  const visibleDays = days.filter((group) => visible(group.day))

  const counts = stages
    .filter((stage) => stage.end >= from && stage.start < to)
    .map((stage) => {
      const shown = stage.careDays.filter(visible)
      const center = shown.length
        ? (x(shown[0]) + x(shown.at(-1)!)) / 2
        : (x(Math.max(from, dayOf(stage.start))) + x(Math.min(to - DAY, dayOf(stage.end)))) / 2
      return { stage, center, width: countWidth(stage) }
    })
    .sort((a, b) => a.center - b.center)
  // Khi mọi nhãn cộng lại vẫn dài hơn dòng thì thu nhỏ vừa đủ, để không con số nào bị cắt mất.
  const countScale = Math.min(1, width / counts.reduce((sum, count) => sum + count.width, 1))
  const countCenters = spreadLabels(counts.map((c) => ({ ...c, width: c.width * countScale })), 0, width)

  const stays = brackets
    .filter((b) => b.endDay >= from && b.startDay < to)
    .map((bracket) => {
      const cutLeft = bracket.startDay < from
      const cutRight = bracket.endDay >= to
      let left = cutLeft ? 0 : x(bracket.startDay)
      let right = cutRight ? width : x(bracket.endDay)
      if (right - left < 6) [left, right] = [left - 3, right + 3]
      return { bracket, cutLeft, cutRight, left, right, center: (left + right) / 2, width: bracket.label.length * 5.4 + 6 }
    })
  const stayCenters = spreadLabels(stays, 0, width)

  /** Ngày gần con trỏ nhất, kèm vị trí trên màn hình. */
  const locate = (event: PointerEvent<SVGSVGElement>, pinned: boolean): DayTarget | null => {
    const box = event.currentTarget.getBoundingClientRect()
    const group = nearestDay(visibleDays, x, event.clientX - box.left, CATCH_DISTANCE)
    return group && { code: patient.code, group, x: box.left + x(group.day), y: box.top + MARK_Y, pinned }
  }

  /** Rê chuột: khoanh ngày gần nhất, và hiện khung nhỏ nếu ngày đó có nhiều sự kiện. */
  const handleMove = (event: PointerEvent<SVGSVGElement>) => {
    if (event.pointerType === 'touch') return
    const target = locate(event, false)
    if ((target?.group.day ?? null) === hoveredDay) return
    setHoveredDay(target?.group.day ?? null)
    onHover(target && target.group.events.length > 1 ? target : null)
  }

  /** Bấm hoặc chạm: một sự kiện thì mở ngay, nhiều sự kiện thì giữ khung nhỏ để chọn. */
  const handleClick = (event: PointerEvent<SVGSVGElement>) => {
    const target = locate(event, true)
    if (!target) return onHover(null)
    if (target.group.events.length === 1) {
      onHover(null)
      onOpen(target.group.events[0][0])
    } else onHover(target)
  }

  /** Vẽ mọi chấm của một loại bằng một đường SVG duy nhất cho nhẹ. */
  const renderMarks = (type: EventType) => (
    <path
      key={type}
      className={`mark mark-${type}`}
      fill={EVENT_STYLE[type].color}
      d={visibleDays
        .filter((group) => group.events.some((event) => event[1] === type))
        .map((group) => symbolPath(type, x(group.day), MARK_Y, RADIUS))
        .join('')}
    />
  )

  const selectedDay = visibleDays.find((g) => g.events.some(([id]) => id === selectedEvent))?.day
  return (
    <svg
      className="timeline"
      data-patient={patient.code}
      width={width}
      height={ROW_HEIGHT}
      style={{ cursor: hoveredDay === null ? 'default' : 'pointer' }}
      onPointerMove={handleMove}
      onPointerLeave={() => {
        setHoveredDay(null)
        onHover(null)
      }}
      onClick={(event) => handleClick(event as unknown as PointerEvent<SVGSVGElement>)}
      role="img"
      aria-label={`Dòng thời gian của ${patient.code}`}
    >
      {stays.map(({ bracket, cutLeft, cutRight, left, right }, index) => (
        <g key={bracket.id} className="bracket">
          <path
            d={`M${left} ${cutLeft ? BRACKET_Y + 4 : BRACKET_Y}V${BRACKET_Y + 4}H${right}${cutRight ? '' : `V${BRACKET_Y}`}`}
          />
          <text x={stayCenters[index]} y={BRACKET_TEXT_Y} textAnchor="middle">
            {bracket.label}
          </text>
        </g>
      ))}
      {DRAW_ORDER.filter((type) => type !== 'admission').map(renderMarks)}
      {/* Số ở góc nằm dưới lớp nhập viện, để số của ngày bên cạnh không bao giờ che mất ▲. */}
      {visibleDays
        .filter((group) => group.events.length > 1)
        .map((group) => (
          <text key={group.day} className="badge" x={x(group.day) + 5.5} y={MARK_Y - 2.5}>
            {group.events.length}
          </text>
        ))}
      {renderMarks('admission')}
      {selectedDay !== undefined && <circle className="ring ring-selected" cx={x(selectedDay)} cy={MARK_Y} r={9.5} />}
      {hoveredDay !== null && visible(hoveredDay) && <circle className="ring" cx={x(hoveredDay)} cy={MARK_Y} r={8.5} />}
      {counts.map(({ stage }, index) => (
        <CountLabel key={`${stage.start}-${stage.kind}`} stage={stage} x={countCenters[index]} scale={countScale} />
      ))}
    </svg>
  )
})
