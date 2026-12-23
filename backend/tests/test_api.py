"""Kiểm tra API: bắt buộc đăng nhập, phiên hết hạn, cài đặt riêng từng tài khoản, chi tiết sự kiện, quản trị."""

import pytest

from tests.conftest import PASSWORD

PROTECTED = [
    "/api/auth/me",
    "/api/meta",
    "/api/patients",
    "/api/events/1",
    "/api/settings",
    "/api/admin/users",
]


@pytest.mark.parametrize("path", PROTECTED)
def test_data_needs_login(client, path):
    """Chưa đăng nhập thì không lấy được gì."""
    assert client.get(path).status_code == 401


def test_login_logout(client, login):
    """Sai mật khẩu bị từ chối; đăng xuất xong thì phiên cũ hết dùng được."""
    for username in ("lan", "khong-co"):
        response = client.post("/api/auth/login", json={"username": username, "password": "sai-mat-khau"})
        assert response.status_code == 401
    session = login("lan")
    assert session.get("/api/auth/me").json()["display_name"] == "BS. Lan"
    token = session.cookies["pct_session"]
    session.post("/api/auth/logout")
    session.cookies.set("pct_session", token)
    assert session.get("/api/auth/me").status_code == 401


def test_cookie_is_http_only_and_secrets_are_hashed(client, db):
    """Cookie không đọc được bằng JavaScript; file dữ liệu không chứa mật khẩu hay token gốc."""
    response = client.post("/api/auth/login", json={"username": "lan", "password": PASSWORD})
    assert "httponly" in response.headers["set-cookie"].lower()
    assert "password" not in response.text
    stored = db.execute("SELECT password_hash FROM users WHERE username = 'lan'").fetchone()[0]
    assert stored.startswith("$argon2id$")
    assert client.cookies["pct_session"] not in [r[0] for r in db.execute("SELECT token_hash FROM sessions")]


def test_expired_session_is_rejected(login, db):
    """Phiên quá hạn bị từ chối."""
    session = login("lan")
    with db:
        db.execute("UPDATE sessions SET expires_at = '2000-01-01T00:00:00+00:00'")
    assert session.get("/api/patients").status_code == 401


def test_patients_payload(login):
    """Trả đủ 500 người; Patient 64 có LOS 1 và sự kiện theo thứ tự thời gian."""
    patients = login("lan").get("/api/patients").json()
    assert len(patients) == 500
    p64 = next(p for p in patients if p["code"] == "Patient 64")
    assert p64["los"] == 1
    times = [e[2] for e in p64["events"]]
    assert times == sorted(times)


def test_settings_are_separate_per_account(login):
    """Cài đặt của hai tài khoản không lẫn nhau, và lưu từng phần không làm mất phần khác."""
    lan, hung = login("lan"), login("hung")
    default = hung.get("/api/settings").json()
    assert default["priority"] == "admissions" and default["window_months"] == 5
    filters = {**default["filters"], "area_id": 2, "ict_days": 90, "min_admissions": 4}
    assert lan.patch("/api/settings", json={"filters": filters}).status_code == 200
    lan.patch("/api/settings", json={"priority": "los"})
    assert login("lan").get("/api/settings").json() == {
        "filters": filters,
        "priority": "los",
        "window_months": 5,
    }
    assert hung.get("/api/settings").json() == default
    assert lan.patch("/api/settings", json={"window_months": 7}).status_code == 422


def test_old_saved_filter_is_converted(login, db):
    """Tài khoản đã lưu ô tick "Từ 3 lần nhập viện" ở bản cũ thì vẫn lọc từ 3 lần; số 0 bị từ chối."""
    session = login("lan")
    session.patch("/api/settings", json={"priority": "los"})
    with db:
        db.execute("UPDATE user_settings SET filters = '{\"ict_days\": 60, \"frequent_only\": true}'")
    filters = session.get("/api/settings").json()["filters"]
    assert filters["min_admissions"] == 3 and filters["ict_days"] == 60
    assert session.patch("/api/settings", json={"filters": {"min_admissions": 0}}).status_code == 422


