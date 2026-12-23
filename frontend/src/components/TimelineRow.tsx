// Dòng thời gian của một bệnh nhân: chấm sự kiện, ngoặc nằm viện, số lần chăm sóc từng giai đoạn.
import { Fragment, memo, useMemo, useState, type PointerEvent } from 'react'
import type { EventType, Patient } from '../api'
import { useI18n } from '../i18n'
import { EVENT_STYLE, symbolPath } from '../lib/symbols'
import { DAY, dayOf, type View } from '../lib/time'
import { DRAW_ORDER, buildBrackets, buildStages, groupByDay, hasCount, nearestDay, spreadLabels, type DayGroup, type Stage } from '../lib/timeline'
import { PLOT_PADDING } from './Overview'

export const ROW_HEIGHT = 54
const COUNT_Y = 13
const MARK_Y = 26.5
const BRACKET_Y = 35
const BRACKET_TEXT_Y = 49
const RADIUS = 5.2
/** Ngày có nhiều sự kiện vẽ to hơn một chút để con số nằm trọn bên trong ký hiệu. */
const MULTI_RADIUS = 7
const BADGE_SIZE = 9.5
const CATCH_DISTANCE = 16

// Kích thước nhãn số lần chăm sóc. Bề rộng ký tự lấy theo Arial đậm.
const COUNT_SIZE = 10.5
const DIGIT = COUNT_SIZE * 0.556
const STAR = COUNT_SIZE * 0.389
const SLASH = COUNT_SIZE * 0.278
const COUNT_RADIUS = 3.6
/** Khoảng trống tối thiểu giữa hai nhãn cạnh nhau, rộng hơn hẳn khoảng cách bên trong một nhãn. */
const COUNT_GAP = 8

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

interface CountPart {
  type: 'physical' | 'mental' | null
  text: string
  /** Mép trái của con số và tâm của ký hiệu, tính từ mép trái của nhãn. */
  textX: number
  symbolX: number
}

/** Xếp sát các phần của nhãn "22* ● / 3 ■" (hoặc "0") và tính bề rộng thật của nó. */
function layoutCount(stage: Stage): { parts: CountPart[]; width: number } {
  const star = stage.truncated ? '*' : ''
  const types = (['physical', 'mental'] as const).filter((type) => stage[type] > 0)
  if (!types.length) {
    return { parts: [{ type: null, text: `0${star}`, textX: 0, symbolX: 0 }], width: DIGIT + (star ? STAR : 0) }
  }
  let cursor = 0
  const parts = types.map((type, index) => {
    if (index > 0) cursor += SLASH + 4 // dấu "/" và khoảng trống hai bên
    const digits = String(stage[type])
    const textX = cursor
    const symbolX = textX + digits.length * DIGIT + (star ? STAR : 0) + 1.5 + COUNT_RADIUS
    cursor = symbolX + COUNT_RADIUS
    return { type, text: digits + star, textX, symbolX }
  })
  return { parts, width: cursor }
}

/** Nhãn số lần chăm sóc: `5 ● / 3 ■`, hoặc `0` màu đỏ. */
function CountLabel({ parts, width, x, scale }: { parts: CountPart[]; width: number; x: number; scale: number }) {
  const name = parts.map(({ type, text }) => (type ? `${text} ${type === 'physical' ? '●' : '■'}` : text)).join(' / ')
  return (
    <g className="count" data-label={name} transform={`translate(${x} ${COUNT_Y}) scale(${scale}) translate(${-width / 2} 0)`}>
      {parts.map(({ type, text, textX, symbolX }, index) => (
        <Fragment key={type}>
          {index > 0 && <text x={textX - 2 - SLASH}>/</text>}
          <text x={textX} className={type ? undefined : 'count-zero'}>
            {text}
          </text>
          {type && <path d={symbolPath(type, symbolX, -COUNT_SIZE * 0.36, COUNT_RADIUS)} fill={EVENT_STYLE[type].color} />}
        </Fragment>
      ))}
    </g>
  )
}

/** Loại sự kiện nằm trên cùng của một ngày, cũng là ký hiệu mang con số. */
function topType(group: DayGroup): EventType {
  return DRAW_ORDER.findLast((type) => group.events.some((event) => event[1] === type))!
}

/** Chân chữ của con số để nó nằm ở phần rộng nhất của ký hiệu. */
function badgeBaseline(type: EventType): number {
  if (type === 'admission') return MARK_Y + MULTI_RADIUS * 0.95 - 1.4
  if (type === 'discharge') return MARK_Y - MULTI_RADIUS * 0.95 + 1.4 + BADGE_SIZE * 0.716
  return MARK_Y + BADGE_SIZE * 0.358
}

