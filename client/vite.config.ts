import { fileURLToPath } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

import { resolveApiBaseUrl } from './api-base';

const envDir = fileURLToPath(new URL('../', import.meta.url));

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, envDir, ['PORT', 'VITE_API_BASE_URL']);
  const vercelBuild = command === 'build' && process.env.VERCEL === '1';
  const apiBase = resolveApiBaseUrl(env.VITE_API_BASE_URL, vercelBuild ? 'vercel' : 'local');

  return {
    plugins: [react(), tailwindcss()],
    envDir,
    define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify(apiBase) },
    server: {
      port: 5173,
      proxy: { '/api': `http://127.0.0.1:${env.PORT ?? 3001}` },
    },
    build: { outDir: '../dist/client', emptyOutDir: true },
  };
});
