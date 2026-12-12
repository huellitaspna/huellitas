import { resolve } from 'node:path';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

/**
 * Ruta base de la app (dónde vive el sitio):
 *  - Desarrollo (npm run dev): siempre '/'.
 *  - GitHub Actions sin dominio propio (usuario.github.io/repo): '/repo/' (se toma sola del nombre del repositorio).
 *  - Dominio propio (https://tudominio.com): definir la variable VITE_BASE_PATH con el valor '/'.
 *  - Cualquier otro caso: '/'.
 */
function normalizeBase(raw: string): string {
  let b = raw.trim() || '/';
  if (!b.startsWith('/')) b = '/' + b;
  if (!b.endsWith('/')) b += '/';
  return b;
}

// Dos páginas: la app (index.html) y la ficha pública liviana (a/index.html -> <base>a/).
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const explicit = (process.env.VITE_BASE_PATH || env.VITE_BASE_PATH || '').trim();
  const repo = process.env.GITHUB_REPOSITORY?.split('/')[1]; // lo define GitHub Actions
  const fromRepo = repo && !repo.toLowerCase().endsWith('.github.io') ? `/${repo}/` : '/';

  return {
    base: command === 'serve' ? '/' : normalizeBase(explicit || fromRepo),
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
  };
});
