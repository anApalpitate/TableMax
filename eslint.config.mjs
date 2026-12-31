import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import hooks from 'eslint-plugin-react-hooks';
import refresh from 'eslint-plugin-react-refresh';
import { dependencyBoundaryRule } from './tools/build/dependency-boundaries.mjs';

export default tseslint.config(
  {
    ignores: [
      'build/**',
      'dist/**',
      'artifacts/**',
      'tmp/**',
      '.cache/**',
      '.pnpm-store/**',
      'node_modules/**',
      'apps/desktop/native/bin/**',
      'apps/desktop/native/obj/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { languageOptions: { globals: { ...globals.node, ...globals.browser } } },
  {
    files: [
      'packages/**/*.{ts,tsx,mjs}',
      'games/**/*.{ts,tsx,mjs}',
      'apps/web/src/**/*.{ts,tsx}',
      'apps/desktop/adapters/**/*.ts',
    ],
    plugins: {
      architecture: { rules: { boundaries: dependencyBoundaryRule } },
    },
    rules: { 'architecture/boundaries': 'error' },
  },
  {
    files: ['apps/desktop/native/Bridge.js'],
    languageOptions: {
      globals: {
        __WINDOW_ID__: 'readonly',
        __MANAGED__: 'readonly',
        __TESTING__: 'readonly',
        __UPDATE_ALLOWED__: 'readonly',
      },
    },
  },
  {
    files: [
      'apps/web/src/**/*.{ts,tsx}',
      'games/**/ui/**/*.{ts,tsx}',
      'games/**/web/**/*.{ts,tsx}',
      'packages/web-host/src/**/*.{ts,tsx}',
    ],
    plugins: { 'react-hooks': hooks, 'react-refresh': refresh },
    rules: {
      ...hooks.configs.recommended.rules,
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
    },
  },
);
