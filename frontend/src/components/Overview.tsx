// Dải tổng quan: mọi bệnh nhân đang hiện, thu nhỏ, kéo ngang ở bất kỳ đâu để vẽ khung đỏ phóng to (slide 18).
import { brushX, type BrushBehavior, type D3BrushEvent } from 'd3-brush'
import { scaleLinear } from 'd3-scale'
import { pointer, select } from 'd3-selection'
import { memo, useEffect, useMemo, useRef } from 'react'
import type { EventType } from '../api'
import { useI18n } from '../i18n'
import type { Row } from '../lib/patients'
import { EVENT_STYLE } from '../lib/symbols'
import { DAY, axisTicks, dayOf, labelPosition, parseTime, placeView, type View } from '../lib/time'
import { DRAW_ORDER } from '../lib/timeline'

const HEIGHT = 52
const AXIS = 20
const MIN_DAYS = 7
/** Số ngày hiện ra khi chỉ bấm vào một chỗ trên dải. */
export const CLICK_DAYS = 30
export const PLOT_PADDING = 10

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

/** Vị trí ngang của con trỏ hoặc ngón tay vừa nhấc lên. */
function pointerX(event: MouseEvent | TouchEvent, node: SVGGElement): number {
  return pointer('changedTouches' in event ? event.changedTouches[0] : event, node)[0]
}

/**
 * Dải tổng quan cùng khung kéo của D3. Khi đang xem toàn bộ thì không có khung nào, nên kéo ở chỗ nào
 * cũng vẽ được khung mới. Khi đã phóng to: kéo khung để dời, kéo hai tay nắm để rộng hẹp, kéo hoặc bấm
 * ra ngoài khung để chuyển sang đoạn khác.
 */
export default function Overview({ rows, full, view, today, width, onChange }: Props) {
  const { t, lang } = useI18n()
  const ref = useRef<SVGGElement>(null)
  const brushRef = useRef<BrushBehavior<unknown>>(null)
  const latest = useRef({ onChange, view })
  const zoomed = view[0] > full[0] || view[1] < full[1]
  const x = useMemo(() => scaleLinear(full, [PLOT_PADDING, width - PLOT_PADDING]), [full, width])

  useEffect(() => {
    latest.current = { onChange, view }
  }, [onChange, view])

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
    const g = select(ref.current!)
    const brush = brushX<unknown>()
      .extent([
        [PLOT_PADDING, 0],
        [width - PLOT_PADDING, HEIGHT],
      ])
      .handleSize(10)
      .on('brush end', (event: D3BrushEvent<unknown>) => {
        if (!event.sourceEvent) return // do mã đặt vị trí, không phải người dùng kéo
        const { onChange: change, view: current } = latest.current
        if (event.selection) {
          const next = toView(event.selection as [number, number])
          change(next)
          // Kéo rộng hết dải tức là xem lại toàn bộ: bỏ khung để lần sau lại kéo được từ đầu.
          if (event.type === 'end' && next[0] <= full[0] && next[1] >= full[1]) g.call(brush.move, null)
        } else if (event.type === 'end') {
          // Chỉ bấm chứ không kéo: xem quanh chỗ vừa bấm, giữ nguyên độ rộng nếu đang phóng to.
          const wasFull = current[0] <= full[0] && current[1] >= full[1]
          const length = wasFull ? CLICK_DAYS * DAY : current[1] - current[0]
          const center = dayOf(x.invert(pointerX(event.sourceEvent, ref.current!)))
          change(placeView(center - Math.floor(length / DAY / 2) * DAY, length, full))
        }
      })
    brushRef.current = brush
    g.call(brush)
    return () => {
      g.on('.brush', null)
      g.selectAll('*').remove()
    }
  }, [x, full, width])

  useEffect(() => {
    // Đặt khung về đúng khoảng đang xem; bỏ qua khi người dùng còn đang kéo để khung không giật.
    const g = select(ref.current!)
    if (!g.property('__brush')?.emitter) g.call(brushRef.current!.move, zoomed ? [x(view[0]), x(view[1])] : null)
  }, [view, x, zoomed])

  return (
    <svg className="overview" width={width} height={HEIGHT + AXIS} role="img" aria-label={t('Dải tổng quan, kéo ngang để chọn đoạn phóng to')}>
      <rect className={zoomed ? 'overview-frame' : 'overview-frame overview-frame-full'} x={0.5} y={0.5} width={width - 1} height={HEIGHT - 1} />
      <Dots rows={rows} full={full} width={width} />
      <g ref={ref} className="brush" />
      {axisTicks(full[0], full[1], today, width, lang).map((tick) => (
        <text key={tick.time} x={labelPosition(x(tick.time), width)} y={HEIGHT + 15} textAnchor="middle">
          {tick.label}
        </text>
      ))}
    </svg>
  )
}
