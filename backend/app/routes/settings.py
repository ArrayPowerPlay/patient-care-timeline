"""API đọc và lưu cài đặt riêng của từng tài khoản."""

import sqlite3
from typing import Any, Literal

from fastapi import APIRouter
from pydantic import BaseModel, Field, model_validator

from app.security import CurrentUser, Db

router = APIRouter(prefix="/api/settings", tags=["settings"])


class Filters(BaseModel):
    """Bộ lọc; giá trị rỗng (None) nghĩa là "Tất cả"."""

    area_id: int | None = None
    team_id: int | None = None
    practice_id: int | None = None
    hospital_id: int | None = None
    admitted_within: int = Field(default=1, ge=1, le=90)
    ict_days: Literal[30, 60, 90] = 30
    min_admissions: int | None = Field(default=None, ge=1, le=99)

    @model_validator(mode="before")
    @classmethod
    def convert_frequent_only(cls, data: Any) -> Any:
        """Bộ lọc lưu từ bản cũ dùng ô tick "Từ 3 lần nhập viện"; đổi sang số lần tối thiểu là 3."""
        if isinstance(data, dict) and data.get("frequent_only") and "min_admissions" not in data:
            return {**data, "min_admissions": 3}
        return data


class Settings(BaseModel):
    """Toàn bộ cài đặt của một tài khoản."""

    filters: Filters = Field(default_factory=Filters)
    priority: Literal["admissions", "los"] = "admissions"
    window_months: Literal[5, 12] = 5


class SettingsPatch(BaseModel):
    """Phần cài đặt cần đổi; trường nào không gửi thì giữ nguyên."""

    filters: Filters | None = None
    priority: Literal["admissions", "los"] | None = None
    window_months: Literal[5, 12] | None = None


def load_settings(db: sqlite3.Connection, user_id: int) -> Settings:
    """Đọc cài đặt đã lưu, hoặc trả về mặc định nếu tài khoản chưa lưu lần nào."""
    row = db.execute("SELECT * FROM user_settings WHERE user_id = ?", (user_id,)).fetchone()
    if row is None:
        return Settings()
    return Settings(
        filters=Filters.model_validate_json(row["filters"]),
        priority=row["priority"],
        window_months=row["window_months"],
    )


@router.get("")
def read_settings(user: CurrentUser, db: Db) -> Settings:
    """Cài đặt của tài khoản đang đăng nhập."""
    return load_settings(db, user["id"])


@router.patch("")
def update_settings(patch: SettingsPatch, user: CurrentUser, db: Db) -> Settings:
    """Lưu các cài đặt được gửi lên."""
    with db:
        db.execute("BEGIN IMMEDIATE")  # khoá ghi để hai lần lưu sát nhau không đè mất nhau
        current = load_settings(db, user["id"])
        merged = Settings(
            filters=patch.filters or current.filters,
            priority=patch.priority or current.priority,
            window_months=patch.window_months or current.window_months,
        )
        db.execute(
            "INSERT INTO user_settings (user_id, filters, priority, window_months) VALUES (?, ?, ?, ?)"
            " ON CONFLICT (user_id) DO UPDATE SET filters = excluded.filters,"
            " priority = excluded.priority, window_months = excluded.window_months",
            (user["id"], merged.filters.model_dump_json(), merged.priority, merged.window_months),
        )
    return merged
