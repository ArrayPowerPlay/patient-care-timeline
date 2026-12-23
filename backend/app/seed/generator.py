"""Sinh 500 bệnh nhân giả lập từ một seed cố định.

Cách làm: mỗi bệnh nhân được dựng một "kế hoạch" gồm các đợt nằm viện và các lần chăm sóc,
sau đó mới sinh nội dung y khoa khớp với bệnh rồi ghi vào cơ sở dữ liệu.
Ba bệnh nhân 64, 103, 191 có kế hoạch viết tay theo slide 17 và 19.
"""

import json
import random
import sqlite3
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta

from app.config import DATA_NOW, SEED
from app.seed.conditions import (
    ALLERGY_AVOID,
    CONDITIONS,
    DISCHARGE_PLACES,
    MENTAL_PLANS,
    Condition,
    Episode,
    Vitals,
)

FIRST_COUNT = 200  # nhóm ban đầu, mã trong khoảng 1-250
EXTRA_COUNT = 300  # nhóm bổ sung, mã trong khoảng 251-625
SERVICE = "Nhập viện - BV đa khoa"
TODAY = DATA_NOW.date()
NEXT_VISIT_LIMIT = 30  # số ngày tối đa để coi lần khám sau là đúng lịch hẹn

# Các mã bệnh nhân có trong hình của sách, luôn được giữ lại trong danh sách.
BOOK_NUMBERS = (19, 95, 64, 205, 103, 193, 191, 180, 181, 139, 63, 25, 82, 152, 228, 245, 27, 48, 24, 190)

AREAS = ("Khu vực Tây", "Khu vực Đông", "Khu vực Nam", "Khu vực Bắc")
AREA_WEIGHTS = (4, 3, 2, 2)
PRACTICE_NAMES = (
    "An Bình",
    "Hoa Sen",
    "Minh Tâm",
    "Phúc Lộc",
    "Mai Vàng",
    "Đồng Xanh",
    "Ánh Dương",
    "Hồng Phát",
    "Tâm Đức",
    "Hướng Dương",
    "Bình Minh",
    "Việt Hoa",
    "Sao Mai",
    "Phương Nam",
    "Cây Bàng",
    "Suối Mát",
)

SURNAMES = ("Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Vũ", "Đặng", "Bùi", "Đỗ", "Ngô")
GIVEN_NAMES = (
    "Minh Anh",
    "Thu Hà",
    "Quốc Bảo",
    "Ngọc Lan",
    "Đức Thịnh",
    "Hải Yến",
    "Tuấn Kiệt",
    "Thanh Mai",
    "Hữu Phước",
    "Bích Ngọc",
    "Gia Hưng",
    "Khánh Linh",
)


@dataclass
class Stay:
    """Một đợt nằm viện trong kế hoạch. `end` rỗng nghĩa là đang nằm hoặc thiếu ngày ra."""

    start: datetime
    end: datetime | None = None
    missing_discharge: bool = False


@dataclass
class Plan:
    """Kế hoạch lịch sử của một bệnh nhân: các đợt nằm viện và các lần chăm sóc (loại, thời điểm)."""

    stays: list[Stay] = field(default_factory=list)
    care: list[tuple[str, datetime]] = field(default_factory=list)


def at(day: date, hour: int, minute: int = 0) -> datetime:
    """Ghép ngày với giờ phút."""
    return datetime(day.year, day.month, day.day, hour, minute)


def visit_time(rng: random.Random, day: date) -> datetime:
    """Chọn một giờ thăm khám trong giờ hành chính."""
    return at(day, rng.randint(8, 16), rng.choice((0, 10, 15, 20, 30, 40, 45, 50)))


# ---------- Kế hoạch cho ba bệnh nhân theo slide ----------


def old_care(rng: random.Random, first: date, last: date, step: int, kind: str = "physical") -> list:
    """Chăm sóc rải rác trước khung 5 tháng, để bệnh nhân có đủ 12 tháng lịch sử."""
    days = range(0, (last - first).days + 1, step)
    return [(kind, visit_time(rng, first + timedelta(days=d))) for d in days]


def plan_patient_64(rng: random.Random) -> Plan:
    """Patient 64: 22 lần chăm sóc hằng ngày, nằm viện 21 ngày, rồi 73 lần chăm sóc."""
    care = old_care(rng, date(2015, 6, 15), date(2016, 1, 20), 9)
    care += [("physical", visit_time(rng, date(2016, 3, 22) + timedelta(days=d))) for d in range(22)]
    care += [("physical", visit_time(rng, date(2016, 5, 5) + timedelta(days=d))) for d in range(73)]
    return Plan(
        [
            Stay(at(date(2016, 4, 13), 18, 20), at(date(2016, 5, 4), 11, 0)),
            Stay(at(date(2016, 7, 18), 9, 45)),
        ],
        care,
    )


