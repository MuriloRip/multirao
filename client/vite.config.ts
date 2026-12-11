import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Em dev, o Vite escuta em todas as interfaces (o celular na mesma rede
  // alcança pelo IP do PC, ex.: http://192.168.0.10:5173) e repassa /api
  // para o backend em http://localhost:3001.
  server: {
    host: true,
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
