import type { MoveResult } from '../../../../src/application/game/move-result';
import { FailureCode, type Result } from '../../../../src/application/result';
import { delivered } from '../../engine/value-receiver';
import { savedGameKeyOf, SavedGameTestingApi } from './saved-game-testing-api';

type Answer = Result<MoveResult<unknown, unknown>>;

// A saved record as plain data, so a test can alter one part of it.
export interface RecordData {
  version: number;
  // Only the record of a game with no levels has a pending score.
  pendingScore?: number;
  draw: number;
  actions: unknown[];
  score: number;
  occupiedSpaces: number;
  moves?: number;
  // Only the record of a level has its copy and its time.
  level?: { levelId: string; order: number; version: number; topology: string; section: unknown };
  elapsedMs?: number;
}

// One saved record of a variant and the board that it replays to.
export interface SavedGameFixture {
  readonly record: RecordData;
  readonly board: unknown;
}

// The key prefix of the counters of the achievements.
const COUNTERS = 'achievement-counters:';

// Lets every pending step of the app run.
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

// The Testing API of `FindSavedGame` and `ContinueSavedGame` (#530), over the composition root
// of the saved game. A restart builds a new root over the same stores, at a later time, so its
// random source gives other draws.
export class ContinueSavedGameTestingApi extends SavedGameTestingApi {
  private atTheStop: unknown;
  private readonly states: unknown[] = [];
  private nextMoves: unknown[] = [];
  private readonly replayed: unknown[] = [];
  private counted = { writes: 0, texts: [] as (string | undefined)[] };

  // --- When

  whenTheSavedGameIsLookedFor(): Promise<this> {
    return this.act(() => this.findSavedGame().execute({}));
  }

  whenTheSavedGameIsContinued(): Promise<this> {
    return this.act(async () => this.keep((await this.continueSavedGame().execute({})) as Answer));
  }

  // Notes the state of the running game, plays `count` moves with no restart, notes each state
  // and puts back the record of before those moves.
  async whenTheGameIsNotedAndPlayedAhead(count: number): Promise<this> {
    await this.arranged();
    const key = savedGameKeyOf(this.gameId, this.figure);
    const record = this.store.saved(key);
    if (record === undefined) throw new RangeError('No saved game to note.');
    this.atTheStop = this.stateNow();
    const from = this.accepted.length;
    for (let i = 0; i < count; i += 1) {
      await this.accept();
      this.states.push(this.stateNow());
    }
    this.nextMoves = this.accepted.slice(from);
    await this.store.set(key, record);
    return this;
  }

  // Plays the moves that were played ahead, on the running game.
  async whenTheMovesPlayedAheadArePlayed(): Promise<this> {
    await this.arranged();
    for (const move of this.nextMoves) {
      await this.act(async () =>
        this.keep((await this.game().applyMove.execute({ move })) as Answer),
      );
      this.replayed.push(this.stateNow());
    }
    return this;
  }

  async whenTheStateIsNoted(): Promise<this> {
    await this.arranged();
    this.atTheStop = this.stateNow();
    return this;
  }

  // Plays moves until a move counts for an achievement, then plays on until a move writes no
  // counter, and notes the saved counters.
  async whenAMoveCountsForAnAchievement(): Promise<this> {
    await this.arranged();
    let writes: number;
    do {
      writes = this.store.writesOf(COUNTERS).length;
      await this.accept();
      await settle();
    } while (writes === 0 || writes < this.store.writesOf(COUNTERS).length);
    this.counted = this.counters();
    return this;
  }

  // Writes `alter` of the record of the saved game over it.
  async whenTheRecordIsAltered(alter: (record: RecordData) => string): Promise<this> {
    await this.arranged();
    const key = savedGameKeyOf(this.gameId, this.figure);
    const text = this.store.saved(key);
    if (text === undefined) throw new RangeError('No saved game to alter.');
    await this.store.set(key, alter(JSON.parse(text) as RecordData));
    return this;
  }

  // Sends one slide to the open game screen, as a key of the web does.
  async whenAMoveArrivesOnTheScreen(): Promise<this> {
    await this.arranged();
    await this.opened().presenter.onMove({ toward: 'west' } as never);
    await settle();
    return this;
  }

  // Answers the question of the open game screen with «continue».
  async whenThePlayerContinuesOnTheScreen(): Promise<this> {
    await this.arranged();
    await this.opened().presenter.onContinue();
    await settle();
    return this;
  }