/** Vẽ một dòng. Chuột hay ngón tay luôn bắt vào ngày có chấm gần nhất. */
export default memo(function TimelineRow({ patient, windowStart, now, view, width, selectedEvent, onHover, onOpen }: Props) {
  const { t } = useI18n()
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
  /** Vị trí của một mốc; mốc nằm ngoài khoảng đang xem thì lấy mép khung. */
  const edge = (day: number) => (day < from ? 0 : day >= to ? width : x(day))
  const visibleDays = days.filter((group) => visible(group.day))

  const counts = stages
    .filter((stage) => stage.end >= from && stage.start < to)
    .map((stage) => {
      // Căn chính giữa hai mốc nhập/xuất viện. Riêng quãng trước lần nhập viện đầu tiên không có mốc
      // bên trái nên căn giữa các chấm của nó.
      const shown = stage.kind === 'before' ? stage.careDays.filter(visible) : []
      const [left, right] = shown.length ? [shown[0], shown.at(-1)!] : [dayOf(stage.start), dayOf(stage.end)]
      const layout = layoutCount(stage)
      // Nhãn trong viện được ưu tiên giữ đúng giữa ngoặc khi phải nhường chỗ cho nhau.
      const weight = stage.kind === 'inside' ? 6 : 1
      return { stage, layout, weight, center: (edge(left) + edge(right)) / 2, width: layout.width + COUNT_GAP }
    })
    .sort((a, b) => a.center - b.center)
  // Khi mọi nhãn cộng lại vẫn dài hơn dòng thì thu nhỏ vừa đủ, để không con số nào bị cắt mất.
  const countScale = Math.min(1, width / counts.reduce((sum, count) => sum + count.width, 1))
  const countCenters = spreadLabels(counts.map((c) => ({ ...c, width: c.width * countScale })), 0, width)

  const stays = brackets
    .filter((b) => b.endDay >= from && b.startDay < to)
    .map((bracket) => {
      const label = t(bracket.unit === 'day' ? '{n} ngày' : '{n} giờ', { n: bracket.length })
      const cutLeft = bracket.startDay < from
      const cutRight = bracket.endDay >= to
      let left = edge(bracket.startDay)
      let right = edge(bracket.endDay)
      if (right - left < 6) [left, right] = [left - 3, right + 3]
      return { bracket, label, cutLeft, cutRight, left, right, center: (left + right) / 2, width: label.length * 5.9 + 6 }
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
        .map((group) => symbolPath(type, x(group.day), MARK_Y, group.events.length > 1 ? MULTI_RADIUS : RADIUS))
        .join('')}
    />
  )

  /** Con số nằm trong ký hiệu của những ngày có nhiều sự kiện. */
  const renderBadges = (onAdmission: boolean) =>
    visibleDays
      .filter((group) => group.events.length > 1 && (topType(group) === 'admission') === onAdmission)
      .map((group) => (
        <text
          key={group.day}
          className={onAdmission ? 'badge badge-admission' : 'badge'}
          x={x(group.day)}
          y={badgeBaseline(topType(group))}
          fontSize={BADGE_SIZE}
          textAnchor="middle"
        >
          {group.events.length}
        </text>
      ))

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
      aria-label={t('Dòng thời gian của {code}', { code: patient.code })}
    >
      {stays.map(({ bracket, label, cutLeft, cutRight, left, right }, index) => (
        <g key={bracket.id} className="bracket">
          <path
            d={`M${left} ${cutLeft ? BRACKET_Y + 4 : BRACKET_Y}V${BRACKET_Y + 4}H${right}${cutRight ? '' : `V${BRACKET_Y}`}`}
          />
          <text x={stayCenters[index]} y={BRACKET_TEXT_Y} textAnchor="middle">
            {label}
          </text>
        </g>
      ))}
      {DRAW_ORDER.filter((type) => type !== 'admission').map(renderMarks)}
      {/* Số của các loại khác nằm dưới lớp nhập viện, để không bao giờ che mất ▲. */}
      {renderBadges(false)}
      {renderMarks('admission')}
      {renderBadges(true)}
      {selectedDay !== undefined && <circle className="ring ring-selected" cx={x(selectedDay)} cy={MARK_Y} r={11.5} />}
      {hoveredDay !== null && visible(hoveredDay) && <circle className="ring" cx={x(hoveredDay)} cy={MARK_Y} r={10.5} />}
      {counts.map(({ stage, layout }, index) => (
        <CountLabel key={`${stage.start}-${stage.kind}`} {...layout} x={countCenters[index]} scale={countScale} />
      ))}
    </svg>
  )
})
