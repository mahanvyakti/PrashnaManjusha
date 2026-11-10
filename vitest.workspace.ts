import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineWorkspace } from 'vitest/config';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

const sharedResolve = {
  alias: {
    '@quiz/contracts': path.resolve(rootDir, 'packages/contracts/src/index.ts'),
    '@quiz/domain': path.resolve(rootDir, 'packages/domain/src/index.ts'),
    '@quiz/storage': path.resolve(rootDir, 'packages/storage/src/index.ts'),
    '@quiz/bundle-engine': path.resolve(rootDir, 'packages/bundle-engine/src/index.ts'),
    '@quiz/print-templates': path.resolve(rootDir, 'packages/print-templates/src/index.ts'),
    '@quiz/ui-kit': path.resolve(rootDir, 'packages/ui-kit/src/index.ts'),
    '@quiz/app-desktop': path.resolve(rootDir, 'packages/app-desktop/src/index.ts'),
  },
};

export default defineWorkspace([
  {
    resolve: sharedResolve,
    test: {
      name: 'unit:domain',
      root: './packages/domain',
      include: ['test/**/*.unit.test.ts'],
      environment: 'node',
    },
  },
  {
    resolve: sharedResolve,
    test: {
      name: 'unit:ui-kit',
      root: './packages/ui-kit',
      include: ['test/**/*.unit.test.ts', 'test/**/*.unit.test.tsx'],
      environment: 'node',
    },
  },
  {
    resolve: sharedResolve,
    test: {
      name: 'integration:storage-and-bundles',
      root: './packages',
      include: [
        'storage/test/**/*.int.test.ts',
        'bundle-engine/test/**/*.int.test.ts',
        'print-templates/test/**/*.int.test.ts',
      ],
      environment: 'node',
      poolOptions: {
        threads: {
          singleThread: true,
        },
      },
    },
  },
  {
    resolve: sharedResolve,
    test: {
      name: 'e2e:contracts',
      root: './packages/app-desktop',
      include: ['test/**/*.e2e.test.ts', 'test/**/*.e2e.test.tsx'],
      environment: 'node',
    },
  },
]);
