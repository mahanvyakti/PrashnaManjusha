import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

export default defineConfig({
  root: rootDir,
  plugins: [react()],
  resolve: {
    alias: {
      '@quiz/contracts': path.resolve(rootDir, 'packages/contracts/src/index.ts'),
      '@quiz/domain': path.resolve(rootDir, 'packages/domain/src/index.ts'),
      '@quiz/storage': path.resolve(rootDir, 'packages/storage/src/index.ts'),
      '@quiz/bundle-engine': path.resolve(rootDir, 'packages/bundle-engine/src/index.ts'),
      '@quiz/print-templates': path.resolve(rootDir, 'packages/print-templates/src/index.ts'),
      '@quiz/ui-kit': path.resolve(rootDir, 'packages/ui-kit/src/index.ts'),
      '@quiz/app-desktop': path.resolve(rootDir, 'packages/app-desktop/src/index.ts'),
    },
  },
  server: {
    port: 5299,
    strictPort: true,
    host: '127.0.0.1',
    watch: {
      ignored: ['**/data/**', '**/demo-studio/**'],
    },
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4299',
        changeOrigin: true,
      },
      '/ws': {
        target: 'ws://127.0.0.1:4299',
        ws: true,
      },
    },
  },
});
