"""API màn hình quản trị: xem, tạo, sửa, khoá và xoá tài khoản."""

import sqlite3
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, status
from pydantic import AfterValidator, BaseModel, Field

from app.accounts import UsernameTaken, create_user, end_sessions, set_password
from app.security import MIN_PASSWORD_LENGTH, AdminUser, Db

router = APIRouter(prefix="/api/admin/users", tags=["admin"])

Role = Literal["admin", "clinician"]


def not_blank(value: str) -> str:
    """Bỏ khoảng trắng hai đầu và từ chối chuỗi rỗng."""
    value = value.strip()
    if not value:
        raise ValueError("Không được để trống")
    return value


DisplayName = Annotated[str, Field(max_length=100), AfterValidator(not_blank)]
Password = Annotated[str, Field(min_length=MIN_PASSWORD_LENGTH, max_length=200)]


class UserOut(BaseModel):
    """Một dòng trong bảng tài khoản."""

    id: int
    username: str
    display_name: str
    role: Role
    is_active: bool
    created_at: str
    last_login_at: str | None


class UserCreate(BaseModel):
    """Dữ liệu tạo tài khoản."""

    username: str = Field(pattern=r"^[A-Za-z0-9._-]{3,50}$")
    display_name: DisplayName
    password: Password
    role: Role = "clinician"


class UserUpdate(BaseModel):
    """Các trường có thể sửa; không gửi thì giữ nguyên."""

    display_name: DisplayName | None = None
    role: Role | None = None
    is_active: bool | None = None
    password: Password | None = None


def fetch_user(db: sqlite3.Connection, user_id: int) -> UserOut:
    """Đọc một tài khoản, báo 404 nếu không có."""
    row = db.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Không tìm thấy tài khoản.")
    return UserOut(**{k: row[k] for k in UserOut.model_fields})


@router.get("")
def list_users(_: AdminUser, db: Db) -> list[UserOut]:
    """Danh sách mọi tài khoản."""
    rows = db.execute("SELECT * FROM users ORDER BY role, username")
    return [UserOut(**{k: row[k] for k in UserOut.model_fields}) for row in rows]


@router.post("", status_code=status.HTTP_201_CREATED)
def add_user(body: UserCreate, _: AdminUser, db: Db) -> UserOut:
    """Tạo tài khoản mới."""
    try:
        with db:
            user_id = create_user(db, body.username, body.display_name, body.password, body.role)
    except UsernameTaken as error:
        raise HTTPException(status.HTTP_409_CONFLICT, "Tên đăng nhập này đã có người dùng.") from error
    return fetch_user(db, user_id)


@router.patch("/{user_id}")
def edit_user(user_id: int, body: UserUpdate, admin: AdminUser, db: Db) -> UserOut:
    """Sửa tên, vai trò, trạng thái khoá hoặc đặt lại mật khẩu.

    Quản trị viên không tự khoá hay tự hạ quyền mình được, nên hệ thống luôn còn ít nhất một quản trị viên.
    """
    user = fetch_user(db, user_id)
    if user_id == admin["id"] and (body.is_active is False or body.role == "clinician"):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Bạn không thể tự khoá hoặc tự hạ quyền của mình.")
    with db:
        db.execute(
            "UPDATE users SET display_name = ?, role = ?, is_active = ? WHERE id = ?",
            (
                body.display_name or user.display_name,
                body.role or user.role,
                user.is_active if body.is_active is None else body.is_active,
                user_id,
            ),
        )
        if body.password:
            set_password(db, user_id, body.password)
        elif body.is_active is False:
            end_sessions(db, user_id)
    return fetch_user(db, user_id)


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_user(user_id: int, admin: AdminUser, db: Db) -> None:
    """Xoá hẳn tài khoản cùng phiên và cài đặt của tài khoản đó."""
    fetch_user(db, user_id)
    if user_id == admin["id"]:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Bạn không thể tự xoá tài khoản của mình.")
    with db:
        db.execute("DELETE FROM users WHERE id = ?", (user_id,))
