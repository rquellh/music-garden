import cloudflare from '@cloudflare/oxlint-config';
import { defineConfig } from 'oxlint';

// The rules come from Cloudflare's preset, and every rule it turns on is an error.
export default defineConfig({
  extends: [cloudflare],
  // oxlint reads these two from this file only, so they are passed along by hand.
  env: cloudflare.env,
  ignorePatterns: cloudflare.ignorePatterns,
  overrides: [
    // In a test file one `describe` holds every test, so it is one long function.
    { files: ['**/*.test.ts', 'tests/**'], rules: { 'max-lines-per-function': 'off' } },
  ],
  rules: {
    // Size limits: the most paths through a function, the deepest nesting, the most lines in a file and in a
    // function, and the most parameters.
    complexity: ['error', { max: 30 }],
    'max-depth': ['error', { max: 5 }],
    'max-lines': ['error', { max: 1000 }],
    'max-lines-per-function': ['error', { max: 150 }],
    'max-params': ['error', { max: 6 }],
    // Two files that import each other, directly or through others.
    'import/no-cycle': 'error',
  },
});
