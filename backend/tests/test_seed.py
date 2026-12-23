"""Kiểm tra dữ liệu giả lập: hợp lệ, lặp lại được, có đủ ca khó và đúng ba ca theo slide."""

import json
from collections import Counter
from contextlib import closing
from datetime import date
from itertools import pairwise

from app.config import DATA_NOW
from app.db import connect, init_schema
from app.seed.conditions import ALLERGY_AVOID, CONDITIONS
from app.seed.generator import seed_database

TODAY = DATA_NOW.date()
WINDOW_START = "2016-02-19"


def day(text: str) -> date:
    """Lấy phần ngày của chuỗi thời điểm."""
    return date.fromisoformat(text[:10])


def dump(conn) -> list:
    """Chụp toàn bộ dữ liệu y tế để so sánh."""
    tables = ("areas", "teams", "practices", "hospitals", "patients", "admissions", "events")
    return [[tuple(row) for row in conn.execute(f"SELECT * FROM {t} ORDER BY id")] for t in tables]


def test_same_seed_gives_identical_data(db, tmp_path, monkeypatch):
    """Sinh ở file mới, hay sinh lại trên file cũ, đều cho kết quả y hệt."""
    before = dump(db)
    monkeypatch.setenv("PCT_DB_PATH", str(tmp_path / "other.db"))
    with closing(connect()) as other:
        init_schema(other)
        seed_database(other)
        assert dump(other) == before
    seed_database(db)
    assert dump(db) == before


def test_reseed_keeps_accounts(db):
    """Sinh lại dữ liệu không làm mất tài khoản."""
    seed_database(db)
    assert db.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 3


def test_every_patient_is_in_hospital_with_a_year_of_history(db):
    """500 bệnh nhân, ai cũng đang nằm viện, có hơn 12 tháng lịch sử, không có sự kiện tương lai."""
    rows = db.execute(
        "SELECT MIN(occurred_at) AS first, MAX(occurred_at) AS last FROM events GROUP BY patient_id"
    ).fetchall()
    assert len(rows) == 500
    assert all(day(r["first"]) <= date(2015, 7, 19) for r in rows)
    assert max(r["last"] for r in rows) < DATA_NOW.isoformat()
    assert db.execute("SELECT COUNT(*) FROM admissions WHERE status = 'current'").fetchone()[0] == 500


def test_ict_filter_widens_and_finally_shows_everyone(db):
    """Mốc 30 < 60 < 90 ngày, và ở mốc 90 ngày thấy đủ 500 người."""
    last = db.execute(
        "SELECT MAX(occurred_at) FROM events WHERE type IN ('physical', 'mental') GROUP BY patient_id"
    ).fetchall()
    counts = [sum((TODAY - day(r[0])).days <= n for r in last) for n in (30, 60, 90)]
    assert counts[0] < counts[1] < counts[2] == 500


def test_stays_never_overlap(db):
    """Xuất viện luôn sau nhập viện, đợt sau luôn bắt đầu sau khi đợt trước kết thúc."""
    previous = None
    for row in db.execute("SELECT * FROM admissions ORDER BY patient_id, admitted_at"):
        if previous and previous["patient_id"] == row["patient_id"]:
            assert previous["status"] != "current"
            assert row["admitted_at"] > (previous["discharged_at"] or previous["admitted_at"])
        if row["discharged_at"]:
            assert row["discharged_at"] > row["admitted_at"]
        previous = row


def test_events_match_stays(db):
    """Sự kiện nhập/xuất trùng giờ với đợt nằm viện; chăm sóc nội trú nằm trong đúng đợt."""
    rows = db.execute(
        "SELECT e.type, e.occurred_at AS t, a.* FROM events e JOIN admissions a ON a.id = e.admission_id"
    ).fetchall()
    for r in rows:
        if r["type"] == "admission":
            assert r["t"] == r["admitted_at"]
        elif r["type"] == "discharge":
            assert r["t"] == r["discharged_at"]
        else:
            assert r["admitted_at"] <= r["t"] <= (r["discharged_at"] or DATA_NOW.isoformat())
    types = Counter(r["type"] for r in rows)
    assert types["admission"] == db.execute("SELECT COUNT(*) FROM admissions").fetchone()[0]


