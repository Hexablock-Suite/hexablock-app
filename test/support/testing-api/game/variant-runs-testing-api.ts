import type { BoardState } from '../../../../src/domain/engine/board/board-state';
import type { Cloneable } from '../../../../src/domain/engine/cloneable';
import type { IVariantFactory } from '../../../../src/domain/engine/factory/variant-factory';
import type { GameEventPublisher } from '../../../../src/application/ports/game-event-publisher';
import { Outcome } from '../../../../src/domain/engine/events/outcome';
import { Score } from '../../../../src/domain/shared/score';
import { ElapsedTime } from '../../../../src/domain/shared/elapsed-time';
import { Moves } from '../../../../src/domain/shared/moves';
import { gameUseCases, valueOf } from '../../application/game-use-cases';
import { RecordingPublisher } from '../../application/recording-publisher';
import { ThrowingPublisher } from '../../doubles/throwing-publisher';
import { CountingMatchIds } from '../../engine/match-id';
import { delivered } from '../../engine/value-receiver';
import { firstMoveOf, gameIdOf } from '../../engine/variant-game';
import { fitFactory, fitStateOf } from '../../variants/hexa-fit/fit-game';
import { linesFactory } from '../../variants/hexa-lines/lines-game';
import { mergeFactory } from '../../variants/hexa-merge/merge-game';
import { sortFactory } from '../../variants/hexa-sort/sort-game';
import { variantIdOf } from '../../variants/variant-id';
import {
  fitViewData,
  linesViewData,
  mergeViewData,
  sortViewData,
  viewData,
} from '../../variants/view-data';
import { TestingApi } from '../testing-api';
import { runningGameOf } from './game-handle';

// The match of the first game that `gameUseCases()` starts: its generator counts from 1.
const FIRST_MATCH = new CountingMatchIds().next();

// Starts one game and plays its first valid move. It reads only `IVariantFactory`.
async function startAndPlayOnce<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
  TPiece,
>(factory: IVariantFactory<TCell, TCoord, TMove, TState, TPiece>) {
  const { games, startGame, applyMove } = gameUseCases(factory);
  const started = valueOf(await startGame.execute({}));
  const startState = games.running().snapshot();
  const startCells = startState.boardCopy().occupiedCells();
  const move = firstMoveOf(factory);
  const played = valueOf(await applyMove.execute({ move }));
  const after = games.running().snapshot();
  return { gameId: variantIdOf(gameIdOf(factory)), started, startState, startCells, played, after };
}

// One run of each of the four variants. Each key keeps the types of its variant.
async function playEachVariant() {
  return {
    lines: await startAndPlayOnce(linesFactory()),
    fit: await startAndPlayOnce(fitFactory()),
    sort: await startAndPlayOnce(sortFactory()),
    merge: await startAndPlayOnce(mergeFactory()),
  };
}

type Runs = Awaited<ReturnType<typeof playEachVariant>>;

// Starts one game and plays `undefined` and then `null` as the move.
async function playNoMove<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
  TPiece,
>(factory: IVariantFactory<TCell, TCoord, TMove, TState, TPiece>) {
  const { games, startGame, applyMove } = gameUseCases(factory);
  valueOf(await startGame.execute({}));
  const probe = firstMoveOf(factory);
  const before = runningGameOf(games, probe);
  const ok: boolean[] = [];
  for (const move of [undefined, null]) {
    ok.push((await applyMove.execute({ move: move as TMove })).ok);
  }
  return { ok, before, after: runningGameOf(games, probe) };
}

// The answers to the first Fit move and to one more move, as code and message.
async function twoMoves(events: GameEventPublisher) {
  const factory = fitFactory();
  const { startGame, applyMove } = gameUseCases(factory, events);
  valueOf(await startGame.execute({}));
  const move = firstMoveOf(factory);
  const answers = [];
  for (let call = 0; call < 2; call += 1) {
    const result = await applyMove.execute({ move });
    answers.push(
      result.ok
        ? ['success', result.value.outcome]
        : ['failure', result.error.code, result.error.message],
    );
  }
  return answers;
}

// A run with the count of the spaces that the answer of the played move names.
async function freeSpacesRun<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
  TPiece,
