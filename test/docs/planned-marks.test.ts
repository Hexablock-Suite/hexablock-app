/** @jest-environment node */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { repoRoot } from '../support/run-tool';

// A dashed box «planned», a «planned» member and a line marked `planned` are design that the views
// draw and the generator does not see in the code (docs/architecture/classes.md, «Whole model in
// draw.io»). Each one needs a reason (#812). The generated part files of the class text list every
// type of the model once, so this gate reads them. `pnpm diagrams:check` keeps them in step with the
// code and the views.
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

// Each entry names one planned mark as plannedMarks() writes it, and the reason to keep it.
// docs/architecture/classes.md gives the same reasons in «Whole model in draw.io».
type PlannedMark = { mark: string; reason: string };

const markReasons: PlannedMark[] = [
  {
    mark: 'AccountScreen member -presenter: AccountPresenter',
    reason:
      'The route reaches AccountPresenter through useAccount(), a function of another file, and keeps it in no attribute.',
  },
  {
    mark: 'AccountScreen use AccountPresenter: presenter 1',
    reason:
      'The route reaches AccountPresenter through useAccount(), a function of another file, which the generator does not read.',
  },
  {
    mark: 'AchievementsScreen member -presenter: AchievementsPresenter',
    reason:
      'The route reaches AchievementsPresenter through useAchievements(), a function of another file, and keeps it in no attribute.',
  },
  {
    mark: 'AchievementsScreen use AchievementsPresenter: presenter 1',
    reason:
      'The route reaches AchievementsPresenter through useAchievements(), a function of another file, which the generator does not read.',
  },
  {
    mark: 'ApplyMove use Board: OCCUPIEDCELLS(), FREESPACES()',
    reason:
      'ApplyMove reads the cells and the free spaces through moveResultOf() of move-result.ts, another file, over a ReadonlyBoard.',
  },
  {
    mark: 'CompositionRoot use ApiClient: drivers.api',
    reason:
      'The root types drivers.api with the transport interfaces, and CompositionRootProvider passes an ApiClient.',
  },
  {
    mark: 'CompositionRoot use ConsoleLogger: «create»',
    reason:
      'The root creates ConsoleLogger in the default value of a constructor parameter, which the generator does not read.',
  },
  {
    mark: 'CompositionRoot use accountUseCases: uses',
    reason:
      'The root calls buildAccountUseCases(). A module of plain functions, account-use-cases.ts, is no class, interface, type alias or function component, so the generator gives it no code type (#707).',
  },
  {
    mark: 'CompositionRoot use decorate: uses',
    reason:
      'The root calls sessionAspect(). A module of plain functions, decorate.ts, is no class, interface, type alias or function component, so the generator gives it no code type (#707).',
  },
  {
    mark: 'CompositionRoot use gameUseCases: uses',
    reason:
      'The root calls buildGameUseCases() and savedGameUseCasesOf(). A module of plain functions, game-use-cases.ts, is no class, interface, type alias or function component, so the generator gives it no code type (#707).',
  },
  {
    mark: 'CompositionRoot use leaderboardUseCases: uses',
    reason:
      'The root calls buildLeaderboardUseCases(). A module of plain functions, leaderboard-use-cases.ts, is no class, interface, type alias or function component, so the generator gives it no code type (#707).',
  },
  {
    mark: 'FitRules implements IGameRules',
    reason:
      'FitRules extends BaseGameRules, which implements IGameRules, so the realization is indirect.',
  },
  {
    mark: 'GamePresenter implements GameEventListener',
    reason: 'Design of view ad-3-events that the code does not have yet.',
  },
  {
    mark: 'GamePresenter member +onEvent(event: GameEvent) void',
    reason:
      'The «Sprint 4» member of the planned realization of GameEventListener in view ad-3-events.',
  },
  {
    mark: 'GamePresenter use ResultPresenter: ended 0..1',
    reason:
      'GamePresenter keeps its listener as a GameEndListener, and the root gives it the ResultPresenter of the session.',
  },
  {
    mark: 'GameScreen member -controls: MoveControls',
    reason:
      'The route reaches MoveControls through GameStage, a component of another file, and keeps it in no attribute.',
  },
  {
    mark: 'GameScreen member -presenter: GamePresenter',
    reason:
      'The route reaches GamePresenter through useGameSession(), a function of another file, and keeps it in no attribute.',
  },
  {
    mark: 'GameScreen use BoardView: RENDERS',
    reason:
      'The route renders BoardView through GameStage, a component of another file, which the generator does not read.',
  },
  {
    mark: 'GameScreen use GameViewModel: READS',
    reason:
      'The route reads GameViewModel through useGameSession(), a function of another file, which the generator does not read.',
  },
  {
    mark: 'GameScreen use MoveControls: controls 1',
    reason:
      'The route reaches MoveControls through GameStage, a component of another file, which the generator does not read.',
  },
  {
    mark: 'LeaderboardGateway use LeaderboardFailure: THROWS',
    reason:
      'The contract of the port says in a comment that a known failure throws this error, and a signature names no thrown type.',
  },
  {
    mark: 'LinesRules implements IGameRules',
    reason:
      'LinesRules extends BaseGameRules, which implements IGameRules, so the realization is indirect.',
  },
  {
    mark: 'MergeRules implements IGameRules',
    reason:
      'MergeRules extends BaseGameRules, which implements IGameRules, so the realization is indirect.',
  },
  {
    mark: 'ResultPresenter implements GameEndListener',
    reason:
      'ResultPresenter has no implements clause, because TypeScript matches a type by its shape.',
  },
  {
    mark: 'SortRules implements IGameRules',
    reason:
      'SortRules extends BaseGameRules, which implements IGameRules, so the realization is indirect.',
  },
  {
    mark: 'StartGame use Board: OCCUPIEDCELLS(), FREESPACES()',
    reason:
      'StartGame reads the cells and the free spaces through moveResultOf() of move-result.ts, another file, over a ReadonlyBoard.',
  },
  {
    mark: 'UndoMove use Board: OCCUPIEDCELLS(), FREESPACES()',
    reason:
      'UndoMove reads the cells and the free spaces through moveResultOf() of move-result.ts, another file, over a ReadonlyBoard.',
  },
  {
    mark: 'absentCollaborators use GamePresenter: uses',
    reason:
      'The null objects take the types BestScoreSource and SavedGameUseCases of game-presenter.ts. A module of plain functions, absent-collaborators.ts, is no class, interface, type alias or function component, so the generator gives it no code type (#707).',
  },
  {
    mark: 'gameUseCases use InMemoryGameRepository: «create»',
    reason:
      'buildGameUseCases() creates the repository of a game with no saved game. A module of plain functions, game-use-cases.ts, is no class, interface, type alias or function component, so the generator gives it no code type (#707).',
  },
  {
    mark: 'type absentCollaborators',
    reason:
      'A module of plain functions, src/adapters/absent-collaborators.ts, is no class, interface, type alias or function component, so the generator gives it no code type (#707).',
  },
  {
    mark: 'type accountUseCases',
    reason:
      'A module of plain functions, src/infrastructure/account-use-cases.ts, is no class, interface, type alias or function component, so the generator gives it no code type (#707).',
  },
  {
    mark: 'type decorate',
    reason:
      'A module of plain functions, src/infrastructure/decorate.ts, is no class, interface, type alias or function component, so the generator gives it no code type (#707).',
  },
  {
    mark: 'type gameUseCases',
    reason:
      'A module of plain functions, src/infrastructure/game-use-cases.ts, is no class, interface, type alias or function component, so the generator gives it no code type (#707).',
  },
  {
    mark: 'type leaderboardUseCases',
    reason:
      'A module of plain functions, src/infrastructure/leaderboard-use-cases.ts, is no class, interface, type alias or function component, so the generator gives it no code type (#707).',
  },
];

describe('planned marks of the class model', () => {
  it('should_list_no_mark_when_every_planned_mark_has_a_reason', () => {
    const missing = plannedMarks().filter(
      (mark) => !markReasons.some((entry) => entry.mark === mark),
    );
    expect(missing).toEqual([]);
  });

  it('should_list_no_entry_when_each_entry_still_matches_a_planned_mark', () => {
    const found = plannedMarks();
    const stale = markReasons
      .filter((entry) => !found.includes(entry.mark))
      .map((entry) => entry.mark);
    expect(stale).toEqual([]);
  });
});