def plan_patient_103(rng: random.Random) -> Plan:
    """Patient 103: năm lần nhập viện, trong đó đợt thứ hai thiếu ngày xuất viện."""
    days = [(4, d) for d in (7, 8, 11, 12, 15, 18, 19, 21, 25)]
    days += [(5, d) for d in (5, 6, 7, 9, 10, 11, 12, 13, 16, 17, 19, 21, 23, 24, 27, 30, 31)]
    days += [(6, d) for d in (1, 2, 28, 29, 30)] + [(7, d) for d in (1, 7, 14)]
    care = old_care(rng, date(2015, 6, 22), date(2016, 1, 25), 21)
    care += [("physical", visit_time(rng, date(2016, m, d))) for m, d in days]
    stays = [
        Stay(at(date(2016, 3, 27), 21, 10), at(date(2016, 4, 6), 14, 0)),
        Stay(at(date(2016, 4, 9), 6, 40), missing_discharge=True),
        Stay(at(date(2016, 4, 26), 19, 5), at(date(2016, 5, 3), 15, 30)),
        Stay(at(date(2016, 6, 7), 13, 25), at(date(2016, 6, 13), 10, 45)),
        Stay(at(date(2016, 7, 18), 11, 30)),
    ]
    return Plan(stays, care)


def plan_patient_191(rng: random.Random) -> Plan:
    """Patient 191: 10 lần thể chất, 3 lần tâm thần trong viện, 0 lần sau khi ra viện."""
    days = [(4, 26), (4, 29), (5, 6), (5, 10), (5, 13), (5, 17), (5, 24), (5, 27), (5, 31), (6, 3)]
    care = old_care(rng, date(2015, 7, 1), date(2016, 2, 5), 24)
    care += [("physical", visit_time(rng, date(2016, m, d))) for m, d in days]
    care += [("mental", visit_time(rng, date(2016, 6, d))) for d in (28, 29, 30)]
    return Plan(
        [
            Stay(at(date(2016, 6, 11), 16, 15), at(date(2016, 7, 11), 11, 30)),
            Stay(at(date(2016, 7, 18), 14, 10)),
        ],
        care,
    )


SLIDE_PLANS = {64: plan_patient_64, 103: plan_patient_103, 191: plan_patient_191}

# Các ca khó cố ý đưa vào để kiểm tra giao diện (mã bệnh nhân -> kiểu ca).
HARD_CASES = {
    27: "daily",
    63: "daily",
    48: "same_day_stay",
    82: "same_day_return",
    24: "many_admissions",
    139: "many_admissions",
    181: "same_day_stay",
    190: "same_day_return",
    228: "many_admissions",
    245: "six_admissions",
    95: "busy_days",
}


# ---------- Kế hoạch ngẫu nhiên ----------


def random_stays(rng: random.Random, case: str | None) -> list[Stay]:
    """Dựng các đợt nằm viện từ hiện tại lùi về quá khứ nên không bao giờ chồng nhau."""
    los = 1 if rng.random() < 0.09 else min(80, 2 + int(rng.expovariate(1 / 17)))
    if case in ("same_day_stay", "same_day_return", "many_admissions", "six_admissions"):
        los = min(los, 28)
    current = Stay(at(TODAY - timedelta(days=los), rng.randint(0, 23), rng.choice((5, 15, 25, 35, 50))))
    if case == "same_day_return":
        current.start = at(current.start.date(), rng.randint(18, 22), 15)
    stays = [current]

    if case == "six_admissions":
        previous = 5
    elif case == "many_admissions":
        previous = rng.choice((4, 5))
    else:
        previous = rng.choices((0, 1, 2, 3, 4), (26, 34, 22, 12, 6))[0]
        if case in ("same_day_stay", "same_day_return"):
            previous = max(previous, 1)

    next_start = current.start
    for index in range(previous):
        if case in ("many_admissions", "six_admissions"):
            gap, length = rng.randint(5, 16), rng.randint(2, 8)
        else:
            gap, length = rng.randint(4, 110), min(45, 1 + int(rng.expovariate(1 / 8)))
        if index == 0 and case == "same_day_return":
            end = at(next_start.date(), rng.randint(10, 13), 30)
        else:
            end = at(
                next_start.date() - timedelta(days=gap), rng.randint(10, 17), rng.choice((0, 15, 30, 45))
            )
        start = at(end.date() - timedelta(days=length), rng.randint(0, 23), rng.choice((5, 20, 40, 55)))
        if index == 0 and case == "same_day_stay":
            start = at(end.date(), end.hour - rng.randint(3, 8), 10)
        if start.date() < TODAY - timedelta(days=385):
            break
        stays.append(Stay(start, end))
        next_start = start
    return stays[::-1]


