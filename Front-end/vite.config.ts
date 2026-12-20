import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'

export default defineConfig({
  plugins: [react()],
  // Uma porta escolhida automaticamente poderia ficar fora das origens aceitas pelas APIs.
  server: { strictPort: true },
  preview: { strictPort: true },
})