>(factory: IVariantFactory<TCell, TCoord, TMove, TState, TPiece>) {
  const run = await startAndPlayOnce(factory);
  const named = [...run.played.freeSpaces, ...run.played.cells.map(([at]) => at)];
  return {
    ...run,
    named: named.length,
    distinct: new Set(named.map((at) => delivered(run.after.boardCopy().key(at)))).size,
    spaces: run.after.boardCopy().coordinates().length,
  };
}

// Tries to change each list and each field of a payload, in depth.
// A frozen part refuses the write: a list method throws, and a field write does nothing
// because jest-expo compiles in sloppy mode. A class instance is a value object or a view
// that never changes (classes.md decisions 6 and 29, issue #245), so this function does not
// go inside it.
function tryToChange(payload: unknown): void {
  if (Array.isArray(payload)) {
    payload.forEach(tryToChange);
    try {
      payload.pop();
    } catch {
      return;
    }
    return;
  }
  if (typeof payload !== 'object' || payload === null) return;
  if (Object.getPrototypeOf(payload) !== Object.prototype) return;
  const fields = payload as Record<string, unknown>;
  for (const name of Object.keys(fields)) {
    tryToChange(fields[name]);
    try {
      fields[name] = 'changed';
    } catch {
      continue;
    }
  }
}

// Starts one game, tries to change the payload of the answer and reads the running game.
async function changedPayloadRun<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
  TPiece,
>(factory: IVariantFactory<TCell, TCoord, TMove, TState, TPiece>) {
  const { games, startGame } = gameUseCases(factory);
  const started = valueOf(await startGame.execute({}));
  const probe = firstMoveOf(factory);
  const read = () => [runningGameOf(games, probe), viewData(games.running().snapshot().view())];
  const before = read();
  tryToChange(started.payload);
  return { before, after: read() };
}

// The Testing API of `StartGame` and `ApplyMove` over the four variants, which run through one
// code path (issue 100, APP-FR-03, classes.md decisions 9, 28 and 29, issue #495).
export class VariantRunsTestingApi extends TestingApi<unknown> {
  private runs: Runs | undefined;
  private spaceRuns: Awaited<ReturnType<typeof freeSpacesRun>>[] = [];
  private refused: Awaited<ReturnType<typeof playNoMove>>[] = [];
  private changed: Awaited<ReturnType<typeof changedPayloadRun>>[] = [];
  private withFailingPublisher: unknown[] = [];
  private withWorkingPublisher: unknown[] = [];

  async whenEachVariantStartsAndPlaysOnce(): Promise<this> {
    await this.arranged();
    this.runs = await playEachVariant();
    return this;
  }

  async whenEachVariantStartsAndPlaysWithItsSpacesCounted(): Promise<this> {
    await this.arranged();
    this.spaceRuns = [
      await freeSpacesRun(linesFactory()),
      await freeSpacesRun(fitFactory()),
      await freeSpacesRun(sortFactory()),
      await freeSpacesRun(mergeFactory()),
    ];
    return this;
  }

  async whenEachVariantIsAskedToPlayNoMove(): Promise<this> {
    await this.arranged();
    this.refused = [
      await playNoMove(linesFactory()),
      await playNoMove(fitFactory()),
      await playNoMove(sortFactory()),
      await playNoMove(mergeFactory()),
    ];
    return this;
  }

  async whenACallerTriesToChangeThePayloadOfEachVariant(): Promise<this> {
    await this.arranged();
    this.changed = [
      await changedPayloadRun(linesFactory()),
      await changedPayloadRun(fitFactory()),
      await changedPayloadRun(sortFactory()),
      await changedPayloadRun(mergeFactory()),
    ];
    return this;
  }

  // The first Fit move and one more, once with a publisher that fails and once with one that
  // takes every event.
  async whenTwoFitMovesArePlayedWithAFailingAndAWorkingPublisher(): Promise<this> {
    await this.arranged();
    this.withFailingPublisher = await twoMoves(new ThrowingPublisher());
    this.withWorkingPublisher = await twoMoves(new RecordingPublisher());
    return this;
  }

