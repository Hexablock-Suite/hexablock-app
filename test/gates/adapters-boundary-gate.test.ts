/** @jest-environment node */
import { spawnSync } from 'node:child_process';
import path from 'node:path';

import { repoRoot } from '../support/run-tool';

// Issue #779: the two groups of the adapters of layer 3 import no direct dependency from the
// other one. Presentation holds what a screen shows (presenters, state and move mappers, slide
// ways, the layout of board/ and the texts of texts/), and data holds what the app stores or
// fetches (repositories, records, codecs, section readers, stores, the session and api/). The
// gate runs the real `depcruise` of `pnpm arch` with the real configuration of the repository
// over the fixture trees of `test/fixtures/adapters-boundary/`. A fixture tree mirrors
// `src/adapters/`, so the configuration classifies its files as it classifies the real ones,
// and it holds no tsconfig of the repository (the root tsconfig excludes test/fixtures).
// The fixtures use names that no real tree has, so each failing case proves that a future
// adapter that follows a group name class fails, with no edit to the configuration.
// The rules match direct dependencies only, and no check gives a transitive guarantee: a path
// that crosses the groups through a file of neither group is no violation by design.

// Runs `depcruise` of the repository with the real configuration file, from `cwd`, as
// `pnpm arch` runs it over the real tree from the root of the repository.
function cruise(cwd: string, targets: string[]): { status: number | null; output: string } {
  const result = spawnSync(
    path.join(repoRoot, 'node_modules', '.bin', 'depcruise'),
    [
      '--config',
      path.join(repoRoot, '.dependency-cruiser.cjs'),
      '--output-type',
      'err',
      ...targets,
    ],
    { cwd, encoding: 'utf8' },
  );
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

// The root of one fixture tree, which mirrors `src/adapters/`.
function fixture(scenario: string): string {
  return path.join(repoRoot, 'test', 'fixtures', 'adapters-boundary', scenario);
}

describe('the adapters boundary gate (issue #779)', () => {
  it('should_fail_the_presentation_rule_when_a_presentation_adapter_imports_a_data_adapter', () => {
    const run = cruise(fixture('presentation-imports-data-value'), ['src']);

    expect(run.status).toBe(1);
    expect(run.output).toContain(
      'error adapters-presentation-no-data: src/adapters/sample-presenter.ts → src/adapters/sample-repository.ts',
    );
  });

  it('should_fail_the_presentation_rule_when_a_presentation_adapter_imports_a_data_adapter_only_as_a_type', () => {
    const run = cruise(fixture('presentation-imports-data-type'), ['src']);

    expect(run.status).toBe(1);
    expect(run.output).toContain(
      'error adapters-presentation-no-data: src/adapters/sample-presenter.ts → src/adapters/sample-repository.ts',
    );
  });

  it('should_fail_the_data_rule_when_a_data_adapter_imports_a_presentation_adapter', () => {
    const run = cruise(fixture('data-imports-presentation-value'), ['src']);

    expect(run.status).toBe(1);
    expect(run.output).toContain(
      'error adapters-data-no-presentation: src/adapters/sample-repository.ts → src/adapters/sample-presenter.ts',
    );
  });

  it('should_fail_the_data_rule_when_a_data_adapter_imports_a_presentation_adapter_only_as_a_type', () => {
    const run = cruise(fixture('data-imports-presentation-type'), ['src']);

    expect(run.status).toBe(1);
    expect(run.output).toContain(
      'error adapters-data-no-presentation: src/adapters/sample-repository.ts → src/adapters/sample-presenter.ts',
    );
  });

  it('should_report_no_violation_when_adapters_import_their_own_group_the_shared_helper_or_wiring_of_neither', () => {
    const run = cruise(fixture('adapters-import-their-own'), ['src']);

    expect(run.status).toBe(0);
    expect(run.output).toContain('no dependency violations found');
  });

  it('should_report_no_violation_when_the_real_adapters_import_as_their_groups_permit', () => {
    const run = cruise(repoRoot, ['src', 'app']);

    expect(run.status).toBe(0);
    expect(run.output).toContain('no dependency violations found');
  });
});
