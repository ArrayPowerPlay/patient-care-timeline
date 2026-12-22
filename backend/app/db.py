"""Kết nối SQLite và khởi tạo bảng."""

import sqlite3
from collections.abc import Iterator
from pathlib import Path

from app.config import db_path

SCHEMA_FILE = Path(__file__).with_name("schema.sql")


def connect() -> sqlite3.Connection:
    """Mở kết nối mới và bật kiểm tra khoá ngoại."""
    path = db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    # FastAPI có thể chạy dependency và endpoint ở hai luồng khác nhau, nhưng không bao giờ cùng lúc.
    conn = sqlite3.connect(path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_schema(conn: sqlite3.Connection) -> None:
    """Tạo các bảng còn thiếu; chạy lại nhiều lần vẫn an toàn."""
    conn.executescript(SCHEMA_FILE.read_text(encoding="utf-8"))


def get_db() -> Iterator[sqlite3.Connection]:
    """Dependency của FastAPI: mỗi request một kết nối.

    Endpoint có ghi dữ liệu phải tự bọc trong `with db:` để dữ liệu được lưu xong
    trước khi trả lời, vì phần dọn dẹp ở đây chạy sau khi đã gửi phản hồi.
    """
    conn = connect()
    try:
        yield conn
    finally:
        conn.close()
