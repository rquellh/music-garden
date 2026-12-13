import { defineConfig } from 'vite';

const server = { host: '127.0.0.1', port: 8001, strictPort: true };

export default defineConfig({
  base: './', // so that the built site works from any folder
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
  optimizeDeps: { entries: ['index.html'] },
  server,
  preview: server,
});
