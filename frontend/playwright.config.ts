// Cấu hình Playwright: chạy backend thật với cơ sở dữ liệu tạm và giao diện đã build (cần `npm run build` trước).
import { defineConfig } from '@playwright/test'

const PORT = 8123
const users = ['luu-loc', 'uu-tien', 'su-kien', 'quan-tri', 'cham', 'ngon-ngu']
const cli = 'uv run python -m app.cli'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 20_000,
  use: { baseURL: `http://127.0.0.1:${PORT}`, viewport: { width: 1600, height: 1000 } },
  webServer: {
    cwd: '../backend',
    command: [
      'rm -f data/e2e.db',
      `${cli} seed`,
      ...users.map((u) => `${cli} create-user ${u} --password mat-khau-e2e ${u === 'quan-tri' ? '--role admin --name "Quản trị viên"' : '--role clinician'}`),
      `uv run uvicorn app.main:app --port ${PORT}`,
    ].join(' && '),
    env: { PCT_DB_PATH: 'data/e2e.db' },
    url: `http://127.0.0.1:${PORT}/api/health`,
    timeout: 60_000,
  },
})