  // Answers the question of the open game screen with «new game».
  async whenThePlayerChoosesANewGameOnTheScreen(): Promise<this> {
    await this.arranged();
    await this.opened().presenter.onNewGame();
    await settle();
    return this;
  }

  // --- Then

  thenASavedGameIsFound(found: boolean): this {
    expect(this.value()).toEqual({ saved: found });
    return this;
  }

  thenTheGameIsAsNoted(): this {
    expect(this.stateNow()).toEqual(this.atTheStop);
    return this;
  }

  thenTheMovesAnswerAsTheyDidWithNoRestart(): this {
    expect(this.replayed).toEqual(this.states);
    expect(this.states.length).toBeGreaterThan(0);
    return this;
  }

  thenNoContinueOfferIsAnswered(): this {
    expect((this.value() as MoveResult<unknown, unknown>).offersToContinue).toBeUndefined();
    return this;
  }

  thenTheMoveCanBeUndone(can: boolean): this {
    expect(this.running().canUndo).toBe(can);
    return this;
  }

  thenNoAchievementCounterIsWrittenAgain(): this {
    expect(this.counted.writes).toBeGreaterThan(0);
    expect(this.counters()).toEqual(this.counted);
    return this;
  }

  thenTheScoreShownIs(score: number): this {
    expect(this.scoreShown()).toBe(score);
    return this;
  }

  thenTheLogKeepsTheFailureOf(useCase: string): this {
    const entry = this.log.entries.filter((candidate) => candidate.useCase === useCase).at(-1);
    expect(entry?.outcome).toBe('failure');
    expect(entry?.error?.code).toBe(FailureCode.loadFailed);
    return this;
  }

  thenTheScreenAsksToContinue(asks: boolean): this {
    expect(this.opened().presenter.viewModel().question !== undefined).toBe(asks);
    return this;
  }

  thenTheScreenDoesNotAskToSignIn(): this {
    expect(this.opened().presenter.viewModel().signIn).toBeUndefined();
    return this;
  }

  thenTheScreenShowsNoError(): this {
    expect(this.opened().presenter.viewModel().error).toBeUndefined();
    return this;
  }

  thenTheBoardIs(board: unknown): this {
    expect(this.boardNow()).toEqual(board);
    return this;
  }

  // --- Reads

  recordText(): string | undefined {
    return this.store.saved(savedGameKeyOf(this.gameId, this.figure));
  }

  // --- Parts

  private findSavedGame() {
    const { findSavedGame } = this.game();
    if (findSavedGame === undefined) throw new RangeError('The game has no saved game.');
    return findSavedGame;
  }

  private continueSavedGame() {
    const { continueSavedGame } = this.game();
    if (continueSavedGame === undefined) throw new RangeError('The game has no saved game.');
    return continueSavedGame;
  }

  // The board of the running game as plain data: each filled space, the score and the data of
  // the variant, as the state mapper of the game gives them to the screen.
  private boardNow() {
    const answer = this.running();
    const { mapper } = this.root.registry(this.figure).gameOf(this.gameId).screen;
    return {
      cells: answer.cells
        .map(([at, cell]) => JSON.stringify([plain(at), plain(mapper.toView(cell))]))
        .sort(),
      score: delivered(answer.score),
      payload: plain(mapper.toPayload(answer.payload)),
    };
  }

  // The board and what the player can do now.
  protected stateNow() {
    const { freeSpaces, canUndo, canRedo, outcome } = this.running();
    return {
      ...this.boardNow(),
      free: freeSpaces.map((at) => JSON.stringify(plain(at))).sort(),
      canUndo,
      canRedo,
      outcome,
    };
  }

  private counters() {
    return {
      writes: this.store.writesOf(COUNTERS).length,
      texts: [this.store.saved(`${COUNTERS}${delivered(this.gameId)}`)],
    };
  }
}

// `value` as plain data: a value object gives the value that it delivers.
function plain(value: unknown): unknown {
  if (typeof value !== 'object' || value === null) return value;
  if ('deliverTo' in value) return delivered(value as Parameters<typeof delivered>[0]);
  if (Array.isArray(value)) return value.map(plain);
  return Object.fromEntries(Object.entries(value).map(([name, part]) => [name, plain(part)]));
}
