import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  base: '/Prob-Quest/',
  plugins: [react(), basicSsl()],
  resolve: {
    dedupe: ['three', '@react-three/fiber'],
  },
  server: {
    host: true,
    port: 5173,
    watch: {
      ignored: ['**/.chrome*/**', '**/dist/**', './*.png', '**/verify_*.mjs', '**/test_*.mjs', '**/.git/**'],
    },
  },
})

