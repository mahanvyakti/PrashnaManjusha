import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/xlsx')) {
            return 'vendor-xlsx';
          }
          if (id.includes('node_modules/jszip')) {
            return 'vendor-jszip';
          }
          return undefined;
        },
      },
    },
  },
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
    port: 5200,
    strictPort: true,
    host: true,
    watch: {
      ignored: ['**/data/**'],
    },
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4200',
        changeOrigin: true,
      },
      '/ws': {
        target: 'ws://127.0.0.1:4200',
        ws: true,
      },
    },
  },
});
