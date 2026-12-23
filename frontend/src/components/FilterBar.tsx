// Thanh bộ lọc phía trên dashboard (slide 14).
import type { Filters, Meta, Option } from '../api'
import { useI18n } from '../i18n'
import Segmented from './Segmented'

const ADMITTED_WITHIN = [1, 2, 3, 5, 7, 14, 30]

interface Props {
  meta: Meta
  filters: Filters
  onChange: (filters: Filters) => void
  onSave: () => void
  onReset: () => void
  message: string
  /** Thông báo đang hiện là lỗi, cần tô đỏ. */
  failed: boolean
}

/** Một ô chọn có lựa chọn "Tất cả". */
function Select({ label, options, value, onChange }: { label: string; options: Option[]; value: number | null; onChange: (id: number | null) => void }) {
  const { t, tData } = useI18n()
  return (
    <label className="filter">
      <span>{label}</span>
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
        <option value="">{t('Tất cả')}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {tData(o.name)}
          </option>
        ))}
      </select>
    </label>
  )
}

/** Các ô lọc; chọn khu vực hoặc nhóm thì danh sách con thu hẹp theo và bỏ lựa chọn không còn hợp lệ. */
export default function FilterBar({ meta, filters, onChange, onSave, onReset, message, failed }: Props) {
  const { t } = useI18n()
  const teams = meta.teams.filter((team) => filters.area_id === null || team.parent_id === filters.area_id)
  const teamIds = new Set(teams.map((team) => team.id))
  const practices = meta.practices.filter((p) =>
    filters.team_id === null ? teamIds.has(p.parent_id!) : p.parent_id === filters.team_id,
  )
  const hospitals = meta.hospitals.filter((h) => filters.area_id === null || h.parent_id === filters.area_id)
  /** Đổi một phần bộ lọc. */
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch })

  return (
    <section className="filters" aria-label={t('Bộ lọc')}>
      <Select
        label={t('Khu vực')}
        options={meta.areas}
        value={filters.area_id}
        onChange={(area_id) => set({ area_id, team_id: null, practice_id: null, hospital_id: null })}
      />
      <Select label={t('Nhóm')} options={teams} value={filters.team_id} onChange={(team_id) => set({ team_id, practice_id: null })} />
      <Select label={t('Phòng khám')} options={practices} value={filters.practice_id} onChange={(practice_id) => set({ practice_id })} />
      <Select label={t('Bệnh viện')} options={hospitals} value={filters.hospital_id} onChange={(hospital_id) => set({ hospital_id })} />
      <label className="filter filter-narrow">
        <span>{t('Nhập viện trong')}</span>
        <select value={filters.admitted_within} onChange={(e) => set({ admitted_within: Number(e.target.value) })}>
          {ADMITTED_WITHIN.map((n) => (
            <option key={n} value={n}>
              {t('{n} ngày qua', { n })}
            </option>
          ))}
        </select>
      </label>
      <div className="filter">
        <span>{t('ICT chăm sóc trong')}</span>
        <Segmented
          label={t('ICT chăm sóc trong')}
          options={([30, 60, 90] as const).map((n) => ({ value: n, label: t('{n} ngày', { n }) }))}
          value={filters.ict_days}
          onChange={(ict_days) => set({ ict_days })}
        />
      </div>
      <div className="filter-actions">
        <div>
          <button type="button" className="soft" onClick={onSave}>
            {t('Lưu làm mặc định')}
          </button>
          <button type="button" onClick={onReset}>
            {t('Đặt lại')}
          </button>
        </div>
        <span role="status" className={failed ? 'error' : undefined}>{message}</span>
      </div>
    </section>
  )
}
