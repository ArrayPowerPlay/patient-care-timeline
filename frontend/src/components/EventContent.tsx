// Nội dung chi tiết của một sự kiện, dùng chung cho bảng trượt và trang riêng.
import type { ReactNode } from 'react'
import type { EventDetail, Vitals } from '../api'
import { useI18n, type UiKey } from '../i18n'
import { EVENT_STYLE } from '../lib/symbols'
import { formatClock, formatDate, parseTime } from '../lib/time'
import EventSymbol from './EventSymbol'

const EARLY_READMISSION_DAYS = 30

/** Một dòng "nhãn: giá trị". */
function Field({ label, children }: { label: UiKey; children: ReactNode }) {
  const { t } = useI18n()
  return (
    <div className="field">
      <dt>{t(label)}</dt>
      <dd>{children}</dd>
    </div>
  )
}

/** Danh sách ngắn, hoặc chữ thay thế khi rỗng. */
function List({ items, empty = 'Không có' }: { items: string[]; empty?: UiKey }) {
  const { t, tData } = useI18n()
  if (!items.length) return <>{t(empty)}</>
  return (
    <ul>
      {items.map((item) => (
        <li key={item}>{tData(item)}</li>
      ))}
    </ul>
  )
}

/** Sáu chỉ số sinh hiệu. */
function VitalsGrid({ vitals }: { vitals: Vitals }) {
  const { t, lang } = useI18n()
  const items = [
    [t('Nhiệt độ'), vitals.temp, '°C'],
    [t('Mạch'), vitals.pulse, t('lần/phút')],
    [t('Huyết áp'), vitals.blood_pressure, 'mmHg'],
    [t('Nhịp thở'), vitals.resp, t('lần/phút')],
    ['SpO₂', vitals.spo2, '%'],
    [t('Đường huyết'), vitals.glucose, 'mmol/L'],
  ]
  return (
    <div className="vitals">
      {items.map(([label, value, unit]) => (
        <div key={label}>
          <span>{label}</span>
          <strong>{typeof value === 'number' ? value.toLocaleString(lang === 'en' ? 'en-GB' : 'vi-VN') : value}</strong> {unit}
        </div>
      ))}
    </div>
  )
}

/** Số ngày từ lần ra viện trước, cảnh báo khi dưới 30 ngày. */
function SinceDischarge({ event }: { event: EventDetail & { type: 'admission' } }) {
  const { t } = useI18n()
  const { previous_stay, days_since_discharge: days } = event.stay
  if (previous_stay === 'none') return <>{t('Chưa từng nằm viện trước đó')}</>
  if (days === null) return <>{t('Không rõ, đợt trước thiếu ngày xuất viện')}</>
  const text = days === 0 ? t('Trong cùng ngày') : t('{n} ngày', { n: days })
  return days < EARLY_READMISSION_DAYS ? <strong className="warning">⚠ {t('{text} (tái nhập sớm, dưới 30 ngày)', { text })}</strong> : <>{text}</>
}

/** Phần nội dung riêng của từng loại sự kiện. */
function Specific({ event }: { event: EventDetail }) {
  const { t, tData } = useI18n()
  switch (event.type) {
    case 'admission':
      return (
        <>
          <Field label="Bệnh viện">{tData(event.stay.hospital)}</Field>
          <Field label="Khoa">{tData(event.stay.ward)}</Field>
          <Field label="Từ lần xuất viện trước"><SinceDischarge event={event} /></Field>
          <Field label="Lý do nhập viện">{tData(event.details.reason)}</Field>
          <Field label="Triệu chứng"><List items={event.details.symptoms} /></Field>
          <Field label="Chẩn đoán">{tData(event.details.diagnosis)}</Field>
          <Field label="Sinh hiệu"><VitalsGrid vitals={event.details.vitals} /></Field>
        </>
      )
    case 'discharge':
      return (
        <>
          <Field label="Số ngày nằm viện">{event.stay.days ? t('{n} ngày', { n: event.stay.days }) : t('Ra viện trong ngày')}</Field>
          <Field label="Bệnh viện">{tData(event.stay.hospital)}, {tData(event.stay.ward)}</Field>
          <Field label="Chẩn đoán ra viện">{tData(event.details.diagnosis)}</Field>
          <Field label="Thuốc"><List items={event.details.medicines} /></Field>
          <Field label="Nơi về">{tData(event.details.destination)}</Field>
          <Field label="Lịch hẹn">{formatDate(parseTime(event.details.follow_up))}</Field>
          <Field label="Chăm sóc nối tiếp">
            {event.stay.next_care_at ? (
              t('Đã có, lần đầu ngày {date}', { date: formatDate(parseTime(event.stay.next_care_at)) })
            ) : (
              <strong className="warning">⚠ {t('Chưa có lần chăm sóc nào')}</strong>
            )}
          </Field>
        </>
      )
    case 'physical':
      return (
        <>
          <Field label="Nơi khám">{tData(event.details.place)}</Field>
          <Field label="Thời lượng">{t('{n} phút', { n: event.details.duration_minutes })}</Field>
          <Field label="Sinh hiệu"><VitalsGrid vitals={event.details.vitals} /></Field>
          <Field label="Việc đã làm"><List items={event.details.tasks} /></Field>
          <Field label="Ghi chú">{tData(event.details.note)}</Field>
          <Field label="Lần hẹn tới">{formatDate(parseTime(event.details.next_visit))}</Field>
        </>
      )
    case 'mental':
      return (
        <>
          <Field label="Hình thức">{tData(event.details.setting)}</Field>
          <Field label="Tâm trạng">{tData(event.details.mood)}</Field>
          <Field label="Nhận thức">{tData(event.details.cognition)}</Field>
          <Field label="Mức nguy cơ">
            {event.details.risk === 'Cao' ? <strong className="warning">⚠ {tData('Cao')}</strong> : tData(event.details.risk)}
          </Field>
          <Field label="Kế hoạch">{tData(event.details.plan)}</Field>
        </>
      )
  }
}

/** Toàn bộ nội dung: tiêu đề theo loại sự kiện, thông tin chung, rồi phần riêng. */
export default function EventContent({ event }: { event: EventDetail }) {
  const { t, tData, tStaff } = useI18n()
  const { patient } = event
  const time = parseTime(event.occurred_at)
  const style = EVENT_STYLE[event.type]
  return (
    <article className="event" style={{ '--event-color': style.color } as React.CSSProperties}>
      <div className="event-title">
        <EventSymbol type={event.type} size={26} />
        <div>
          <h2>{t(style.label)}</h2>
          <p>
            {t('{time} ngày {date}', { time: formatClock(time), date: formatDate(time) })}
          </p>
        </div>
      </div>
      <dl>
        <Field label="Người phụ trách">{tStaff(event.staff)}</Field>
        <Specific event={event} />
      </dl>
      <h3>{t('Bệnh nhân')}</h3>
      <dl>
        <Field label="Mã bệnh nhân">{patient.code}</Field>
        <Field label="Tuổi, giới tính">{t('{n} tuổi', { n: patient.age })}, {tData(patient.sex)}</Field>
        <Field label="Dị ứng"><List items={patient.allergies} empty="Không ghi nhận" /></Field>
        <Field label="Bệnh nền"><List items={patient.comorbidities} /></Field>
        <Field label="Theo dõi bởi">{tData(patient.team)}, {tData(patient.practice)}</Field>
      </dl>
      <p className="note">{t('Dữ liệu giả lập, không phải hồ sơ bệnh nhân thật.')}</p>
    </article>
  )
}
