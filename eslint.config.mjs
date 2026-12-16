import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['**/dist/**', '**/node_modules/**', 'coverage/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    // Enforce AGENTS.md rule #2: packages/core must use web standards only (no node:*, Deno, Bun, process, Buffer)
    files: ['packages/core/src/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['node:*', 'fs', 'path', 'os', 'crypto', 'http', 'https', 'net', 'child_process', 'stream', 'util', 'sqlite'],
              message: '@padomat/core must remain pure web-standards TypeScript with no Node.js built-ins or I/O.',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        {
          name: 'process',
          message: '@padomat/core must not access process (web standards only).',
        },
        {
          name: 'Buffer',
          message: '@padomat/core must use Uint8Array/TextEncoder instead of Buffer.',
        },
        {
          name: 'Deno',
          message: '@padomat/core must not depend on Deno globals.',
        },
        {
          name: 'Bun',
          message: '@padomat/core must not depend on Bun globals.',
        },
      ],
    },
  },
);