def is_inside(stays: list[Stay], moment: datetime) -> bool:
    """Cho biết một thời điểm có nằm trong đợt nằm viện nào không."""
    return any(s.start <= moment <= (s.end or DATA_NOW) for s in stays if not s.missing_discharge)


def random_care(rng: random.Random, condition: Condition, stays: list[Stay], case: str | None) -> list:
    """Sinh các lần chăm sóc: ngoài viện theo nhịp riêng của từng người, trong viện thưa hơn."""
    step = 1 if case == "daily" else rng.choices((2, 4, 7, 14, 30), (12, 24, 32, 22, 10))[0]
    care: list[tuple[str, datetime]] = []
    day = TODAY - timedelta(days=rng.randint(368, 392))
    # Có quãng tạm ngưng chăm sóc để tạo ra các đợt "0 lần" sau khi ra viện.
    skipped = {i for i in range(len(stays)) if rng.random() < 0.3}
    while day < TODAY:
        moment = visit_time(rng, day)
        inside = is_inside(stays, moment)
        after_stay = max((i for i, s in enumerate(stays) if s.end and s.end < moment), default=None)
        paused = after_stay in skipped and case != "daily" and (moment - stays[after_stay].end).days < 30
        keep = rng.random() < (0.35 if inside else 0.9) and not (paused and not inside)
        if keep or case == "daily" and not inside:
            kind = "mental" if rng.random() < condition.mental_share else "physical"
            care.append((kind, moment))
            extra = 0.5 if case == "busy_days" else 0.03
            if rng.random() < extra:
                other = "physical" if kind == "mental" else "mental"
                care.append((other, moment + timedelta(minutes=rng.choice((55, 85, 125)))))
        day += timedelta(days=1 if step == 1 else max(1, step + rng.randint(-step // 3, step // 3 + 1)))
    care = [(k, t) for k, t in care if t < DATA_NOW]
    return apply_recency(rng, condition, care, always_recent=case is not None)


def apply_recency(rng: random.Random, condition: Condition, care: list, always_recent: bool) -> list:
    """Cho một phần bệnh nhân ngưng chăm sóc 31-60 hoặc 61-90 ngày để bộ lọc ICT 30/60/90 có tác dụng.

    Đồng thời bảo đảm ai cũng được chăm sóc trong 90 ngày qua (nếu không sẽ không bao giờ hiện lên).
    `always_recent` dành cho các ca khó, để chúng luôn hiện ở bộ lọc mặc định.
    """
    low, high = rng.choices(((1, 30), (31, 60), (61, 90)), (70, 16, 14))[0]
    if always_recent:
        low, high = 1, 30
    care = [(k, t) for k, t in care if (TODAY - t.date()).days >= low]
    if not any((TODAY - t.date()).days <= high for _, t in care):
        kind = "mental" if rng.random() < condition.mental_share else "physical"
        care.append((kind, visit_time(rng, TODAY - timedelta(days=rng.randint(low, high)))))
    # Bảo đảm có ít nhất một sự kiện từ hơn 12 tháng trước.
    if not any((TODAY - t.date()).days >= 366 for _, t in care):
        care.append(("physical", visit_time(rng, TODAY - timedelta(days=rng.randint(368, 392)))))
    return care


# ---------- Nội dung y khoa ----------


def make_vitals(rng: random.Random, v: Vitals) -> dict:
    """Bốc một bộ sinh hiệu trong khoảng cho trước."""
    return {
        "temp": round(rng.uniform(*v.temp), 1),
        "pulse": rng.randint(*map(int, v.pulse)),
        "blood_pressure": f"{rng.randint(*map(int, v.systolic))}/{rng.randint(*map(int, v.diastolic))}",
        "resp": rng.randint(*map(int, v.resp)),
        "spo2": rng.randint(*map(int, v.spo2)),
        "glucose": round(rng.uniform(*v.glucose), 1),
    }


def staff(rng: random.Random, title: str) -> str:
    """Tạo tên người phụ trách kèm chức danh."""
    return f"{title} {rng.choice(SURNAMES)} {rng.choice(GIVEN_NAMES)}"


def safe_medicines(episode: Episode, allergies: list[str]) -> list[str]:
    """Bỏ các thuốc mà bệnh nhân dị ứng khỏi đơn ra viện."""
    avoid = [name for a in allergies for name in ALLERGY_AVOID[a]]
    return [m for m in episode.medicines if not any(m.startswith(name) for name in avoid)]


def admission_details(rng: random.Random, episode: Episode) -> dict:
    """Nội dung bảng chi tiết của sự kiện nhập viện."""
    count = rng.randint(2, len(episode.symptoms))
    return {
        "reason": episode.reason,
        "symptoms": rng.sample(episode.symptoms, count),
        "diagnosis": episode.diagnosis,
        "vitals": make_vitals(rng, episode.vitals),
    }


def discharge_details(rng: random.Random, episode: Episode, allergies: list[str], end: datetime) -> dict:
    """Nội dung bảng chi tiết của sự kiện xuất viện."""
    return {
        "diagnosis": episode.discharge_diagnosis,
        "medicines": safe_medicines(episode, allergies),
        "destination": rng.choices(DISCHARGE_PLACES, (5, 3, 1, 1))[0],
        "follow_up": (end.date() + timedelta(days=rng.choice((7, 14, 21, 28)))).isoformat(),
    }


def care_details(rng: random.Random, condition: Condition, kind: str, moment: datetime, inside: bool) -> dict:
    """Nội dung bảng chi tiết của một lần chăm sóc thể chất hoặc tâm thần."""
    if kind == "mental":
        return {
            "setting": "Nội trú" if inside else "Tại nhà",
            "mood": rng.choice(condition.moods),
            "cognition": rng.choice(condition.cognitions),
            "risk": rng.choice(condition.risks),
            "plan": rng.choice(MENTAL_PLANS),
        }
    return {
        "place": "Tại giường bệnh" if inside else rng.choices(("Tại nhà", "Phòng khám"), (4, 1))[0],
        "duration_minutes": rng.choice((20, 25, 30, 40, 45, 60)),
        "vitals": make_vitals(rng, condition.home_vitals),
        "tasks": rng.sample(condition.care_tasks, rng.randint(1, 3)),
        "note": rng.choice(condition.care_notes),
        "next_visit": (moment.date() + timedelta(days=rng.choice((1, 3, 7, 14)))).isoformat(),
    }


# ---------- Ghi vào cơ sở dữ liệu ----------


def insert_lookups(conn: sqlite3.Connection) -> None:
    """Ghi khu vực, nhóm ICT (2 mỗi khu vực), phòng khám (2 mỗi nhóm) và bệnh viện (2 mỗi khu vực)."""
    for a, area in enumerate(AREAS, 1):
        conn.execute("INSERT INTO areas VALUES (?, ?)", (a, area))
        short = area.removeprefix("Khu vực ")
        for n in (1, 2):
            team = (a - 1) * 2 + n
            conn.execute("INSERT INTO teams VALUES (?, ?, ?)", (team, a, f"Nhóm ICT {short} {n}"))
            for p in (1, 2):
                practice = (team - 1) * 2 + p
                conn.execute(
                    "INSERT INTO practices VALUES (?, ?, ?)",
                    (practice, team, f"Phòng khám {PRACTICE_NAMES[practice - 1]}"),
                )
        for n, kind in ((1, "Đa khoa"), (2, "Cộng đồng")):
            conn.execute(
                "INSERT INTO hospitals VALUES (?, ?, ?)", ((a - 1) * 2 + n, a, f"BV {kind} Khu {short}")
            )


def patient_numbers(rng: random.Random) -> list[int]:
    """Chọn 200 số trong 1-250 cho nhóm ban đầu, luôn gồm các mã xuất hiện trong sách."""
    others = [n for n in range(1, 251) if n not in BOOK_NUMBERS]
    return sorted([*BOOK_NUMBERS, *rng.sample(others, FIRST_COUNT - len(BOOK_NUMBERS))])


def insert_patient(conn: sqlite3.Connection, rng: random.Random, number: int) -> None:
    """Sinh một bệnh nhân hoàn chỉnh và ghi cùng các đợt nằm viện, sự kiện."""
    case = HARD_CASES.get(number)
    condition = rng.choices(CONDITIONS, [c.weight for c in CONDITIONS])[0]
    if number in SLIDE_PLANS:
        # Ba ca theo slide chủ yếu là chăm sóc thể chất nên gán bệnh cho hợp.
        condition = next(
            c for c in CONDITIONS if c.name == {64: "Đái tháo đường", 103: "Hô hấp", 191: "Gãy xương"}[number]
        )
        plan = SLIDE_PLANS[number](rng)
    else:
        stays = random_stays(rng, case)
        plan = Plan(stays, random_care(rng, condition, stays, case))

    area = rng.choices(range(1, len(AREAS) + 1), AREA_WEIGHTS)[0]
    team = (area - 1) * 2 + rng.randint(1, 2)
    practice = (team - 1) * 2 + rng.randint(1, 2)
    allergies = rng.sample(sorted(ALLERGY_AVOID), rng.choices((0, 1, 2), (60, 32, 8))[0])
    comorbidities = rng.sample(condition.comorbidities, rng.randint(1, min(3, len(condition.comorbidities))))
    conn.execute(
        "INSERT INTO patients VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        (
            number,
            f"Patient {number}",
            practice,
            rng.randint(*condition.ages),
            rng.choice(("Nam", "Nữ")),
            condition.name,
            json.dumps(comorbidities, ensure_ascii=False),
            json.dumps(allergies, ensure_ascii=False),
        ),
    )

    # (thời điểm, loại, id đợt nằm viện, người phụ trách, nội dung)
    rows: list[tuple[datetime, str, int | None, str, dict]] = []
    spans: list[tuple[int, Stay]] = []
    for stay in plan.stays:
        episode = rng.choice(condition.episodes)
        hospital = (area - 1) * 2 + rng.choices((1, 2), (3, 1))[0]
        status = "missing_discharge" if stay.missing_discharge else "closed" if stay.end else "current"
        cursor = conn.execute(
            "INSERT INTO admissions (patient_id, hospital_id, ward, service, admitted_at, discharged_at, status)"
            " VALUES (?, ?, ?, ?, ?, ?, ?)",
            (
                number,
                hospital,
                episode.ward,
                SERVICE,
                stay.start.isoformat(timespec="minutes"),
                stay.end.isoformat(timespec="minutes") if stay.end else None,
                status,
            ),
        )
        admission_id = cursor.lastrowid
        spans.append((admission_id, stay))
        rows.append(
            (stay.start, "admission", admission_id, staff(rng, "BS."), admission_details(rng, episode))
        )
        if stay.end:
            details = discharge_details(rng, episode, allergies, stay.end)
            rows.append((stay.end, "discharge", admission_id, staff(rng, "BS."), details))

    physical_days = sorted({moment.date() for kind, moment in plan.care if kind == "physical"})
    for kind, moment in plan.care:
        # Đợt thiếu ngày ra không biết kéo dài tới đâu, nên không gán lần chăm sóc nào cho đợt đó.
        inside = next(
            (i for i, s in spans if not s.missing_discharge and s.start <= moment <= (s.end or DATA_NOW)),
            None,
        )
        title = "BS. Tâm thần" if kind == "mental" else "ĐD."
        who = staff(rng, title)
        details = care_details(rng, condition, kind, moment, inside is not None)
        # Lịch hẹn khớp với lần thăm khám kế tiếp; cách quá lâu thì coi như lỡ hẹn, giữ ngày đã bốc.
        following = next((day for day in physical_days if day > moment.date()), None)
        if kind == "physical" and following and (following - moment.date()).days <= NEXT_VISIT_LIMIT:
            details["next_visit"] = following.isoformat()
        rows.append((moment, kind, inside, who, details))

    rows.sort(key=lambda r: (r[0], r[1]))
    conn.executemany(
        "INSERT INTO events (patient_id, admission_id, type, occurred_at, staff, details) VALUES (?, ?, ?, ?, ?, ?)",
        [
            (
                number,
                adm,
                kind,
                moment.isoformat(timespec="minutes"),
                who,
                json.dumps(details, ensure_ascii=False),
            )
            for moment, kind, adm, who, details in rows
        ],
    )


def seed_database(conn: sqlite3.Connection, seed: int = SEED) -> None:
    """Xoá dữ liệu y tế giả lập cũ rồi sinh lại từ đầu; không đụng tới tài khoản."""
    rng = random.Random(seed)
    with conn:
        for table in ("events", "admissions", "patients", "practices", "teams", "hospitals", "areas"):
            conn.execute(f"DELETE FROM {table}")  # tên bảng cố định trong mã, không phải đầu vào
        insert_lookups(conn)
        for number in patient_numbers(rng):
            insert_patient(conn, rng, number)
        # Sinh nhóm bổ sung sau cùng để 200 bệnh nhân ban đầu giữ nguyên từng sự kiện.
        for number in sorted(rng.sample(range(251, 626), EXTRA_COUNT)):
            insert_patient(conn, rng, number)
