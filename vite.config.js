import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // Essential for Electron file:// protocol resolution
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  }
});
