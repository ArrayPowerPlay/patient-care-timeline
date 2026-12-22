"""Dòng lệnh quản lý: `uv run python -m app.cli seed` và `uv run python -m app.cli create-user ...`."""

import argparse
import sys
from contextlib import closing

from app.accounts import UsernameTaken, create_user, generate_password, set_password
from app.db import connect, init_schema
from app.security import MIN_PASSWORD_LENGTH
from app.seed.generator import seed_database


def build_parser() -> argparse.ArgumentParser:
    """Khai báo các lệnh con và tham số."""
    parser = argparse.ArgumentParser(description="Công cụ quản lý dashboard lịch sử chăm sóc")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("seed", help="Sinh lại dữ liệu bệnh nhân giả lập (giữ nguyên tài khoản)")
    create = commands.add_parser("create-user", help="Tạo tài khoản")
    create.add_argument("username")
    create.add_argument("--name", help="Tên hiển thị (mặc định: tên đăng nhập)")
    create.add_argument("--role", choices=("admin", "clinician"), default="clinician")
    create.add_argument("--password", help="Bỏ trống để tạo mật khẩu ngẫu nhiên")
    reset = commands.add_parser(
        "reset-password", help="Đặt lại mật khẩu, dùng khi quản trị viên quên mật khẩu"
    )
    reset.add_argument("username")
    reset.add_argument("--password", help="Bỏ trống để tạo mật khẩu ngẫu nhiên")
    return parser


def main() -> None:
    """Chạy lệnh được chọn."""
    args = build_parser().parse_args()
    password = getattr(args, "password", None) or generate_password()
    if len(password) < MIN_PASSWORD_LENGTH:
        sys.exit(f"Mật khẩu cần ít nhất {MIN_PASSWORD_LENGTH} ký tự.")
    with closing(connect()) as conn:
        init_schema(conn)
        if args.command == "seed":
            seed_database(conn)
            patients, events = (
                conn.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0] for t in ("patients", "events")
            )
            print(f"Đã sinh {patients} bệnh nhân, {events} sự kiện.")
            return
        with conn:
            if args.command == "create-user":
                try:
                    create_user(conn, args.username, args.name or args.username, password, args.role)
                except UsernameTaken:
                    sys.exit(f"Tên đăng nhập '{args.username}' đã tồn tại.")
            else:
                row = conn.execute("SELECT id FROM users WHERE username = ?", (args.username,)).fetchone()
                if row is None:
                    sys.exit(f"Không có tài khoản '{args.username}'.")
                set_password(conn, row["id"], password)
        print(f"Tài khoản: {args.username}\nMật khẩu: {password}")


if __name__ == "__main__":
    main()
