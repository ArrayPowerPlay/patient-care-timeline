// Nội dung chi tiết của một sự kiện, dùng chung cho bảng trượt và trang riêng.
import type { ReactNode } from 'react'
import type { EventDetail, Vitals } from '../api'
import { EVENT_STYLE } from '../lib/symbols'
import { formatClock, formatDate, parseTime } from '../lib/time'
import EventSymbol from './EventSymbol'

const EARLY_READMISSION_DAYS = 30

/** Một dòng "nhãn: giá trị". */
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="field">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

/** Danh sách ngắn, hoặc chữ thay thế khi rỗng. */
function List({ items, empty = 'Không có' }: { items: string[]; empty?: string }) {
  if (!items.length) return <>{empty}</>
  return (
    <ul>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  )
}

/** Sáu chỉ số sinh hiệu. */
function VitalsGrid({ vitals }: { vitals: Vitals }) {
  const items = [
    ['Nhiệt độ', vitals.temp, '°C'],
    ['Mạch', vitals.pulse, 'lần/phút'],
    ['Huyết áp', vitals.blood_pressure, 'mmHg'],
    ['Nhịp thở', vitals.resp, 'lần/phút'],
    ['SpO₂', vitals.spo2, '%'],
    ['Đường huyết', vitals.glucose, 'mmol/L'],
  ]
  return (
    <div className="vitals">
      {items.map(([label, value, unit]) => (
        <div key={label}>
          <span>{label}</span>
          <strong>{typeof value === 'number' ? value.toLocaleString('vi-VN') : value}</strong> {unit}
        </div>
      ))}
    </div>
  )
}

/** Số ngày từ lần ra viện trước, cảnh báo khi dưới 30 ngày. */
function SinceDischarge({ event }: { event: EventDetail & { type: 'admission' } }) {
  const { previous_stay, days_since_discharge: days } = event.stay
  if (previous_stay === 'none') return <>Chưa từng nằm viện trước đó</>
  if (days === null) return <>Không rõ, đợt trước thiếu ngày xuất viện</>
  const text = days === 0 ? 'Trong cùng ngày' : `${days} ngày`
  return days < EARLY_READMISSION_DAYS ? <strong className="warning">⚠ {text} (tái nhập sớm, dưới 30 ngày)</strong> : <>{text}</>
}

/** Phần nội dung riêng của từng loại sự kiện. */
function Specific({ event }: { event: EventDetail }) {
  switch (event.type) {
    case 'admission':
      return (
        <>
          <Field label="Bệnh viện">{event.stay.hospital}</Field>
          <Field label="Khoa">{event.stay.ward}</Field>
          <Field label="Từ lần xuất viện trước"><SinceDischarge event={event} /></Field>
          <Field label="Lý do nhập viện">{event.details.reason}</Field>
          <Field label="Triệu chứng"><List items={event.details.symptoms} /></Field>
          <Field label="Chẩn đoán">{event.details.diagnosis}</Field>
          <Field label="Sinh hiệu"><VitalsGrid vitals={event.details.vitals} /></Field>
        </>
      )
    case 'discharge':
      return (
        <>
          <Field label="Số ngày nằm viện">{event.stay.days ? `${event.stay.days} ngày` : 'Ra viện trong ngày'}</Field>
          <Field label="Bệnh viện">{event.stay.hospital}, {event.stay.ward}</Field>
          <Field label="Chẩn đoán ra viện">{event.details.diagnosis}</Field>
          <Field label="Thuốc"><List items={event.details.medicines} /></Field>
          <Field label="Nơi về">{event.details.destination}</Field>
          <Field label="Lịch hẹn">{formatDate(parseTime(event.details.follow_up))}</Field>
          <Field label="Chăm sóc nối tiếp">
            {event.stay.next_care_at ? (
              `Đã có, lần đầu ngày ${formatDate(parseTime(event.stay.next_care_at))}`
            ) : (
              <strong className="warning">⚠ Chưa có lần chăm sóc nào</strong>
            )}
          </Field>
        </>
      )
    case 'physical':
      return (
        <>
          <Field label="Nơi khám">{event.details.place}</Field>
          <Field label="Thời lượng">{event.details.duration_minutes} phút</Field>
          <Field label="Sinh hiệu"><VitalsGrid vitals={event.details.vitals} /></Field>
          <Field label="Việc đã làm"><List items={event.details.tasks} /></Field>
          <Field label="Ghi chú">{event.details.note}</Field>
          <Field label="Lần hẹn tới">{formatDate(parseTime(event.details.next_visit))}</Field>
        </>
      )
    case 'mental':
      return (
        <>
          <Field label="Hình thức">{event.details.setting}</Field>
          <Field label="Tâm trạng">{event.details.mood}</Field>
          <Field label="Nhận thức">{event.details.cognition}</Field>
          <Field label="Mức nguy cơ">
            {event.details.risk === 'Cao' ? <strong className="warning">⚠ Cao</strong> : event.details.risk}
          </Field>
          <Field label="Kế hoạch">{event.details.plan}</Field>
        </>
      )
  }
}

/** Toàn bộ nội dung: tiêu đề theo loại sự kiện, thông tin chung, rồi phần riêng. */
export default function EventContent({ event }: { event: EventDetail }) {
  const { patient } = event
  const time = parseTime(event.occurred_at)
  const style = EVENT_STYLE[event.type]
  return (
    <article className="event" style={{ '--event-color': style.color } as React.CSSProperties}>
      <div className="event-title">
        <EventSymbol type={event.type} size={26} />
        <div>
          <h2>{style.label}</h2>
          <p>
            {formatClock(time)} ngày {formatDate(time)}
          </p>
        </div>
      </div>
      <dl>
        <Field label="Người phụ trách">{event.staff}</Field>
        <Specific event={event} />
      </dl>
      <h3>Bệnh nhân</h3>
      <dl>
        <Field label="Mã bệnh nhân">{patient.code}</Field>
        <Field label="Tuổi, giới tính">{patient.age} tuổi, {patient.sex}</Field>
        <Field label="Dị ứng"><List items={patient.allergies} empty="Không ghi nhận" /></Field>
        <Field label="Bệnh nền"><List items={patient.comorbidities} /></Field>
        <Field label="Theo dõi bởi">{patient.team}, {patient.practice}</Field>
      </dl>
      <p className="note">Dữ liệu giả lập, không phải hồ sơ bệnh nhân thật.</p>
    </article>
  )
}
