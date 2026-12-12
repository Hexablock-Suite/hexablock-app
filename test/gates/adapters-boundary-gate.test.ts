/** @jest-environment node */
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { stripVTControlCharacters } from 'node:util';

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
// The classification below closes the other side: an adapter that follows no group name class
// fails the gate until it joins a group or a declared role of neither group, even when it
// imports nothing and no dependency rule could see it. The rules match direct dependencies
// only, and no check gives a transitive guarantee: a path that crosses the groups through a
// file of neither group is no violation by design.

// Runs `depcruise` of the repository with the real configuration file, from `cwd`, as
// `pnpm arch` runs it over the real tree from the root of the repository. In a color terminal
// Jest starts each worker with FORCE_COLOR=1, and `depcruise` then writes color codes around
// the names of its message. The output loses those codes here, so the asserted text is the same
// on every machine (issue #851).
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
  return {
    status: result.status,
    output: stripVTControlCharacters(`${result.stdout}${result.stderr}`),
  };
}

// The root of one fixture tree, which mirrors `src/adapters/`.
function fixture(scenario: string): string {
  return path.join(repoRoot, 'test', 'fixtures', 'adapters-boundary', scenario);
}

// The adapters of neither group, with the role of each one (issue #779). The classification
// holds this list: an adapter that matches no group pattern and is not named here fails the
// gate, so the list is the one place where a file of neither group is declared.
const NEITHER_GROUP_ROLES: Record<string, string> = {
  'delivered.ts': 'the shared reader of the delivered values of both groups',
  'achievement-counter-listener.ts':
    'wiring: the listener that the event bus calls, which saves no record and shows no text',
  'game-event-bus.ts': 'wiring: the publisher of the move events',
  'game-event-listener.ts': 'wiring: the listener interface of the event bus',
  'level-game-factories.ts':
    'wiring: the factory port that joins a level with the factory of its game',
};

// The classification of the adapters of one tree: the file of each group, the declared files of
// neither group, and the files that no group and no role holds. The two group patterns come
// from the rules of the real configuration file, read by their name, so the classification
// stays synchronized with what the rules check; a configuration without one of the two rules
// makes the gate fail instead of skipping it.
type AdaptersClassification = {
  presentation: string[];
  data: string[];
  neither: string[];
  unclassified: string[];
};

// The two group patterns of the real configuration file.
function adaptersGroupPatterns(): { presentation: RegExp; data: RegExp } {
  const config = require(path.join(repoRoot, '.dependency-cruiser.cjs')) as {
    forbidden: readonly { name: string; from: { path: string } }[];
  };
  const patternOf = (name: string): RegExp => {
    const rule = config.forbidden.find((candidate) => candidate.name === name);
    if (rule === undefined) throw new RangeError(`The configuration holds no rule ${name}.`);
    return new RegExp(rule.from.path);
  };
  return {
    presentation: patternOf('adapters-presentation-no-data'),
    data: patternOf('adapters-data-no-presentation'),
  };
}

// Classifies every TypeScript file under `src/adapters/` of `root`: the folder of the real
// layer, or the `src/adapters/` mirror of a fixture tree. A file joins presentation or data by
// the pattern of its rule, or neither group by its declared role; any other file is
// unclassified, and a test that expects none of them fails on it.
function classifiedAdapters(root: string): AdaptersClassification {
  const { presentation, data } = adaptersGroupPatterns();
  const classification: AdaptersClassification = {
    presentation: [],
    data: [],
    neither: [],
    unclassified: [],
  };
  const files = readdirSync(path.join(root, 'src', 'adapters'), {
    recursive: true,
    encoding: 'utf8',
  })
    .filter((file) => /\.tsx?$/.test(file))
    .sort();
  for (const file of files) {
    const adapter = `src/adapters/${file.split(path.sep).join('/')}`;
    if (presentation.test(adapter)) classification.presentation.push(adapter);
    else if (data.test(adapter)) classification.data.push(adapter);
    else if (file in NEITHER_GROUP_ROLES) classification.neither.push(adapter);
    else classification.unclassified.push(adapter);
  }
  return classification;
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

  it('should_classify_every_real_adapters_file_as_a_group_or_a_declared_role_when_the_gate_classifies_the_real_layer', () => {
    const classification = classifiedAdapters(repoRoot);

    expect(classification.unclassified).toEqual([]);
    expect(classification.neither).toEqual(
      Object.keys(NEITHER_GROUP_ROLES)
        .map((file) => `src/adapters/${file}`)
        .sort(),
    );
  });

  it('should_fail_the_classification_when_a_new_adapters_file_matches_no_group', () => {
    const classification = classifiedAdapters(fixture('unclassified-adapter'));

    expect(classification.unclassified).toEqual(['src/adapters/sample-orphan.ts']);
  });
});
