import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // Essential for Electron file:// protocol resolution
  server: {
    host: true,
    allowedHosts: true
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  }
});
