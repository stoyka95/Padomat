import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@padomat/core/test/store-contract': resolve(import.meta.dirname, 'packages/core/test/store-contract.ts'),
      '@padomat/core': resolve(import.meta.dirname, 'packages/core/src/index.ts'),
      '@padomat/llm': resolve(import.meta.dirname, 'packages/llm/src/index.ts'),
      '@padomat/store-sqlite': resolve(import.meta.dirname, 'packages/store-sqlite/src/index.ts'),
      '@padomat/store-postgres': resolve(import.meta.dirname, 'packages/store-postgres/src/index.ts'),
      '@padomat/server': resolve(import.meta.dirname, 'packages/server/src/index.ts'),
      '@padomat/cli': resolve(import.meta.dirname, 'packages/cli/src/index.ts'),
      '@padomat/edge-supabase': resolve(import.meta.dirname, 'packages/edge-supabase/src/index.ts'),
    },
  },
  test: {
    include: [
      'packages/*/test/**/*.test.ts',
      'tests/**/*.test.ts',
    ],
    environment: 'node',
  },
});
