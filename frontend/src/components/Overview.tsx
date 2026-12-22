// Dải tổng quan: mọi bệnh nhân đang hiện, thu nhỏ, với khung đỏ kéo được để phóng to (slide 18).
import { brushX, type BrushBehavior, type D3BrushEvent } from 'd3-brush'
import { scaleLinear } from 'd3-scale'
import { select } from 'd3-selection'
import { memo, useEffect, useMemo, useRef } from 'react'
import type { EventType } from '../api'
import type { Row } from '../lib/patients'
import { EVENT_STYLE } from '../lib/symbols'
import { DAY, axisTicks, dayOf, labelPosition, parseTime } from '../lib/time'
import { DRAW_ORDER } from '../lib/timeline'

const HEIGHT = 46
const AXIS = 18
const MIN_DAYS = 7
export const PLOT_PADDING = 10

export type View = [number, number]

interface Props {
  rows: Row[]
  full: View
  view: View
  today: number
  width: number
  onChange: (view: View) => void
}

/** Nền của dải: mỗi bệnh nhân một hàng mỏng, mỗi sự kiện một chấm nhỏ. */
const Dots = memo(function Dots({ rows, full, width }: { rows: Row[]; full: View; width: number }) {
  const paths = useMemo(() => {
    const x = scaleLinear(full, [PLOT_PADDING, width - PLOT_PADDING])
    const step = Math.min(7, (HEIGHT - 6) / Math.max(rows.length, 1))
    const result: Record<EventType, string[]> = { physical: [], mental: [], discharge: [], admission: [] }
    rows.forEach(({ patient }, index) => {
      const y = 3 + (index + 0.5) * step
      for (const [, type, text] of patient.events) {
        const day = dayOf(parseTime(text))
        if (day >= full[0]) result[type].push(`M${(x(day + DAY / 2) - 1).toFixed(1)} ${y.toFixed(1)}h2`)
      }
    })
    return result
  }, [rows, full, width])
  return DRAW_ORDER.map((type) => (
    <path key={type} d={paths[type].join('')} stroke={EVENT_STYLE[type].color} strokeWidth={type === 'admission' ? 2 : 1.4} />
  ))
})

/** Dải tổng quan cùng khung kéo của D3. */
export default function Overview({ rows, full, view, today, width, onChange }: Props) {
  const ref = useRef<SVGGElement>(null)
  const brushRef = useRef<BrushBehavior<unknown>>(null)
  const latest = useRef(onChange)
  const x = useMemo(() => scaleLinear(full, [PLOT_PADDING, width - PLOT_PADDING]), [full, width])

  useEffect(() => {
    latest.current = onChange
  }, [onChange])

  useEffect(() => {
    /** Đổi vùng kéo (px) thành khoảng ngày trọn vẹn, tối thiểu 7 ngày. */
    const toView = ([a, b]: [number, number]): View => {
      let start = dayOf(x.invert(a) + DAY / 2)
      let end = dayOf(x.invert(b) + DAY / 2)
      if (end - start < MIN_DAYS * DAY) {
        end = Math.min(full[1], start + MIN_DAYS * DAY)
        start = end - MIN_DAYS * DAY
      }
      return [Math.max(full[0], start), Math.min(full[1], end)]
    }
    const brush = brushX<unknown>()
      .extent([
        [PLOT_PADDING, 0],
        [width - PLOT_PADDING, HEIGHT],
      ])
      .handleSize(10)
      .on('brush end', (event: D3BrushEvent<unknown>) => {
        if (!event.sourceEvent) return // do mã đặt vị trí, không phải người dùng kéo
        if (event.selection) latest.current(toView(event.selection as [number, number]))
        else if (event.type === 'end') latest.current(full)
      })
    brushRef.current = brush
    const g = select(ref.current!)
    g.call(brush)
    return () => {
      g.on('.brush', null)
      g.selectAll('*').remove()
    }
  }, [x, full, width])

  useEffect(() => {
    // Đặt khung về đúng khoảng đang xem; bỏ qua khi người dùng còn đang kéo để khung không giật.
    const g = select(ref.current!)
    if (!g.property('__brush')?.emitter) g.call(brushRef.current!.move, [x(view[0]), x(view[1])])
  }, [view, x])

  return (
    <svg className="overview" width={width} height={HEIGHT + AXIS} role="img" aria-label="Dải tổng quan, kéo khung đỏ để phóng to">
      <rect className="overview-frame" x={0.5} y={0.5} width={width - 1} height={HEIGHT - 1} />
      <Dots rows={rows} full={full} width={width} />
      <g ref={ref} className="brush" />
      {axisTicks(full[0], full[1], today, width).map((tick) => (
        <text key={tick.time} x={labelPosition(x(tick.time), width)} y={HEIGHT + 13} textAnchor="middle">
          {tick.label}
        </text>
      ))}
    </svg>
  )
}