def test_hard_cases_exist(db):
    """Có đủ các ca khó mà giao diện phải xử lý."""
    assert db.execute("SELECT 1 FROM admissions WHERE date(admitted_at) = date(discharged_at)").fetchone(), (
        "nhập và xuất cùng ngày"
    )
    assert db.execute(
        "SELECT 1 FROM admissions a JOIN admissions b ON a.patient_id = b.patient_id AND a.id <> b.id"
        " WHERE date(a.discharged_at) = date(b.admitted_at)"
    ).fetchone(), "xuất rồi tái nhập cùng ngày"
    most = db.execute(
        "SELECT COUNT(*) AS n FROM admissions WHERE admitted_at >= ? GROUP BY patient_id ORDER BY n DESC",
        (WINDOW_START,),
    ).fetchone()["n"]
    assert most == 6, "nhập viện 6 lần trong 5 tháng"
    assert db.execute(
        "SELECT 1 FROM events GROUP BY patient_id, date(occurred_at) HAVING COUNT(*) >= 3"
    ).fetchone(), "từ 3 sự kiện một ngày"
    assert db.execute(
        "SELECT 1 FROM events WHERE type = 'physical' AND occurred_at >= ? GROUP BY patient_id"
        " HAVING COUNT(DISTINCT date(occurred_at)) >= 90",
        (WINDOW_START,),
    ).fetchone(), "chăm sóc hằng ngày"


def care_between(db, patient: int, kind: str, start: str, end: str) -> int:
    """Đếm số lần chăm sóc một loại trong khoảng thời gian."""
    return db.execute(
        "SELECT COUNT(*) FROM events WHERE patient_id = ? AND type = ? AND occurred_at > ? AND occurred_at < ?",
        (patient, kind, start, end),
    ).fetchone()[0]


def test_slide_patients(db):
    """Patient 64, 103, 191 đúng ngày và số lần chăm sóc như slide 17 và 19."""

    def stays(patient):
        """Các đợt nằm viện dạng (ngày vào, ngày ra)."""
        rows = db.execute("SELECT * FROM admissions WHERE patient_id = ? ORDER BY admitted_at", (patient,))
        return [(r["admitted_at"][5:10], r["discharged_at"] and r["discharged_at"][5:10]) for r in rows]

    assert stays(64) == [("04-13", "05-04"), ("07-18", None)]
    assert stays(103) == [
        ("03-27", "04-06"),
        ("04-09", None),
        ("04-26", "05-03"),
        ("06-07", "06-13"),
        ("07-18", None),
    ]
    assert stays(191) == [("06-11", "07-11"), ("07-18", None)]
    assert care_between(db, 64, "physical", WINDOW_START, "2016-04-13T18:20") == 22
    assert care_between(db, 64, "physical", "2016-05-04T11:00", "2016-07-18T09:45") == 73
    assert care_between(db, 191, "physical", WINDOW_START, "2016-06-11T16:15") == 10
    assert care_between(db, 191, "mental", "2016-06-11T16:15", "2016-07-11T11:30") == 3
    assert care_between(db, 191, "physical", "2016-07-11T11:30", "2016-07-18T14:10") == 0


def test_medical_content_matches_condition(db):
    """Chẩn đoán thuộc đúng nhóm bệnh và không kê thuốc mà bệnh nhân dị ứng."""
    conditions = {c.name: c for c in CONDITIONS}
    seen = set()
    for r in db.execute(
        "SELECT e.type, e.details, p.condition, p.allergies FROM events e JOIN patients p ON p.id = e.patient_id"
        " WHERE e.type IN ('admission', 'discharge')"
    ):
        details, condition = json.loads(r["details"]), conditions[r["condition"]]
        seen.add(condition.name)
        if r["type"] == "admission":
            episode = next(e for e in condition.episodes if e.diagnosis == details["diagnosis"])
            assert set(details["symptoms"]) <= set(episode.symptoms)
            assert episode.vitals.spo2[0] <= details["vitals"]["spo2"] <= episode.vitals.spo2[1]
        else:
            assert details["diagnosis"] in {e.discharge_diagnosis for e in condition.episodes}
            assert details["medicines"]
            for allergy in json.loads(r["allergies"]):
                assert not [
                    m for m in details["medicines"] if m.startswith(ALLERGY_AVOID[allergy] or ("\0",))
                ]
    assert seen == set(conditions)


def test_next_visit_matches_history(db):
    """Patient 64 được chăm sóc hằng ngày thì lịch hẹn cũng phải là ngày kế tiếp."""
    rows = db.execute(
        "SELECT occurred_at, details FROM events WHERE patient_id = 64 AND type = 'physical'"
        " AND occurred_at >= '2016-05-05' ORDER BY occurred_at"
    ).fetchall()
    for current, following in pairwise(rows):
        assert json.loads(current["details"])["next_visit"] == following["occurred_at"][:10]
