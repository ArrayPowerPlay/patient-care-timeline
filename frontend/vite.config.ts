/// <reference types="vitest/config" />
// Cấu hình Vite: khi phát triển, mọi lời gọi /api được chuyển sang backend ở cổng 8000.
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://127.0.0.1:8000' } },
  test: { include: ['src/**/*.test.ts'] },
})
