# Patient care timeline

**Tiếng Việt** | [English](README.en.md)

Dashboard giúp bác sĩ và nhân viên y tế xem lịch sử chăm sóc, nhập viện, xuất viện của từng bệnh nhân đang nằm viện.
Đây là bản cải tiến của dashboard ở Chapter 14, *The Big Book of Dashboards* (Wexler, Shaffer, Cotgreave).

> **Toàn bộ dữ liệu là giả lập.** Không có bệnh nhân thật, và nội dung y khoa không dùng để điều trị.

![Dashboard](docs/dashboard.png)

## Có gì

- Mỗi bệnh nhân một dòng, mỗi sự kiện một chấm: <img src="docs/icons/nhap-vien.svg" width="14" height="14" alt="▲"> nhập viện, <img src="docs/icons/xuat-vien.svg" width="14" height="14" alt="▼"> xuất viện, <img src="docs/icons/the-chat.svg" width="14" height="14" alt="●"> chăm sóc thể chất, <img src="docs/icons/tam-than.svg" width="14" height="14" alt="■"> chăm sóc tâm thần.
- Hai tầng với ô số lớn: người mới nhập viện, và người nhập trước đó còn đang nằm.
- Ngoặc ghi số ngày nằm viện, số lần chăm sóc ở từng giai đoạn, số `0` đỏ khi về nhà mà không được chăm sóc.
- Ngày có nhiều sự kiện thì ký hiệu to hơn và ghi số bên trong; rê chuột vào để xem từng giờ.
- Khung 5 hoặc 12 tháng, kéo ngang trên dải tổng quan để phóng to đoạn bất kỳ, kể cả lịch sử cũ.
- Lọc theo khu vực, nhóm, phòng khám, bệnh viện, thời gian và số lần nhập viện; xếp ưu tiên theo số lần nhập viện hoặc LOS (số ngày đang nằm viện).
- Bộ lọc, cột ưu tiên và khung thời gian lưu riêng theo tài khoản.
- Bấm một chấm để mở bảng chi tiết; có trang riêng để in.
- Nút **EN / VI** đổi toàn bộ giao diện và nội dung hồ sơ sang tiếng Anh hoặc tiếng Việt, có cả ở trang đăng nhập.
- Màn hình quản trị tài khoản.

![Dashboard tiếng Anh](docs/dashboard-en.png)

![Bảng chi tiết](docs/chi-tiet.png)

## Cài và chạy

