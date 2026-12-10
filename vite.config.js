import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    watch: {
      // cv:build writes Word temp files here; watching them crashes the dev server.
      ignored: ['**/cv/out/**', '**/.git/**'],
    },
  },
})