def events_of(session, code):
    """Danh sách sự kiện của một bệnh nhân."""
    return next(p for p in session.get("/api/patients").json() if p["code"] == code)["events"]


def test_event_detail_and_navigation(login):
    """Chi tiết đúng loại, và nút trước/sau đi hết lịch sử theo đúng thứ tự."""
    session = login("lan")
    events = events_of(session, "Patient 191")
    visited, current = [], events[0][0]
    while current:
        detail = session.get(f"/api/events/{current}").json()
        visited.append(detail["id"])
        current = detail["next_id"]
    assert visited == [e[0] for e in events]
    last = session.get(f"/api/events/{visited[-1]}").json()
    assert last["type"] == "admission"
    assert last["stay"]["days_since_discharge"] == 7
    discharge = next(e[0] for e in events if e[1] == "discharge")
    stay = session.get(f"/api/events/{discharge}").json()["stay"]
    assert stay["days"] == 30 and stay["next_care_at"] is None
    assert session.get("/api/events/99999999").status_code == 404


def test_admission_after_missing_discharge(login):
    """Đợt trước thiếu ngày ra viện thì không tính bừa số ngày."""
    session = login("lan")
    third = [e[0] for e in events_of(session, "Patient 103") if e[1] == "admission"][2]
    stay = session.get(f"/api/events/{third}").json()["stay"]
    assert stay["previous_stay"] == "missing_discharge" and stay["days_since_discharge"] is None


NEW_USER = {"username": "mai", "display_name": "ĐD. Mai", "password": "matkhau-moi", "role": "clinician"}


def test_clinician_cannot_use_admin(login):
    """Tài khoản thường không vào được phần quản trị."""
    session = login("lan")
    assert session.get("/api/admin/users").status_code == 403
    assert session.post("/api/admin/users", json=NEW_USER).status_code == 403
    assert session.patch("/api/admin/users/2", json={"role": "admin"}).status_code == 403
    assert session.delete("/api/admin/users/3").status_code == 403


def test_admin_manages_accounts(login, client):
    """Tạo, trùng tên, khoá, mở, đặt lại mật khẩu, xoá."""
    admin = login("admin")
    created = admin.post("/api/admin/users", json=NEW_USER)
    assert created.status_code == 201 and "password" not in created.text
    url = f"/api/admin/users/{created.json()['id']}"
    assert admin.post("/api/admin/users", json={**NEW_USER, "username": "MAI"}).status_code == 409
    assert (
        admin.post("/api/admin/users", json={**NEW_USER, "username": "x2x", "password": "12345"}).status_code
        == 422
    )

    credentials = {"username": "mai", "password": "matkhau-moi"}
    assert client.post("/api/auth/login", json=credentials).status_code == 200
    admin.patch(url, json={"is_active": False})
    assert client.get("/api/patients").status_code == 401, "khoá thì phiên đang mở mất hiệu lực ngay"
    assert client.post("/api/auth/login", json=credentials).status_code == 403
    assert admin.patch(url, json={"is_active": True, "password": "123456"}).status_code == 200
    assert client.post("/api/auth/login", json=credentials).status_code == 401
    assert client.post("/api/auth/login", json={**credentials, "password": "123456"}).status_code == 200
    assert admin.delete(url).status_code == 204
    assert client.get("/api/auth/me").status_code == 401


def test_admin_cannot_lock_self_out(login):
    """Quản trị viên không tự khoá, tự hạ quyền hay tự xoá mình."""
    admin = login("admin")
    url = f"/api/admin/users/{admin.get('/api/auth/me').json()['id']}"
    assert admin.patch(url, json={"is_active": False}).status_code == 400
    assert admin.patch(url, json={"role": "clinician"}).status_code == 400
    assert admin.delete(url).status_code == 400


def test_malformed_urls_are_client_errors(login):
    """Đường dẫn hay mã sự kiện bất thường không làm máy chủ báo lỗi 500."""
    session = login("lan")
    assert session.get(f"/api/events/{10**30}").status_code == 422
    for path in ("/a%00b", "/" + "a" * 400):
        assert session.get(path).status_code in (200, 404)
