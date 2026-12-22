"""Băm mật khẩu, tạo phiên đăng nhập và các dependency kiểm tra quyền."""

import hashlib
import secrets
import sqlite3
from datetime import UTC, datetime
from typing import Annotated

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from fastapi import Cookie, Depends, HTTPException, status

from app.config import SESSION_COOKIE, SESSION_LIFETIME
from app.db import get_db

MIN_PASSWORD_LENGTH = 8

_hasher = PasswordHasher()
# Dùng khi tên đăng nhập không tồn tại, để thời gian trả lời không tiết lộ tài khoản nào có thật.
_DUMMY_HASH = _hasher.hash(secrets.token_hex(16))

Db = Annotated[sqlite3.Connection, Depends(get_db)]


def now_text() -> str:
    """Giờ UTC hiện tại dạng chuỗi ISO; chỉ dùng cho tài khoản và phiên, không dùng cho dữ liệu bệnh nhân."""
    return datetime.now(UTC).isoformat(timespec="seconds")


def hash_password(password: str) -> str:
    """Băm mật khẩu bằng Argon2id."""
    return _hasher.hash(password)


def verify_password(password_hash: str | None, password: str) -> bool:
    """So mật khẩu với mã băm; `None` vẫn tốn thời gian như bình thường rồi trả về False."""
    try:
        return _hasher.verify(password_hash or _DUMMY_HASH, password) and password_hash is not None
    except (VerificationError, InvalidHashError):
        return False


def hash_token(token: str) -> str:
    """Băm token phiên trước khi lưu hoặc tra cứu."""
    return hashlib.sha256(token.encode()).hexdigest()


def create_session(db: sqlite3.Connection, user_id: int) -> str:
    """Tạo phiên mới, dọn các phiên đã hết hạn và trả về token gốc để đặt vào cookie."""
    token = secrets.token_urlsafe(32)
    now = datetime.now(UTC)
    db.execute("DELETE FROM sessions WHERE expires_at <= ?", (now.isoformat(timespec="seconds"),))
    db.execute(
        "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
        (
            hash_token(token),
            user_id,
            now.isoformat(timespec="seconds"),
            (now + SESSION_LIFETIME).isoformat(timespec="seconds"),
        ),
    )
    return token


def current_user(db: Db, token: Annotated[str | None, Cookie(alias=SESSION_COOKIE)] = None) -> sqlite3.Row:
    """Trả về tài khoản của phiên hiện tại; báo 401 nếu chưa đăng nhập, hết hạn hoặc bị khoá."""
    user = None
    if token:
        user = db.execute(
            "SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id"
            " WHERE s.token_hash = ? AND s.expires_at > ? AND u.is_active = 1",
            (hash_token(token), now_text()),
        ).fetchone()
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Bạn cần đăng nhập để tiếp tục.")
    return user


CurrentUser = Annotated[sqlite3.Row, Depends(current_user)]


def require_admin(user: CurrentUser) -> sqlite3.Row:
    """Chỉ cho quản trị viên đi tiếp."""
    if user["role"] != "admin":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Chỉ quản trị viên được dùng chức năng này.")
    return user


AdminUser = Annotated[sqlite3.Row, Depends(require_admin)]