Cần [uv](https://docs.astral.sh/uv/) và Node.js 22 trở lên.

```bash
# 1. Backend: cài thư viện, sinh dữ liệu, tạo quản trị viên (mật khẩu ngẫu nhiên được in ra một lần)
cd backend
uv sync
uv run python -m app.cli seed
uv run python -m app.cli create-user admin --name "Quản trị viên" --role admin

# 2. Build giao diện
cd ../frontend
npm install
npm run build

# 3. Chạy, rồi mở http://localhost:8000
cd ../backend
uv run uvicorn app.main:app --port 8000
```

Những lần sau chỉ cần làm bước 3. Khi vừa tải bản mới về (`git pull`) thì chạy lại `uv sync`, lệnh `seed` và bước 2 trước; tài khoản đã tạo vẫn giữ nguyên.

Khi sửa giao diện, chạy thêm `npm run dev` trong `frontend/` và mở http://localhost:5173 để thấy thay đổi ngay.

### Tài khoản

Không có tự đăng ký. Quản trị viên đăng nhập rồi bấm **Quản trị** trên thanh xanh đầu trang để tạo, khoá, đổi vai trò, đặt lại mật khẩu hoặc xoá tài khoản. Cũng có thể dùng lệnh trong `backend/`:

```bash
uv run python -m app.cli create-user bacsi --name "BS. Demo"   # tạo tài khoản thường
uv run python -m app.cli reset-password admin                  # quên mật khẩu quản trị
```

Mật khẩu cần ít nhất 6 ký tự.

### Cho người khác xem thử qua mạng

Dùng [Cloudflare Quick Tunnel](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/): miễn phí, không cần tài khoản, app vẫn chạy trên máy bạn.

```bash
# Cài một lần (Linux x86-64)
mkdir -p ~/.local/bin
curl -L -o ~/.local/bin/cloudflared https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64
chmod +x ~/.local/bin/cloudflared

# Khi app đang chạy ở cổng 8000, mở thêm một terminal
~/.local/bin/cloudflared tunnel --url http://localhost:8000
```

Lệnh in ra một địa chỉ `https://….trycloudflare.com` để gửi cho người xem. Bấm `Ctrl+C` là địa chỉ ngừng hoạt động; lần sau sẽ là địa chỉ khác.

Ai có địa chỉ cũng thấy trang đăng nhập, nên hãy đặt mật khẩu khó đoán cho mọi tài khoản trước khi mở, và đưa người xem một tài khoản thường, không đưa tài khoản quản trị.

### Biến môi trường (không bắt buộc)

| Biến | Ý nghĩa | Mặc định |
|---|---|---|
| `PCT_DB_PATH` | Nơi đặt file SQLite | `backend/data/app.db` |
| `PCT_SESSION_HOURS` | Số giờ trước khi phiên hết hạn | `12` |
| `PCT_COOKIE_SECURE` | Đặt `1` khi chạy sau HTTPS | `0` |

## Dữ liệu lưu ở đâu

Tất cả nằm trong một file SQLite: `backend/data/app.db`. File này không đưa lên GitHub, mỗi máy tự sinh lại bằng lệnh `seed`. Cấu trúc bảng ở [`backend/app/schema.sql`](backend/app/schema.sql).

```mermaid
erDiagram
    areas ||--o{ teams : "có"
    areas ||--o{ hospitals : "có"
    teams ||--o{ practices : "phụ trách"
    practices ||--o{ patients : "đăng ký tại"
    patients ||--|{ admissions : "nằm viện"
    hospitals ||--o{ admissions : "tiếp nhận"
    patients ||--|{ events : "có"
    admissions |o--o{ events : "xảy ra trong"
    users ||--o{ sessions : "đăng nhập"
    users ||--o| user_settings : "lưu"

    patients {
        int id PK "số trong mã Patient 64"
        text code
        int practice_id FK
        int age
        text sex
        text condition "nhóm bệnh chính"
        json comorbidities "bệnh nền"
        json allergies "dị ứng"
    }
    admissions {
        int id PK
        int patient_id FK
        int hospital_id FK
        text ward
        text service
        datetime admitted_at
        datetime discharged_at "rỗng nếu đang nằm hoặc thiếu"
        text status "current, closed, missing_discharge"
    }
    events {
        int id PK
        int patient_id FK
        int admission_id FK "rỗng nếu chăm sóc ngoài viện"
        text type "admission, discharge, physical, mental"
        datetime occurred_at
        text staff
        json details "nội dung riêng từng loại"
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

- Mỗi đợt nằm viện (`admissions`) sinh ra một sự kiện <img src="docs/icons/nhap-vien.svg" width="14" height="14" alt="▲"> và, nếu có ngày ra, một sự kiện <img src="docs/icons/xuat-vien.svg" width="14" height="14" alt="▼">.
- LOS, số lần nhập viện, số ngày từ lần ra viện trước, chăm sóc nối tiếp **không lưu** trong bảng mà được tính từ các mốc thời gian, nên không bao giờ lệch nhau.
- "Hôm nay" của dữ liệu cố định là 19/07/2016.
- Lệnh `seed` dùng seed cố định nên luôn ra cùng một bộ 500 bệnh nhân, và không đụng tới tài khoản.

Xem nhanh bằng dòng lệnh (trong `backend/`):

```bash
uv run python -c "import sqlite3; [print(r) for r in sqlite3.connect('data/app.db').execute('SELECT code, age, sex, condition FROM patients LIMIT 10')]"
```

## Kiểm thử

Chạy từ thư mục gốc của dự án:

```bash
(cd backend && uv run pytest)               # dữ liệu, đăng nhập, API, quản trị
(cd frontend && npm test)                   # phép tính của dòng thời gian, sắp xếp, lọc
(cd frontend && npx playwright install chromium && npm run build && npm run test:e2e)   # thao tác như người dùng thật
```

## Cấu trúc

```
backend/app/        API FastAPI, bảng SQLite (schema.sql), dòng lệnh (cli.py)
backend/app/seed/   danh mục bệnh và bộ sinh bệnh nhân
frontend/src/lib/   phép tính thuần: thời gian, lọc, giai đoạn, xếp nhãn
frontend/src/i18n/  bản tiếng Anh của giao diện (en-ui.ts) và của dữ liệu (en-data.json)
frontend/src/components, pages   giao diện React, vẽ bằng SVG và D3
frontend/e2e/       kiểm thử Playwright
```

Các quyết định thiết kế nằm trong [`CLAUDE.md`](CLAUDE.md), danh sách việc trong [`TASKS.md`](TASKS.md).
