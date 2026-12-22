"""API đăng nhập, đăng xuất và thông tin tài khoản đang dùng."""

import sqlite3
from typing import Annotated, Literal

from fastapi import APIRouter, Cookie, HTTPException, Response, status
from pydantic import BaseModel, Field

from app.config import COOKIE_SECURE, SESSION_COOKIE, SESSION_LIFETIME
from app.security import CurrentUser, Db, create_session, hash_token, now_text, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])


class LoginRequest(BaseModel):
    """Dữ liệu đăng nhập."""

    username: str = Field(max_length=50)
    password: str = Field(max_length=200)


class Me(BaseModel):
    """Thông tin tài khoản đang đăng nhập."""

    id: int
    username: str
    display_name: str
    role: Literal["admin", "clinician"]


def to_me(user: sqlite3.Row) -> Me:
    """Chỉ lấy các trường an toàn của tài khoản, không bao giờ trả mã băm mật khẩu."""
    return Me(id=user["id"], username=user["username"], display_name=user["display_name"], role=user["role"])


@router.post("/login")
def login(body: LoginRequest, response: Response, db: Db) -> Me:
    """Kiểm tra mật khẩu, tạo phiên và đặt cookie httpOnly."""
    user = db.execute("SELECT * FROM users WHERE username = ?", (body.username.strip(),)).fetchone()
    if not verify_password(user["password_hash"] if user else None, body.password):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Tên đăng nhập hoặc mật khẩu không đúng.")
    if not user["is_active"]:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Tài khoản đã bị khoá. Hãy liên hệ quản trị viên.")
    with db:
        token = create_session(db, user["id"])
        db.execute("UPDATE users SET last_login_at = ? WHERE id = ?", (now_text(), user["id"]))
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=int(SESSION_LIFETIME.total_seconds()),
        httponly=True,
        samesite="lax",
        secure=COOKIE_SECURE,
    )
    return to_me(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    response: Response, db: Db, token: Annotated[str | None, Cookie(alias=SESSION_COOKIE)] = None
) -> None:
    """Xoá phiên hiện tại; gọi khi chưa đăng nhập cũng không lỗi."""
    if token:
        with db:
            db.execute("DELETE FROM sessions WHERE token_hash = ?", (hash_token(token),))
    response.delete_cookie(SESSION_COOKIE)


@router.get("/me")
def me(user: CurrentUser) -> Me:
    """Trả về tài khoản đang đăng nhập."""
    return to_me(user)
