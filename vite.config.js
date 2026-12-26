import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: '/Hong-Kong-Uncovered/',
  server: {
    proxy: mode === 'api' ? { '/api/trips': 'http://127.0.0.1:8000' } : {}
  },
  build: {
    outDir: 'docs'
  }
}))
