import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['dist*/', 'playwright-report/', 'test-results/', 'tests/support/first-worker.js']),
  js.configs.recommended,
  tseslint.configs.strict,
  // The compiler already makes every array read say what happens past the end.
  { rules: { '@typescript-eslint/no-non-null-assertion': 'off' } },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended],
    languageOptions: { globals: globals.browser },
  },
  { files: ['src/service-worker.js'], languageOptions: { globals: globals.serviceworker } },
  {
    // The engine is given the time. It must never go and look.
    files: ['src/engine/**'],
    rules: {
      'no-restricted-globals': ['error', 'window', 'document', 'localStorage', 'fetch', 'setTimeout'],
      'no-restricted-properties': ['error', { object: 'Date', property: 'now' }],
      'no-restricted-imports': ['error', { patterns: ['react*', '../data/*', '../page/*'] }],
    },
  },
]);
