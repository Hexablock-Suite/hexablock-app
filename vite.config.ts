import { defineConfig } from 'vite-plus';

// Tools write these files. pnpm api:check, pnpm pact:check and pnpm diagrams:check guard them, not lint or format.
const generated = [
  'src/infrastructure/api/schema.d.ts',
  'src/adapters/api/dto.d.ts',
  'pacts/**',
  'docs/architecture/classes/text/**',
  'docs/architecture/classes/d2/**',
];

// Test titles follow should_<expected_result>_when_<condition>. Describe titles are free.
// Oxlint 1.89 ignores the [pattern, message] form of mustMatch, so the pattern is a string.
const testTitle = '^should_[a-z0-9_]+_when_[a-z0-9_]+$';

// Vite+ holds the lint (Oxlint), format (Oxfmt) and staged-file settings.
// Metro builds the app. Vite does not bundle it.
export default defineConfig({
  lint: {
    ignorePatterns: [
      'node_modules/**',
      '.expo/**',
      'dist/**',
      'coverage/**',
      ...generated,
      // The fixtures hold wrong examples for the gate tests.
      'test/fixtures/**',
    ],
    plugins: ['typescript', 'unicorn', 'oxc', 'jest'],
    jsPlugins: ['./scripts/lint/hexablock-plugin.mjs'],
    rules: {
      'jest/valid-title': ['error', { mustMatch: { it: testTitle, test: testTitle } }],
    },
    overrides: [
      {
        // A use case test asserts through the `then...` methods of a Testing API (issue #495).
        files: ['**/test/application/**'],
        rules: {
          'jest/expect-expect': ['error', { assertFunctionNames: ['expect', '**.then[A-Z]*'] }],
        },
      },
      {
        // The `then...` methods of a Testing API hold the `expect` calls.
        files: ['**/test/support/testing-api/**'],
        rules: {
          'jest/no-standalone-expect': 'off',
        },
      },
      {
        // Matches src/domain/ and src/application/.
        files: ['**/src/domain/**', '**/src/application/**'],
        rules: {
          'hexablock/no-ambient-nondeterminism': 'error',
          'hexablock/no-delivery-call': 'error',
        },
      },
    ],
  },
  // The pre-commit hook runs these on staged files. Ignored files never fail the hook.
  staged: {
    '*.{js,cjs,mjs,ts,tsx}': [
      'vp lint --fix --deny-warnings --no-error-on-unmatched-pattern',
      'vp fmt --no-error-on-unmatched-pattern',
    ],
    '*.{json,md,yml,yaml}': 'vp fmt --no-error-on-unmatched-pattern',
  },
  fmt: {
    ignorePatterns: ['pnpm-lock.yaml', 'assets/**', 'test/fixtures/**', ...generated],
    singleQuote: true,
    printWidth: 100,
  },
});
