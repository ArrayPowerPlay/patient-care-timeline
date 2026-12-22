-- Cấu trúc cơ sở dữ liệu SQLite.
-- Nhóm 1: dữ liệu y tế giả lập (sinh lại được bằng lệnh `seed`).
-- Nhóm 2: tài khoản, phiên đăng nhập, cài đặt (lệnh `seed` không đụng tới).

-- ===== Nhóm 1: dữ liệu y tế =====

CREATE TABLE IF NOT EXISTS areas (
    id   INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS teams (
    id      INTEGER PRIMARY KEY,
    area_id INTEGER NOT NULL REFERENCES areas(id),
    name    TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS practices (
    id      INTEGER PRIMARY KEY,
    team_id INTEGER NOT NULL REFERENCES teams(id),
    name    TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS hospitals (
    id      INTEGER PRIMARY KEY,
    area_id INTEGER NOT NULL REFERENCES areas(id),
    name    TEXT NOT NULL UNIQUE
);

-- Mỗi dòng là một bệnh nhân. id chính là số trong mã "Patient 64".
CREATE TABLE IF NOT EXISTS patients (
    id            INTEGER PRIMARY KEY,
    code          TEXT NOT NULL UNIQUE,
    practice_id   INTEGER NOT NULL REFERENCES practices(id),
    age           INTEGER NOT NULL CHECK (age BETWEEN 0 AND 120),
    sex           TEXT NOT NULL CHECK (sex IN ('Nam', 'Nữ')),
    condition     TEXT NOT NULL,               -- nhóm bệnh chính, ví dụ 'Tim mạch'
    comorbidities TEXT NOT NULL,               -- mảng JSON các bệnh nền
    allergies     TEXT NOT NULL                -- mảng JSON các dị ứng
);

-- Mỗi dòng là một đợt nằm viện, từ lúc vào tới lúc ra.
CREATE TABLE IF NOT EXISTS admissions (
    id            INTEGER PRIMARY KEY,
    patient_id    INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    hospital_id   INTEGER NOT NULL REFERENCES hospitals(id),
    ward          TEXT NOT NULL,
    service       TEXT NOT NULL,
    admitted_at   TEXT NOT NULL,
    discharged_at TEXT,
    -- current: đang nằm; closed: đã ra viện; missing_discharge: đã ra nhưng hồ sơ thiếu ngày ra
    status        TEXT NOT NULL CHECK (status IN ('current', 'closed', 'missing_discharge')),
    CHECK ((status = 'closed') = (discharged_at IS NOT NULL)),
    CHECK (discharged_at IS NULL OR discharged_at > admitted_at)
);
CREATE INDEX IF NOT EXISTS ix_admissions_patient ON admissions(patient_id, admitted_at);
-- Một bệnh nhân chỉ có tối đa một đợt đang nằm.
CREATE UNIQUE INDEX IF NOT EXISTS ux_admissions_current ON admissions(patient_id) WHERE status = 'current';

-- Mỗi dòng là một sự kiện = một chấm trên dashboard. Chỉ có đúng 4 loại.
CREATE TABLE IF NOT EXISTS events (
    id           INTEGER PRIMARY KEY,
    patient_id   INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    admission_id INTEGER REFERENCES admissions(id) ON DELETE CASCADE,  -- NULL: chăm sóc ngoài viện
    type         TEXT NOT NULL CHECK (type IN ('admission', 'discharge', 'physical', 'mental')),
    occurred_at  TEXT NOT NULL,
    staff        TEXT NOT NULL,                -- người phụ trách
    details      TEXT NOT NULL,                -- JSON, nội dung riêng theo từng loại sự kiện
    CHECK (type IN ('physical', 'mental') OR admission_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS ix_events_patient ON events(patient_id, occurred_at);
-- Mỗi đợt có tối đa một sự kiện nhập và một sự kiện xuất.
CREATE UNIQUE INDEX IF NOT EXISTS ux_events_admission ON events(admission_id, type)
    WHERE type IN ('admission', 'discharge');

-- ===== Nhóm 2: tài khoản =====

CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
    display_name  TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL CHECK (role IN ('admin', 'clinician')),
    is_active     INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at    TEXT NOT NULL,
    last_login_at TEXT
);

-- Chỉ lưu mã băm của token, nên lộ file dữ liệu cũng không dùng lại được phiên.
CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_settings (
    user_id       INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    filters       TEXT NOT NULL,               -- JSON bộ lọc mặc định
    priority      TEXT NOT NULL CHECK (priority IN ('admissions', 'los')),
    window_months INTEGER NOT NULL CHECK (window_months IN (5, 12))
);
