import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// GitHub Pages con dominio propio: la app se sirve desde la raíz del dominio.
export default defineConfig({
  base: '/huellitas/',
  plugins: [react()],
  build: { sourcemap: false },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});



