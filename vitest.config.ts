import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@padomat/core/test/store-contract': resolve(__dirname, 'packages/core/test/store-contract.ts'),
      '@padomat/core': resolve(__dirname, 'packages/core/src/index.ts'),
      '@padomat/llm': resolve(__dirname, 'packages/llm/src/index.ts'),
      '@padomat/store-sqlite': resolve(__dirname, 'packages/store-sqlite/src/index.ts'),
      '@padomat/store-postgres': resolve(__dirname, 'packages/store-postgres/src/index.ts'),
      '@padomat/server': resolve(__dirname, 'packages/server/src/index.ts'),
      '@padomat/cli': resolve(__dirname, 'packages/cli/src/index.ts'),
      '@padomat/edge-supabase': resolve(__dirname, 'packages/edge-supabase/src/index.ts'),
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
