# Patient care timeline

[Tiếng Việt](README.md) | **English**

A dashboard that lets doctors and care staff see the care, admission and discharge history of every patient currently in hospital.
It is an improved version of the dashboard in Chapter 14 of *The Big Book of Dashboards* (Wexler, Shaffer, Cotgreave).

> **All data is synthetic.** There are no real patients, and the medical content must not be used for treatment.

![Dashboard](docs/dashboard-en.png)

## Features

- One row per patient, one mark per event: <img src="docs/icons/nhap-vien.svg" width="14" height="14" alt="▲"> admission, <img src="docs/icons/xuat-vien.svg" width="14" height="14" alt="▼"> discharge, <img src="docs/icons/the-chat.svg" width="14" height="14" alt="●"> physical care, <img src="docs/icons/tam-than.svg" width="14" height="14" alt="■"> mental health care.
- Two tiers, each with a large patient count: recently admitted patients, and patients admitted earlier who are still in hospital.
- Brackets show the length of each stay, labels show the number of care visits in each period, and a red `0` marks time at home without any care.
- Days with several events use a larger symbol with the count inside; hover over it to see each time.
- A 5- or 12-month window; drag across the overview strip to zoom into any period, including older history.
- Filter by area, team, practice, hospital, time and number of admissions; prioritise by number of admissions or LOS (length of stay, in days).
- Filters, priority column and time window are saved per account.
- Click a mark to open the detail panel; each event also has its own printable page.
- The **EN / VI** switch changes the whole interface and the record content between English and Vietnamese, including on the login page.
- An account administration page.

![Detail panel](docs/chi-tiet-en.png)

## Install and run

You need [uv](https://docs.astral.sh/uv/) and Node.js 22 or later.

```bash
# 1. Backend: install packages, generate data, create an administrator (a random password is printed once)
cd backend
uv sync
uv run python -m app.cli seed
uv run python -m app.cli create-user admin --name "Quản trị viên" --role admin

# 2. Build the interface
cd ../frontend
npm install
npm run build

# 3. Run, then open http://localhost:8000
cd ../backend
uv run uvicorn app.main:app --port 8000
```

The display name "Quản trị viên" is shown as "Administrator" when the interface is in English.

After the first time, only step 3 is needed. After downloading a new version (`git pull`), run `uv sync`, the `seed` command and step 2 again first; existing accounts are kept.

When changing the interface, also run `npm run dev` in `frontend/` and open http://localhost:5173 to see changes immediately.

### Accounts

There is no self-registration. An administrator logs in and clicks **Admin** in the green bar at the top to create, lock or delete accounts, change roles and reset passwords. The same can be started from the command line in `backend/`:

```bash
uv run python -m app.cli create-user bacsi --name "BS. Demo"   # create a regular account
uv run python -m app.cli reset-password admin                  # forgotten administrator password
```

Passwords need at least 6 characters.

### Let others try it over the internet

Use a [Cloudflare Quick Tunnel](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/): it is free, needs no account, and the app keeps running on your machine.

```bash
# Install once (Linux x86-64)
mkdir -p ~/.local/bin
curl -L -o ~/.local/bin/cloudflared https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64
chmod +x ~/.local/bin/cloudflared

# While the app is running on port 8000, open another terminal
~/.local/bin/cloudflared tunnel --url http://localhost:8000
```

The command prints an `https://….trycloudflare.com` address to send to your viewers. Press `Ctrl+C` to stop it; the address will be different next time.

Anyone with the address can see the login page, so give every account a hard-to-guess password before opening the tunnel, and give viewers a regular account, never the administrator account.

### Environment variables (optional)

| Variable | Meaning | Default |
|---|---|---|
| `PCT_DB_PATH` | Location of the SQLite file | `backend/data/app.db` |
| `PCT_SESSION_HOURS` | Hours before a session expires | `12` |
| `PCT_COOKIE_SECURE` | Set to `1` when running behind HTTPS | `0` |

## Where the data is stored

Everything is in one SQLite file: `backend/data/app.db`. It is not uploaded to GitHub; each machine generates its own with the `seed` command. The table definitions are in [`backend/app/schema.sql`](backend/app/schema.sql).

```mermaid
erDiagram
    areas ||--o{ teams : "has"
    areas ||--o{ hospitals : "has"
    teams ||--o{ practices : "covers"
    practices ||--o{ patients : "registered at"
    patients ||--|{ admissions : "stays"
    hospitals ||--o{ admissions : "receives"
    patients ||--|{ events : "has"
    admissions |o--o{ events : "happens during"
    users ||--o{ sessions : "logs in"
    users ||--o| user_settings : "saves"

    patients {
        int id PK "the number in Patient 64"
        text code
        int practice_id FK
        int age
        text sex
        text condition "main condition group"
        json comorbidities "comorbidities"
        json allergies "allergies"
    }
    admissions {
        int id PK
        int patient_id FK
        int hospital_id FK
        text ward
        text service
        datetime admitted_at
        datetime discharged_at "empty if still in hospital or missing"
        text status "current, closed, missing_discharge"
    }
    events {
        int id PK
        int patient_id FK
        int admission_id FK "empty for care outside hospital"
        text type "admission, discharge, physical, mental"
        datetime occurred_at
        text staff
        json details "content specific to each type"
    }
    users {
        int id PK
        text username
        text display_name
        text password_hash "Argon2id"
        text role "admin, clinician"
        bool is_active
    }
    sessions {
        text token_hash PK
        int user_id FK
        datetime expires_at
    }
    user_settings {
        int user_id PK, FK
        json filters
        text priority
        int window_months
    }
```

- Each hospital stay (`admissions`) produces one <img src="docs/icons/nhap-vien.svg" width="14" height="14" alt="▲"> event and, if it has a discharge date, one <img src="docs/icons/xuat-vien.svg" width="14" height="14" alt="▼"> event.
- LOS, number of admissions, days since the last discharge and follow-up care are **not stored**; they are calculated from the event times, so they never disagree.
- "Today" in the data is fixed at 19/07/2016 (day/month/year).
- The `seed` command uses a fixed seed, so it always produces the same 500 patients, and it does not touch accounts.
- The database stores Vietnamese only; the interface translates it when displaying English.

A quick look from the command line (in `backend/`):

```bash
uv run python -c "import sqlite3; [print(r) for r in sqlite3.connect('data/app.db').execute('SELECT code, age, sex, condition FROM patients LIMIT 10')]"
```

## Tests

Run from the project root:

```bash
(cd backend && uv run pytest)               # data, login, API, administration
(cd frontend && npm test)                   # timeline calculations, sorting, filtering
(cd frontend && npx playwright install chromium && npm run build && npm run test:e2e)   # acts like a real user
```

## Structure

```
backend/app/        FastAPI API, SQLite tables (schema.sql), command line (cli.py)
backend/app/seed/   condition catalogue and patient generator
frontend/src/lib/   pure calculations: time, filtering, care periods, label placement
frontend/src/i18n/  English text for the interface (en-ui.ts) and the data (en-data.json)
frontend/src/components, pages   React interface, drawn with SVG and D3
frontend/e2e/       Playwright tests
```

Design decisions are in [`CLAUDE.md`](CLAUDE.md) and the task list is in [`TASKS.md`](TASKS.md) (both in Vietnamese).
