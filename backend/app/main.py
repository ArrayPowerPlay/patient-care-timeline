"""Điểm khởi động của backend: gắn các nhóm API và phục vụ giao diện đã build (nếu có)."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager, closing

from fastapi import FastAPI, HTTPException
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse

from app.config import FRONTEND_DIST
from app.db import connect, init_schema
from app.routes import admin, auth, patients, settings


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    """Bảo đảm các bảng đã tồn tại trước khi nhận request."""
    with closing(connect()) as conn:
        init_schema(conn)
    yield


app = FastAPI(title="Patient care timeline", lifespan=lifespan)
app.add_middleware(GZipMiddleware, minimum_size=1000)
for module in (auth, settings, patients, admin):
    app.include_router(module.router)


@app.get("/api/health")
def health() -> dict[str, str]:
    """Kiểm tra backend còn sống; không cần đăng nhập."""
    return {"status": "ok"}


@app.get("/{path:path}", include_in_schema=False)
def frontend(path: str) -> FileResponse:
    """Trả file giao diện đã build; đường dẫn của trang (ví dụ /su-kien/12) đều trả về index.html."""
    index = FRONTEND_DIST / "index.html"
    if path.startswith("api/") or not index.is_file():
        raise HTTPException(404, "Không tìm thấy.")
    try:
        file = (FRONTEND_DIST / path).resolve()
        found = file.is_file() and file.is_relative_to(FRONTEND_DIST.resolve())
    except (OSError, ValueError) as error:  # đường dẫn quá dài hoặc chứa ký tự không hợp lệ
        raise HTTPException(404, "Không tìm thấy.") from error
    if found:
        return FileResponse(file)
    return FileResponse(index, headers={"Cache-Control": "no-cache"})
