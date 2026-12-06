import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  return {
    base: env.VITE_BASE_PATH || '/',
    plugins: [react()],
    optimizeDeps: {
      exclude: ['pdfjs-dist'],
    },
    test: {
      environment: 'jsdom',
      globals: true,
    },
  };
});
