import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // On this computer too, the API answers at the address of the site.
  server: { proxy: { '/api': 'http://127.0.0.1:8000' } },
})