  // The game id, the outcome of the start and the outcome of the move of each variant. An outcome
  // is its text, such as `'playing'`.
  thenTheGamesAndOutcomesAre(...expected: [string, string, string][]): this {
    expect(this.all().map((r) => [r.gameId, r.started.outcome, r.played.outcome])).toEqual(
      expected.map(([gameId, start, move]) => [gameId, Outcome.of(start), Outcome.of(move)]),
    );
    return this;
  }

  // `outcome` is the text of the outcome of each start, such as `'playing'`.
  thenEachAnswerShowsTheSavedState(outcome: string): this {
    const playing = Outcome.of(outcome);
    for (const run of this.all()) {
      // Fit and Sort count their moves, and Lines and Merge count none (D26, #180).
      const counts = run.gameId === 'hexa-fit' || run.gameId === 'hexa-sort';
      // Fit wins with its one move, so only the Merge game keeps a move to undo.
      const hasUndo = run.gameId === 'hexa-fit' || run.gameId === 'hexa-merge';
      // Fit and Sort are timed (#46), and this clock does not move.
      const time = counts ? { elapsedMs: ElapsedTime.ofMs(0) } : {};
      const movesAt = (count: number) => (counts ? { moves: Moves.of(count) } : {});
      // A view keeps its fields private, so the test compares the data that it delivers.
      expect({ ...run.started, payload: viewData(run.started.payload) }).toEqual({
        cells: run.startCells,
        freeSpaces: run.startState.boardCopy().freeSpaces(),
        score: Score.of(0),
        outcome: playing,
        canUndo: false,
        canRedo: false,
        hasUndo,
        payload: viewData(run.startState.view()),
        ...time,
        ...movesAt(0),
      });
      // The events and the points of the turn are no part of the saved state: they have their own
      // cases (#189, #294).
      const { events: _events, points: _points, ...played } = run.played;
      expect({ ...played, payload: viewData(played.payload) }).toEqual({
        cells: run.after.boardCopy().occupiedCells(),
        freeSpaces: run.after.boardCopy().freeSpaces(),
        score: run.after.scoreSoFar(),
        outcome: run.played.outcome,
        canUndo: run.gameId === 'hexa-merge',
        canRedo: false,
        hasUndo,
        payload: viewData(run.after.view()),
        ...time,
        ...movesAt(1),
      });
    }
    return this;
  }

  thenTheMergeStartCarriesCells(count: number): this {
    expect(this.runs!.merge.started.cells).toHaveLength(count);
    return this;
  }

  thenEveryNoMoveFailsAndKeepsTheGame(): this {
    for (const run of this.refused) {
      expect(run.ok).toEqual([false, false]);
      expect(run.after).toEqual(run.before);
    }
    expect(this.refused).toHaveLength(4);
    return this;
  }

  thenBothPublishersGiveTheSameAnswers(): this {
    expect(this.withFailingPublisher).toEqual(this.withWorkingPublisher);
    return this;
  }

  // A success gives the text of its outcome, such as `'victory'`. A failure gives its code and text.
  thenTheAnswersWithTheWorkingPublisherAre(
    ...expected: (['success', string] | ['failure', string, string])[]
  ): this {
    expect(this.withWorkingPublisher).toEqual(
      expected.map((answer) =>
        answer[0] === 'success' ? ['success', Outcome.of(answer[1])] : answer,
      ),
    );
    return this;
  }

  thenEveryAnswerNamesTheFreeSpacesOfTheSavedBoard(): this {
    for (const run of this.spaceRuns) {
      expect(run.started.freeSpaces).toEqual(run.startState.boardCopy().freeSpaces());
      expect(run.played.freeSpaces).toEqual(run.after.boardCopy().freeSpaces());
      expect([run.named, run.distinct]).toEqual([run.spaces, run.spaces]);
    }
    expect(this.spaceRuns).toHaveLength(4);
    return this;
  }

  // The Merge run is the last of the four.
  thenTheMergeStartOffersFreeSpaces(count: number): this {
    expect(this.spaceRuns[3]!.started.freeSpaces).toHaveLength(count);
    return this;
  }

