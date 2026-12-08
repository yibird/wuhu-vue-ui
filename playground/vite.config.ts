import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { workspaceSource } from '../scripts/workspace-source'

export default defineConfig({
  plugins: [workspaceSource(), vue()],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
  },
  build: {
    target: 'es2022',
  },
})
