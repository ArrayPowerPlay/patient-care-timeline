"""Đồ dùng chung cho test: cơ sở dữ liệu tạm đã có dữ liệu và client đã đăng nhập."""

import shutil
from contextlib import closing

import pytest
from fastapi.testclient import TestClient

from app.accounts import create_user
from app.db import connect, init_schema
from app.main import app
from app.seed.generator import seed_database

PASSWORD = "mat-khau-test"


@pytest.fixture(scope="session")
def seeded_file(tmp_path_factory):
    """Sinh dữ liệu một lần cho cả phiên test."""
    path = tmp_path_factory.mktemp("db") / "seeded.db"
    with pytest.MonkeyPatch.context() as patch:
        patch.setenv("PCT_DB_PATH", str(path))
        with closing(connect()) as conn:
            init_schema(conn)
            seed_database(conn)
            with conn:
                create_user(conn, "admin", "Quản trị", PASSWORD, "admin")
                create_user(conn, "lan", "BS. Lan", PASSWORD, "clinician")
                create_user(conn, "hung", "BS. Hùng", PASSWORD, "clinician")
    return path


@pytest.fixture
def db(seeded_file, tmp_path, monkeypatch):
    """Bản sao riêng của cơ sở dữ liệu cho từng test."""
    path = tmp_path / "app.db"
    shutil.copy(seeded_file, path)
    monkeypatch.setenv("PCT_DB_PATH", str(path))
    with closing(connect()) as conn:
        yield conn


@pytest.fixture
def client(db):
    """Client chưa đăng nhập."""
    return TestClient(app)


@pytest.fixture
def login(db):
    """Hàm tạo client đã đăng nhập bằng tài khoản cho trước."""

    def _login(username: str) -> TestClient:
        """Đăng nhập và trả về client giữ cookie."""
        session = TestClient(app)
        response = session.post("/api/auth/login", json={"username": username, "password": PASSWORD})
        assert response.status_code == 200
        return session

    return _login
