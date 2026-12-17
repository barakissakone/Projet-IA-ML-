import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  // API_URL permet de cibler un backend lancé sur un autre port.
  const env = loadEnv(mode, '.', 'API_')

  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api': env.API_URL ?? 'http://127.0.0.1:8001',
      },
    },
  }
})
