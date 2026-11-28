import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        // Prefer 127.0.0.1 so Host matches browser Origin host (SameOriginMutationFilter).
        target: 'http://127.0.0.1:8080',
        changeOrigin: true,
      },
    },
  },
})
