import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En desarrollo, Vite actúa como proxy de misma procedencia hacia Go.
// La SPA NO necesita habilitar CORS global ni incluir una URL privada del clúster.
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': 'http://127.0.0.1:8080',
      '/health': 'http://127.0.0.1:8080',
      '/docs': 'http://127.0.0.1:8080',
      '/openapi.yaml': 'http://127.0.0.1:8080'
    }
  }
});
