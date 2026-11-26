import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

const API_PORT = process.env.PORT || 8787;

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: 5173,
    proxy: {
      // changeOrigin MUST stay false: the API's same-origin (CSRF) guard compares the browser's Origin
      // header with the Host it receives, so the proxy has to forward the original Host (localhost:5173).
      '/api': { target: `http://127.0.0.1:${API_PORT}`, changeOrigin: false },
    },
    // Never serve the database, server source or secrets through the dev server.
    fs: { deny: ['**/.env', '**/.env.*', '**/*.{crt,pem}', '**/data/**', '**/server/**', '**/*.db', '**/*.db-*'] },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.js', 'server/**/*.test.js'],
  },
});
