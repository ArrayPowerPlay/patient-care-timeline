"""Cấu hình chung của backend, đọc từ biến môi trường (đều có giá trị mặc định)."""

import os
from datetime import datetime, timedelta
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent

# "Bây giờ" của bộ dữ liệu giả lập. Không bao giờ dùng đồng hồ của máy cho dữ liệu bệnh nhân.
DATA_NOW = datetime(2016, 7, 19, 8, 0)

# Seed cố định để lần nào sinh dữ liệu cũng ra kết quả y hệt.
SEED = 1407

SESSION_COOKIE = "pct_session"
SESSION_LIFETIME = timedelta(hours=int(os.environ.get("PCT_SESSION_HOURS", "12")))

# Bật khi chạy sau HTTPS để trình duyệt chỉ gửi cookie qua kết nối mã hoá.
COOKIE_SECURE = os.environ.get("PCT_COOKIE_SECURE", "0") == "1"

FRONTEND_DIST = BACKEND_DIR.parent / "frontend" / "dist"


def db_path() -> Path:
    """Trả về đường dẫn file SQLite; đọc mỗi lần gọi để test có thể trỏ sang file tạm."""
    return Path(os.environ.get("PCT_DB_PATH", BACKEND_DIR / "data" / "app.db"))
