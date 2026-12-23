"""API danh sách bệnh nhân (kèm sự kiện để vẽ dòng thời gian) và chi tiết từng sự kiện."""

import json
import sqlite3
from collections import defaultdict
from datetime import date
from threading import Lock
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Path, status
from pydantic import BaseModel

from app.config import DATA_NOW
from app.security import CurrentUser, Db

router = APIRouter(prefix="/api", tags=["patients"])

# Số nguyên lớn nhất SQLite lưu được.
MAX_ID = 2**63 - 1

EventType = Literal["admission", "discharge", "physical", "mental"]


class Option(BaseModel):
    """Một lựa chọn trong ô lọc; `parent_id` là khu vực của nhóm/bệnh viện, hoặc nhóm của phòng khám."""

    id: int
    name: str
    parent_id: int | None = None


class Meta(BaseModel):
    """Thông tin chung: thời điểm của dữ liệu và danh mục cho các ô lọc."""

    data_now: str
    areas: list[Option]
    teams: list[Option]
    practices: list[Option]
    hospitals: list[Option]


class Stay(BaseModel):
    """Một đợt nằm viện."""

    id: int
    admitted_at: str
    discharged_at: str | None
    status: Literal["current", "closed", "missing_discharge"]


class PatientRow(BaseModel):
    """Một dòng trên dashboard. `events` là mảng [id, loại, thời điểm] để gói dữ liệu nhỏ gọn."""

    id: int
    code: str
    area_id: int
    team_id: int
    practice_id: int
    hospital_id: int
    service: str
    los: int
    stays: list[Stay]
    events: list[tuple[int, EventType, str]]


class PatientInfo(BaseModel):
    """Thông tin chung của bệnh nhân trong bảng chi tiết."""

    id: int
    code: str
    age: int
    sex: str
    condition: str
    comorbidities: list[str]
    allergies: list[str]
    practice: str
    team: str
    area: str


class StayInfo(BaseModel):
    """Nơi nằm và các con số tính từ lịch sử nằm viện, chỉ có ở sự kiện nhập và xuất viện."""

    hospital: str
    ward: str
    admitted_at: str
    discharged_at: str | None
    days: int | None
    # Chỉ dùng cho nhập viện
    previous_stay: Literal["none", "known", "missing_discharge"]
    days_since_discharge: int | None
    # Chỉ dùng cho xuất viện: lần chăm sóc đầu tiên trước khi nhập viện lại
    next_care_at: str | None


class EventDetail(BaseModel):
    """Toàn bộ nội dung của một sự kiện."""

    id: int
    type: EventType
    occurred_at: str
    staff: str
    details: dict
    patient: PatientInfo
    stay: StayInfo | None
    previous_id: int | None
    next_id: int | None


def days_between(start: str, end: str) -> int:
    """Số ngày theo lịch giữa hai thời điểm ISO."""
    return (date.fromisoformat(end[:10]) - date.fromisoformat(start[:10])).days


@router.get("/meta")
def read_meta(_: CurrentUser, db: Db) -> Meta:
    """Danh mục khu vực, nhóm, phòng khám, bệnh viện và "hôm nay" của dữ liệu."""

    def options(sql: str) -> list[Option]:
        """Đọc một danh mục."""
        return [Option(**dict(row)) for row in db.execute(sql)]

    return Meta(
        data_now=DATA_NOW.isoformat(timespec="minutes"),
        areas=options("SELECT id, name FROM areas ORDER BY id"),
        teams=options("SELECT id, name, area_id AS parent_id FROM teams ORDER BY id"),
        practices=options("SELECT id, name, team_id AS parent_id FROM practices ORDER BY id"),
        hospitals=options("SELECT id, name, area_id AS parent_id FROM hospitals ORDER BY id"),
    )


# Mỗi lúc chỉ một yêu cầu đọc danh sách. Nếu 8 người cùng mở dashboard, để các luồng chạy chen nhau thì
# ai cũng chờ khoảng 6 giây; xếp hàng thì mỗi lượt chỉ mất vài chục mili giây.
_list_lock = Lock()


@router.get("/patients")
def list_patients(_: CurrentUser, db: Db) -> list[PatientRow]:
    """Mọi bệnh nhân đang nằm viện cùng toàn bộ đợt nằm viện và sự kiện."""
    with _list_lock:
        return build_patient_rows(db)


