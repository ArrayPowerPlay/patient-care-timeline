"""Các thao tác với tài khoản, dùng chung cho màn hình quản trị và dòng lệnh."""

import secrets
import sqlite3

from app.security import hash_password, now_text


class UsernameTaken(Exception):
    """Tên đăng nhập đã có người dùng."""


def generate_password() -> str:
    """Tạo mật khẩu ngẫu nhiên đủ mạnh."""
    return secrets.token_urlsafe(9)


def create_user(db: sqlite3.Connection, username: str, display_name: str, password: str, role: str) -> int:
    """Tạo tài khoản mới và trả về id; báo `UsernameTaken` nếu trùng tên."""
    try:
        cursor = db.execute(
            "INSERT INTO users (username, display_name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)",
            (username, display_name, hash_password(password), role, now_text()),
        )
    except sqlite3.IntegrityError as error:
        if "users.username" in str(error):
            raise UsernameTaken(username) from error
        raise
    return cursor.lastrowid


def set_password(db: sqlite3.Connection, user_id: int, password: str) -> None:
    """Đổi mật khẩu và đăng xuất tài khoản đó khỏi mọi nơi."""
    db.execute("UPDATE users SET password_hash = ? WHERE id = ?", (hash_password(password), user_id))
    end_sessions(db, user_id)


def end_sessions(db: sqlite3.Connection, user_id: int) -> None:
    """Xoá mọi phiên đang mở của một tài khoản."""
    db.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))
