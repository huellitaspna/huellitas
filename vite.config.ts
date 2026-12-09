import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// GitHub Pages con dominio propio: la app se sirve desde la raíz del dominio.
// Dos páginas: la app (index.html) y la ficha pública liviana (a/index.html -> /a/).
export default defineConfig({
  base: '/huellitas/',
  plugins: [react()],
  build: {
    sourcemap: false,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        ficha: resolve(__dirname, 'a/index.html'),
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
