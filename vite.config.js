import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // Essential for Electron file:// protocol resolution
  server: {
    host: true,
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3456',
        changeOrigin: true
      }
    }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  }
});
