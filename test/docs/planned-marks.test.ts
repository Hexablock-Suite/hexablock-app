/** @jest-environment node */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { repoRoot } from '../support/run-tool';

// A mark «planned» says that a view draws a thing that the code does not have. A class view draws
// only what the code has, so the model carries no such mark (docs/architecture/classes.md,
// decision 74). When the code has the thing and the generator does not read it, its entry goes in
// the key `confirmed` of docs/architecture/classes.config.json. The generated part files of the
// class text list every type of the model once, so this gate reads them. `pnpm diagrams:check`
// keeps them in step with the code and the views.
const textFolder = 'docs/architecture/classes/text';

// The names of the generated part files, such as `part-engine.md`.
function partFiles(): string[] {
  return readdirSync(path.join(repoRoot, textFolder))
    .filter((name) => /^part-.+\.md$/.test(name))
    .sort();
}

// The words of a Mermaid arrow, as the list form of a line writes them.
const arrowKinds: Record<string, string> = {
  '-->': 'use',
  '..|>': 'implements',
  '--|>': 'extends',
  'o--': 'aggregation',
  '*--': 'composition',
};

// A line label marks a planned line as `planned` alone, or with ` · planned` at its end.
function plannedLabel(label: string | undefined): string | undefined {
  if (label === undefined) return undefined;
  if (label === 'planned') return '';
  return label.endsWith(' · planned') ? label.slice(0, -' · planned'.length) : undefined;
}

// Returns the name of a planned line: `<from> <kind> <to>`, and `: <label>` when the label has
// more than the mark.
function lineMark(from: string, kind: string, to: string, label: string | undefined): string[] {
  const rest = plannedLabel(label);
  if (rest === undefined) return [];
  return [`${from} ${kind} ${to}${rest === '' ? '' : `: ${rest}`}`];
}

// Returns each planned mark of one part file. A planned type is a table row whose file column
// says `planned`. A planned member starts with «planned» or «Sprint N» in a class of a diagram.
// A planned line is a Mermaid arrow or a list entry with a planned label.
function marksOf(text: string): string[] {
  let owner = '';
  return text.split('\n').flatMap((line) => {
    const opened = /^\s*class ([A-Za-z0-9_]+)/.exec(line);
    if (opened) {
      owner = opened[1];
      return [];
    }
    const member = /^\s+«(?:planned|Sprint \d+)» (.+)$/.exec(line);
    if (member) return [`${owner} member ${member[1]}`];
    const row = /^\| `([^`]+)` \|(?:[^|]*\|){4} planned \|/.exec(line);
    if (row) return [`type ${row[1]}`];
    const listed = /^- `([^`]+)` (\S+) `([^`]+)`(?:: `(.*)`)?$/.exec(line);
    if (listed) return lineMark(listed[1], listed[2], listed[3], listed[4]);
    const arrow = /^(\S+) (-->|\.\.\|>|--\|>|o--|\*--) (\S+)(?: : (.*))?$/.exec(line);
    if (arrow) return lineMark(arrow[1], arrowKinds[arrow[2]], arrow[3], arrow[4]);
    return [];
  });
}

// Returns each planned mark of the generated text once, in a stable order.
function plannedMarks(): string[] {
  const marks = partFiles().flatMap((name) =>
    marksOf(readFileSync(path.join(repoRoot, textFolder, name), 'utf8')),
  );
  return [...new Set(marks)].sort();
}

// One part file with a planned type, a planned member and two planned lines.
const sample = [
  'classDiagram',
  '  class GamePresenter {',
  '    «Sprint 4» +onEvent(event: GameEvent) void',
  '    +viewModel() GameViewModel',
  '  }',
  'GamePresenter ..|> GameEventListener : planned',
  'GamePresenter --> StateMapper : mapper 1',
  '| `decorate` | module | 0 | 1 | - | planned |',
  '| `GamePresenter` | class | 14 | 12 | - | src/adapters/game-presenter.ts |',
  '- `CompositionRoot` use `decorate`: `uses · planned`',
].join('\n');

describe('planned marks of the class model', () => {
  it('should_list_no_mark_when_the_generated_text_draws_only_the_code', () => {
    expect(partFiles()).not.toEqual([]);
    expect(plannedMarks()).toEqual([]);
  });

  it('should_name_each_mark_when_a_text_draws_planned_design', () => {
    expect(marksOf(sample)).toEqual([
      'GamePresenter member +onEvent(event: GameEvent) void',
      'GamePresenter implements GameEventListener',
      'type decorate',
      'CompositionRoot use decorate: uses',
    ]);
  });
});