  // Each view goes to the helper of its variant, so `pnpm typecheck` also proves that
  // the state types the payload. A view delivers its data to a receiver (issue #245).
  thenEachPayloadFieldHasTheValueOfItsState(placed: unknown[]): this {
    const { lines, fit, sort, merge } = this.runs!;
    expect(linesViewData(lines.started.payload).tray).toEqual(lines.startState.trayPieces());
    expect(linesViewData(lines.played.payload).tray).toEqual(lines.after.trayPieces());

    // The photo gives no tray, so a state built again from it answers the queries.
    const fitStart = fitStateOf(fit.startState, fitFactory().createPieceSource(), FIRST_MATCH);
    const fitAfter = fitStateOf(fit.after, fitFactory().createPieceSource(), FIRST_MATCH);
    const fitStarted = fitViewData(fit.started.payload);
    const fitPlayed = fitViewData(fit.played.payload);
    expect(fitStarted.remaining).toEqual(fitStart.remaining());
    expect(fitStarted.placed).toEqual(fitStart.placed());
    expect(fitPlayed.remaining).toEqual(fitAfter.remaining());
    expect(fitPlayed.placed).toEqual(fitAfter.placed());
    expect(fitAfter.placed()).toEqual(placed);

    const sortStarted = sortViewData(sort.started.payload);
    const sortPlayed = sortViewData(sort.played.payload);
    expect(sortStarted.tray).toEqual(sort.startState.trayStacks());
    expect(sortStarted.goalsDone).toEqual(sort.startState.goalsReached());
    expect(sortStarted.goalsNeeded).toEqual(sort.startState.goal());
    expect(sortPlayed.tray).toEqual(sort.after.trayStacks());
    expect(sortPlayed.goalsDone).toEqual(sort.after.goalsReached());
    expect(sortPlayed.goalsNeeded).toEqual(sort.after.goal());
    expect(sort.after.trayStacks()).not.toEqual(sort.startState.trayStacks());

    expect(mergeViewData(merge.started.payload).targetReached).toBe(
      merge.startState.hasReachedTarget(),
    );
    expect(mergeViewData(merge.played.payload).targetReached).toBe(merge.after.hasReachedTarget());
    return this;
  }

  // The sorted field names of the answer to the move, of Lines, Fit, Sort and Merge.
  thenThePlayedAnswersHaveTheFields(...expected: string[][]): this {
    expect(this.all().map((run) => Object.keys(run.played).sort())).toEqual(expected);
    return this;
  }

  thenTheLinesMoveAnswers(expected: object): this {
    const lines = this.runs!.lines.played;
    expect({ ...lines, payload: linesViewData(lines.payload) }).toEqual(expected);
    return this;
  }

  thenTheFitMoveAnswers(expected: object): this {
    const fit = this.runs!.fit.played;
    expect({ ...fit, payload: fitViewData(fit.payload) }).toEqual(expected);
    return this;
  }

  thenTheSortMoveAnswers(expected: object): this {
    const sort = this.runs!.sort.played;
    expect({ ...sort, payload: sortViewData(sort.payload) }).toEqual(expected);
    return this;
  }

  thenTheMergeMoveAnswers(expected: object): this {
    const merge = this.runs!.merge.played;
    expect({ ...merge, payload: mergeViewData(merge.payload) }).toEqual(expected);
    return this;
  }

  thenEveryRunningGameIsUnchanged(): this {
    for (const run of this.changed) expect(run.after).toEqual(run.before);
    expect(this.changed).toHaveLength(4);
    return this;
  }

  // The game id, `hasUndo` and `canUndo` of the start, and `hasUndo`, `canUndo` and `canRedo`
  // of the move of each variant.
  thenTheUndoReportsAre(...expected: (string | boolean)[][]): this {
    expect(
      this.all().map((run) => [
        run.gameId,
        run.started.hasUndo,
        run.started.canUndo,
        run.played.hasUndo,
        run.played.canUndo,
        run.played.canRedo,
      ]),
    ).toEqual(expected);
    return this;
  }

  private all() {
    const { lines, fit, sort, merge } = this.runs!;
    return [lines, fit, sort, merge];
  }
}
