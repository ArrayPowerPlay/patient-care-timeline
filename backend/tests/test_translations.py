"""Kiểm tra mọi chữ tiếng Việt mà backend gửi ra đều có bản tiếng Anh ở frontend."""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ENGLISH = json.loads((ROOT / "frontend/src/i18n/en-data.json").read_text(encoding="utf-8"))
# Thuốc và chất gây dị ứng viết giống nhau ở cả hai thứ tiếng thì không cần dịch.
SAME_IN_BOTH = re.compile(r"[A-Za-z][A-Za-z -]*( \d+ (mg|g|mcg)| 40%)?")


def collect(value) -> set[str]:
    """Gom mọi chuỗi trong một cấu trúc JSON."""
    if isinstance(value, str):
        return {value}
    if isinstance(value, dict):
        value = list(value.values())
    return set().union(*map(collect, value)) if isinstance(value, list) else set()


def test_all_medical_content_has_english(db):
    """Tên khu vực, khoa, bệnh, triệu chứng, thuốc, ghi chú… trong cơ sở dữ liệu đều dịch được."""
    texts: set[str] = set()
    for column, table in (
        ("name", "areas"),
        ("name", "teams"),
        ("name", "practices"),
        ("name", "hospitals"),
        ("ward", "admissions"),
        ("service", "admissions"),
        ("sex", "patients"),
        ("condition", "patients"),
    ):
        texts |= {row[0] for row in db.execute(f"SELECT DISTINCT {column} FROM {table}")}
    same_allowed: set[str] = set()
    for row in db.execute("SELECT allergies, comorbidities FROM patients"):
        same_allowed |= collect(json.loads(row["allergies"]))
        texts |= collect(json.loads(row["comorbidities"]))
    for row in db.execute("SELECT details FROM events"):
        details = json.loads(row["details"])
        same_allowed |= collect(details.pop("medicines", []))
        for key in ("vitals", "next_visit", "follow_up"):
            details.pop(key, None)
        texts |= collect(details)
    texts |= {text for text in same_allowed if not SAME_IN_BOTH.fullmatch(text)}
    assert sorted(texts - ENGLISH.keys()) == []


def test_all_error_messages_have_english():
    """Mọi thông báo lỗi viết trong mã backend đều dịch được."""
    messages: set[str] = set()
    for path in (ROOT / "backend/app").rglob("*.py"):
        messages |= set(re.findall(r'HTTPException\([^"]*"([^"]+)"', path.read_text(encoding="utf-8")))
    assert len(messages) >= 9
    assert sorted(messages - ENGLISH.keys()) == []
