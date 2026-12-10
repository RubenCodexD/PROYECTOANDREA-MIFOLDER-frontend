import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

// En desarrollo (npm run dev) la página vive en http://localhost:5173 y las llamadas a /api
// se reenvían al backend (por defecto http://127.0.0.1:8000; se cambia con BACKEND_URL en .env).
// En producción las reenvía nginx (ver nginx/default.conf.template).
// La misma política de seguridad (CSP) que pone nginx en producción. "npm run preview" la usa
// para probar la página construida con las mismas reglas. (En "npm run dev" no se aplica:
// Vite necesita JavaScript dentro del HTML para recargar la página sola.)
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

export default defineConfig(({ mode }) => {
  const backend = loadEnv(mode, process.cwd(), '').BACKEND_URL || 'http://127.0.0.1:8000';
  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: { '/api': { target: backend, changeOrigin: backend.startsWith('https') } }
    },
    preview: {
      port: 4173,
      headers: { 'Content-Security-Policy': CSP },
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
