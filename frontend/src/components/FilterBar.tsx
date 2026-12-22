// Thanh bộ lọc phía trên dashboard (slide 14).
import type { Filters, Meta, Option } from '../api'
import Segmented from './Segmented'

const ADMITTED_WITHIN = [1, 2, 3, 5, 7, 14, 30]

interface Props {
  meta: Meta
  filters: Filters
  onChange: (filters: Filters) => void
  onSave: () => void
  onReset: () => void
  message: string
}

/** Một ô chọn có lựa chọn "Tất cả". */
function Select({ label, options, value, onChange }: { label: string; options: Option[]; value: number | null; onChange: (id: number | null) => void }) {
  return (
    <label className="filter">
      <span>{label}</span>
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
        <option value="">Tất cả</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </label>
  )
}

/** Các ô lọc; chọn khu vực hoặc nhóm thì danh sách con thu hẹp theo và bỏ lựa chọn không còn hợp lệ. */
export default function FilterBar({ meta, filters, onChange, onSave, onReset, message }: Props) {
  const teams = meta.teams.filter((t) => filters.area_id === null || t.parent_id === filters.area_id)
  const teamIds = new Set(teams.map((t) => t.id))
  const practices = meta.practices.filter((p) =>
    filters.team_id === null ? teamIds.has(p.parent_id!) : p.parent_id === filters.team_id,
  )
  const hospitals = meta.hospitals.filter((h) => filters.area_id === null || h.parent_id === filters.area_id)
  /** Đổi một phần bộ lọc. */
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch })

  return (
    <section className="filters" aria-label="Bộ lọc">
      <Select
        label="Khu vực"
        options={meta.areas}
        value={filters.area_id}
        onChange={(area_id) => set({ area_id, team_id: null, practice_id: null, hospital_id: null })}
      />
      <Select label="Nhóm" options={teams} value={filters.team_id} onChange={(team_id) => set({ team_id, practice_id: null })} />
      <Select label="Phòng khám" options={practices} value={filters.practice_id} onChange={(practice_id) => set({ practice_id })} />
      <Select label="Bệnh viện" options={hospitals} value={filters.hospital_id} onChange={(hospital_id) => set({ hospital_id })} />
      <label className="filter filter-narrow">
        <span>Nhập viện trong</span>
        <select value={filters.admitted_within} onChange={(e) => set({ admitted_within: Number(e.target.value) })}>
          {ADMITTED_WITHIN.map((n) => (
            <option key={n} value={n}>
              {n} ngày qua
            </option>
          ))}
        </select>
      </label>
      <div className="filter">
        <span>ICT chăm sóc trong</span>
        <Segmented
          label="ICT chăm sóc trong"
          options={([30, 60, 90] as const).map((n) => ({ value: n, label: `${n} ngày` }))}
          value={filters.ict_days}
          onChange={(ict_days) => set({ ict_days })}
        />
      </div>
      <label className="check">
        <input type="checkbox" checked={filters.frequent_only} onChange={(e) => set({ frequent_only: e.target.checked })} />
        Từ 3 lần nhập viện
      </label>
      <div className="filter-actions">
        <div>
          <button type="button" className="primary" onClick={onSave}>
            Lưu làm mặc định
          </button>
          <button type="button" onClick={onReset}>
            Đặt lại
          </button>
        </div>
        <span role="status">{message}</span>
      </div>
    </section>
  )
}
