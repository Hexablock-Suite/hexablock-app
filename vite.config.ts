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
        // An Object Mother or a Testing API builds the domain data, so a case imports no file of
        // `src/domain/` (APP-NFR-14, issue #811). A case calls one `when...` method. An
        // exception has one disable comment with its reason right above the case (issue #637).
        files: ['**/test/application/**'],
        rules: {
          'hexablock/one-when-per-case': 'error',
          'jest/expect-expect': ['error', { assertFunctionNames: ['expect', '**.then[A-Z]*'] }],
          'no-restricted-imports': [
            'error',
            {
              patterns: [
                {
                  group: ['**/src/domain/**'],
                  message:
                    'A use case test takes its domain data from an Object Mother or a Testing API (APP-NFR-14, issue #811).',
                },
              ],
            },
          ],
        },
      },
      {
        // These use case tests still have cases with several `when...` calls. Each later part of
        // issue #637 gives their cases one action and removes its files from this list.
        files: [
          '**/test/application/account.test.ts',
          '**/test/application/achievement-owners.test.ts',
          '**/test/application/anonymous-adoption.test.ts',
          '**/test/application/anonymous-saved-game.test.ts',
          '**/test/application/continue-saved-game.test.ts',
          '**/test/application/continue-saved-level.test.ts',
          '**/test/application/finish-game.test.ts',
          '**/test/application/fit-business-rules.test.ts',
          '**/test/application/game-screen-clock.test.ts',
          '**/test/application/game-use-cases.test.ts',
          '**/test/application/high-scores-restart.test.ts',
          '**/test/application/level-of-match.test.ts',
          '**/test/application/level-results-restart.test.ts',
          '**/test/application/level-time.test.ts',
          '**/test/application/lines-business-rules.test.ts',
          '**/test/application/list-achievements.test.ts',
          '**/test/application/list-levels-backend.test.ts',
          '**/test/application/logging-aspect.test.ts',
          '**/test/application/merge-business-rules.test.ts',
          '**/test/application/pause-game.test.ts',
          '**/test/application/preview-move.test.ts',
          '**/test/application/progress-owner.test.ts',
          '**/test/application/read-play-time.test.ts',
          '**/test/application/redo-move.test.ts',
          '**/test/application/saved-game-root.test.ts',
          '**/test/application/saved-game.test.ts',
          '**/test/application/sort-business-rules.test.ts',
          '**/test/application/turn-points.test.ts',
          '**/test/application/undo-move.test.ts',
        ],
        rules: {
          'hexablock/one-when-per-case': 'off',
        },
      },
      {
        // These use case tests still import from `src/domain/` (issue #811). Each entry builds the
        // input that its case is about, or the expected value of a `then...` step. A later pull
        // request moves the data into a mother and removes the entry.
        files: [
          // Its `then...` steps compare the shown outcome with an `Outcome`.
          '**/test/application/continue-saved-level.test.ts',
          // It builds the `StackCleared` event that the case counts: the input of the case.
          '**/test/application/count-move-event.test.ts',
          // It builds the end of the game that each case gives (the input), and its `then...` steps compare a `LevelStatus` and a `Score`.
          '**/test/application/finish-game.test.ts',
          // Its `then...` steps compare the outcome with an `Outcome`.
          '**/test/application/fit-business-rules.test.ts',
          // It slides along a `HexAxis` (the input), and its `then...` steps compare an `Outcome`.
          '**/test/application/game-lifecycle-rules.test.ts',
          // Its `then...` steps compare the loaded high score with a `Score`.
          '**/test/application/high-scores-restart.test.ts',
          // Its `then...` steps compare an `Outcome`.
          '**/test/application/level-time.test.ts',
          // It places pieces on `hex()` cells (the input), and its `then...` steps compare a `Score`, a `LineCount` and an `Outcome`.
          '**/test/application/lines-business-rules.test.ts',
          // Its `then...` steps compare the loaded high score with a `Score`.
          '**/test/application/load-progress.test.ts',
          // It slides along a `HexAxis` with a `Chance` of a 4 (the input), and its `then...` steps compare a `Score` and an `Outcome`.
          '**/test/application/merge-business-rules.test.ts',
          // It builds the `Slide` that the case plays and the `hex()` cells of its board: the input of the case.
          '**/test/application/merge-tile-values.test.ts',
          // It builds the moves that the cases play (the input), and its `then...` steps compare the event data.
          '**/test/application/move-events.test.ts',
          // It slides along a `HexAxis` (the input), and its `then...` steps compare an `Outcome` and a `LineCount`.
          '**/test/application/move-result-events.test.ts',
          // Its `then...` steps compare a `ClearedStacks`, a `TileCount`, a `Moves`, a `Score` and an `Outcome`.
          '**/test/application/sort-business-rules.test.ts',
          // Its `then...` steps compare the points and the scores with a `Score`.
          '**/test/application/turn-points.test.ts',
          // Its `then...` steps compare the answer with an `Outcome` and an `ElapsedTime`.
          '**/test/application/undo-move.test.ts',
        ],
        rules: {
          'no-restricted-imports': 'off',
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