def build_patient_rows(db: sqlite3.Connection) -> list[PatientRow]:
    """Đọc và gom dữ liệu của mọi bệnh nhân, mỗi người một dòng."""
    stays: dict[int, list[Stay]] = defaultdict(list)
    for row in db.execute(
        "SELECT patient_id, id, admitted_at, discharged_at, status FROM admissions ORDER BY admitted_at"
    ):
        stays[row["patient_id"]].append(
            Stay(
                id=row["id"],
                admitted_at=row["admitted_at"],
                discharged_at=row["discharged_at"],
                status=row["status"],
            )
        )
    # Gom sẵn mỗi bệnh nhân thành một dòng. Đọc từng sự kiện (hơn 30.000 dòng) buộc các luồng phải nhường
    # nhau liên tục, khiến vài người mở dashboard cùng lúc có thể phải chờ gần 5 giây.
    events = {
        row["patient_id"]: sorted(json.loads(row["events"]), key=lambda event: (event[2], event[0]))
        for row in db.execute(
            "SELECT patient_id, json_group_array(json_array(id, type, occurred_at)) AS events"
            " FROM events GROUP BY patient_id"
        )
    }

    patients = db.execute(
        "SELECT p.id, p.code, t.area_id, t.id AS team_id, p.practice_id, a.hospital_id, a.service, a.admitted_at"
        " FROM patients p JOIN practices pr ON pr.id = p.practice_id JOIN teams t ON t.id = pr.team_id"
        " JOIN admissions a ON a.patient_id = p.id AND a.status = 'current' ORDER BY p.id"
    )
    today = DATA_NOW.isoformat()
    return [
        PatientRow(
            **{key: value for key, value in dict(row).items() if key != "admitted_at"},
            los=days_between(row["admitted_at"], today),
            stays=stays[row["id"]],
            events=events[row["id"]],
        )
        for row in patients
    ]


def load_stay_info(db: sqlite3.Connection, event: sqlite3.Row) -> StayInfo | None:
    """Tính số ngày nằm, số ngày từ lần ra viện trước và chăm sóc nối tiếp cho sự kiện nhập/xuất viện."""
    if event["type"] not in ("admission", "discharge"):
        return None
    stay = db.execute(
        "SELECT a.*, h.name AS hospital FROM admissions a JOIN hospitals h ON h.id = a.hospital_id WHERE a.id = ?",
        (event["admission_id"],),
    ).fetchone()
    previous = db.execute(
        "SELECT discharged_at FROM admissions WHERE patient_id = ? AND admitted_at < ? ORDER BY admitted_at DESC LIMIT 1",
        (stay["patient_id"], stay["admitted_at"]),
    ).fetchone()
    next_care = None
    if stay["discharged_at"]:
        next_care = db.execute(
            "SELECT MIN(occurred_at) FROM events WHERE patient_id = :p AND type IN ('physical', 'mental')"
            " AND occurred_at > :out AND occurred_at < COALESCE("
            "  (SELECT MIN(admitted_at) FROM admissions WHERE patient_id = :p AND admitted_at > :out), '9999')",
            {"p": stay["patient_id"], "out": stay["discharged_at"]},
        ).fetchone()[0]
    end = stay["discharged_at"] or (DATA_NOW.isoformat() if stay["status"] == "current" else None)
    return StayInfo(
        hospital=stay["hospital"],
        ward=stay["ward"],
        admitted_at=stay["admitted_at"],
        discharged_at=stay["discharged_at"],
        days=days_between(stay["admitted_at"], end) if end else None,
        previous_stay="none"
        if previous is None
        else "known"
        if previous["discharged_at"]
        else "missing_discharge",
        days_since_discharge=(
            days_between(previous["discharged_at"], stay["admitted_at"])
            if previous and previous["discharged_at"]
            else None
        ),
        next_care_at=next_care,
    )


@router.get("/events/{event_id}")
def read_event(event_id: Annotated[int, Path(ge=1, le=MAX_ID)], _: CurrentUser, db: Db) -> EventDetail:
    """Chi tiết một sự kiện, kèm id sự kiện ngay trước và ngay sau của cùng bệnh nhân."""
    event = db.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone()
    if event is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Không tìm thấy sự kiện này.")
    patient = db.execute(
        "SELECT p.*, pr.name AS practice, t.name AS team, a.name AS area FROM patients p"
        " JOIN practices pr ON pr.id = p.practice_id JOIN teams t ON t.id = pr.team_id"
        " JOIN areas a ON a.id = t.area_id WHERE p.id = ?",
        (event["patient_id"],),
    ).fetchone()
    key = {"p": event["patient_id"], "t": event["occurred_at"], "id": event_id}
    previous = db.execute(
        "SELECT id FROM events WHERE patient_id = :p AND (occurred_at, id) < (:t, :id)"
        " ORDER BY occurred_at DESC, id DESC LIMIT 1",
        key,
    ).fetchone()
    following = db.execute(
        "SELECT id FROM events WHERE patient_id = :p AND (occurred_at, id) > (:t, :id)"
        " ORDER BY occurred_at, id LIMIT 1",
        key,
    ).fetchone()
    return EventDetail(
        id=event["id"],
        type=event["type"],
        occurred_at=event["occurred_at"],
        staff=event["staff"],
        details=json.loads(event["details"]),
        patient=PatientInfo(
            **{k: patient[k] for k in ("id", "code", "age", "sex", "condition", "practice", "team", "area")},
            comorbidities=json.loads(patient["comorbidities"]),
            allergies=json.loads(patient["allergies"]),
        ),
        stay=load_stay_info(db, event),
        previous_id=previous["id"] if previous else None,
        next_id=following["id"] if following else None,
    )
