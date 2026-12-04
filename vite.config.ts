import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // O `netlify dev` gera arquivos em .netlify/ — vigiá-los derruba o Vite no Windows (EBUSY)
    watch: { ignored: ['**/.netlify/**', '**/android/**', '**/ios/**'] },
  },
})
