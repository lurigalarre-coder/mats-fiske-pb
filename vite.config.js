import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, host: true, proxy: { '/api': 'http://localhost:8787', '/uploads': 'http://localhost:8787' } },
  preview: { port: 4173 },
  build: { chunkSizeWarningLimit: 1500 },
});
