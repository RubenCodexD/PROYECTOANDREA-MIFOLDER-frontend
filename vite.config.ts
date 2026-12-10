import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

// En desarrollo (npm run dev) la página vive en http://localhost:5173 y las llamadas a /api
// se reenvían al backend (por defecto http://127.0.0.1:8000; se cambia con BACKEND_URL en .env).
// En producción las reenvía nginx (ver nginx/default.conf.template).
export default defineConfig(({ mode }) => {
  const backend = loadEnv(mode, process.cwd(), '').BACKEND_URL || 'http://127.0.0.1:8000';
  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: { '/api': { target: backend, changeOrigin: backend.startsWith('https') } }
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true
    },
    test: {
      include: ['src/**/*.test.ts']
    }
  };
});
