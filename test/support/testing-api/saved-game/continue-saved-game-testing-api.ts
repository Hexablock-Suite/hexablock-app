import type { MoveResult } from '../../../../src/application/game/move-result';
import { textCatalog } from '../../../../src/adapters/texts/text-catalog';
import { FailureCode, Result } from '../../../../src/application/result';
import { errorOf, valueOf } from '../../application/game-use-cases';
import { delivered } from '../../engine/value-receiver';
import { GameIdMother } from '../../mothers/game-id-mother';
import { LevelMother } from '../../mothers/level-mother';
import type { RecordChange, RecordData } from '../../mothers/saved-record-mother';
import { savedGameKeyOf, SavedGameTestingApi } from './saved-game-testing-api';

type Answer = Result<MoveResult<unknown, unknown>>;

// One saved record of a variant and the board that it replays to.
export interface SavedGameFixture {
  readonly record: RecordData;
  readonly board: unknown;
}

// The key prefix of the counters of the achievements.
const COUNTERS = 'achievement-counters:';

// An input that the controls or a key of the web send to the open game screen.
export type ScreenInput = 'move' | 'undo' | 'redo';

// Lets every pending step of the app run.
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

// The Testing API of `FindSavedGame` and `ContinueSavedGame` (#530), over the composition root
// of the saved game. A restart builds a new root over the same stores, at a later time, so its
// random source gives other draws.
export class ContinueSavedGameTestingApi extends SavedGameTestingApi {
  protected atTheStop: unknown;
  private readonly states: unknown[] = [];
  private nextMoves: unknown[] = [];
  private replayed = 0;
  private counted = { writes: 0, texts: [] as (string | undefined)[] };

  // --- Given

  // No accepted action has been saved, so FindSavedGame must find no continuation.
  givenAGameWithNoAcceptedMove(): this {
    return this.arrange(async () => {
      await this.whenTheGameStarts();
      await this.whenAMoveOffTheBoardIsPlayed();
      this.thenItFailsWith('move-rejected');
    });
  }

  // A device with no secure storage, as the web build: no player can sign in on it.
  givenADeviceWithNoSecureStorage(): this {
    return this.arrange(() => this.secrets.haveNoStorage());
  }

  // The secure storage keeps `text` as the session: a text that the app cannot read as a session.
  givenTheKeptSessionText(text: string): this {
    return this.arrange(() => this.secrets.set('session', text));
  }

  // A game with `count` accepted moves.
  givenAGameWithPlayedMoves(count: number): this {
    return this.arrange(async () => {
      await this.whenTheGameStarts();
      this.thenItSucceeds();
      for (let i = 0; i < count; i += 1) await this.accept();
    });
  }

  // A game with a pending score above 0. The score shown and the text of the saved game are noted.
  givenASavedGame(): this {
    return this.givenAGameInProgress().arrange(async () => {
      await this.accept();
      this.givenTheShownScoreIsNoted().givenTheSavedGameTextIsNoted();
    });
  }

  // A game with some moves, and with an undo in Hexa Merge, the one game of the two with an undo.
  // It is noted, it plays on with no restart, and then the app restarts.
  givenAGameLeftInPlay(): this {
    this.givenAGameWithPlayedMoves(2);
    if (this.gameId.equals(GameIdMother.merge())) this.givenTheMoveIsUndone();
    return this.givenAPlayedMove().givenMovesPlayedAhead(3).givenTheAppHasRestarted();
  }

  givenTheMoveIsUndone(): this {
    return this.arrange(async () => {
      await this.whenTheMoveIsUndone();
      this.thenItSucceeds();
    });
  }

  // Notes the state of the running game, plays `count` moves with no restart, notes each state
  // and puts back the record of before those moves.
  givenMovesPlayedAhead(count: number): this {
    return this.arrange(async () => {
      const record = this.savedText();
      this.atTheStop = this.stateNow();
      const from = this.accepted.length;
      for (let i = 0; i < count; i += 1) {
        await this.accept();
        this.states.push(this.stateNow());
      }
      this.nextMoves = this.accepted.slice(from);
      await this.store.set(savedGameKeyOf(this.gameId, this.figure), record);
    });
  }

  // Plays moves until a move counts for an achievement, then plays on until a move writes no
  // counter, and notes the saved counters.
  givenAMoveCountedForAnAchievement(): this {
    return this.arrange(async () => {
      let writes: number;
      do {
        writes = this.store.writesOf(COUNTERS).length;
        await this.accept();
        await settle();
      } while (writes === 0 || writes < this.store.writesOf(COUNTERS).length);
      this.counted = this.counters();
    });
  }

  // Plays the first `count` moves that were played ahead, on the running game.
  givenTheMovesAheadArePlayedAgain(count: number): this {
    return this.arrange(async () => {
      for (let i = 0; i < count; i += 1) valueOf(await this.playTheNextMoveAhead());
    });
  }

  // Writes `alter` of the record of the saved game over it.
  givenTheRecordIsAltered(alter: RecordChange): this {
    return this.arrange(() => {
      const altered = alter(JSON.parse(this.savedText()) as RecordData);
      return this.store.set(savedGameKeyOf(this.gameId, this.figure), altered);
    });
  }

  givenTheSavedGameIsContinued(): this {
    return this.arrange(async () => {
      valueOf(await this.continueTheSavedGame());
    });
  }

  // The player asked to continue a saved game that cannot be continued.
  givenTheContinueHasFailed(): this {
    return this.arrange(async () => {
      errorOf(await this.continueTheSavedGame());
    });
  }

  // The saved game of before the new game ended, and the sync that the end handed back ran.
  givenTheLeftGameIsEndedAndSynced(): this {
    return this.arrange(async () => {
      await this.whenTheLeftGameIsEnded();
      await this.whenThePendingSyncRuns();
    });
  }

  // The next read of the saved game fails, and the read after it works.
  givenTheNextReadOfTheSavedGameFails(): this {
    return this.arrange(() => this.store.refuseNextReadOf('saved-game:'));
  }

  // The game screen opened on a saved game that it cannot read, and it offers to try again.
  givenTheScreenOpensOnAnUnreadGame(levelId?: string): this {
    return this.arrange(async () => {
      (await this.whenTheGameScreenOpens(levelId)).thenTheScreenAsksAboutAnUnreadGame();
    });
  }

  // The game screen opened on a level that the progress keeps locked.
  givenTheScreenOpensOnALockedLevel(levelId: string): this {
    return this.arrange(async () => {
      (await this.whenTheGameScreenOpens(levelId)).thenTheScreenShowsTheLockedLevel();
    });
  }

  // The game screen of `levelId` opened, and its search for the saved game waits for the disk.
  givenTheScreenStillLooksForTheSavedGame(levelId: string): this {
    return this.arrange(async () => {
      const held = this.store.holdNextReadOf('saved-game:');
      await this.openScreen(LevelMother.id(levelId));
      this.slow = { held, call: Promise.resolve() };
    });
  }

  // The player answered «continue», and the read of the saved game waits for the disk.
  givenTheScreenStillContinuesTheSavedGame(): this {
    return this.arrange(async () => {
      const held = this.store.holdNextReadOf('saved-game:');
      this.slow = { held, call: this.opened().presenter.onContinue() };
      await settle();
    });
  }

  // The player answered «continue», and the read of the saved game failed.
  givenThePlayerContinuesAnUnreadGame(): this {
    return this.arrange(async () => {
      (await this.whenThePlayerContinuesOnTheScreen()).thenTheScreenAsksAboutAnUnreadGame();
    });
  }

  // The player answered «try again», and the screen found the saved game.
  givenThePlayerTriesAgainOnTheScreen(): this {
    return this.arrange(async () => {
      (await this.whenThePlayerContinuesOnTheScreen()).thenTheScreenAsksTheUsualQuestion();
    });
  }

  // The player answered «continue», and the screen shows the game.
  givenTheSavedGameIsContinuedOnTheScreen(): this {
    return this.arrange(async () => {
      (await this.whenThePlayerContinuesOnTheScreen())
        .thenTheScreenAsksToContinue(false)
        .thenTheScreenShowsABoard()
        .thenTheScreenShowsNoError();
    });
  }

  // The player answered the question of the screen with «new game».
  givenThePlayerChoosesANewGameOnTheScreen(): this {
    return this.arrange(async () => {
      this.thenTheScreenAsksToContinue(true);
      (await this.whenThePlayerChoosesANewGameOnTheScreen())
        .thenTheScreenAsksToContinue(false)
        .thenTheScreenShowsABoard();
    });
  }

  // The next read of the kept session fails, and the read after it works.
  givenTheNextReadOfTheSessionFails(): this {
    return this.arrange(() => this.secrets.refuseNextRead());
  }

  // --- When

  whenTheSavedGameIsLookedFor(): Promise<this> {
    return this.act(() => this.savedGame().findSavedGame.execute({}));
  }

  whenTheSavedGameIsContinued(): Promise<this> {
    return this.act(() => this.continueTheSavedGame());
  }

  // The player answers «continue» through `ContinueOrStartGame`.
  whenTheSavedGameIsContinuedOrANewGameStarts(): Promise<this> {
    return this.act(async () =>
      this.keep((await this.savedGame().continueOrStartGame.execute({})) as Answer),
    );
  }

  // The screen of the game opens through `OpenGame`, with the level of `levelId` if it has one.
  whenTheGameIsOpened(levelId?: string): Promise<this> {
    return this.act(async () => {
      const opened = await this.savedGame().openGame.execute(
        levelId === undefined ? {} : { levelId: LevelMother.id(levelId) },
      );
      if (opened.ok && !opened.value.saved) this.keep(Result.success(opened.value.started));
      return opened;
    });
  }

  // Plays the next move that was played ahead, on the running game.
  whenTheNextMoveAheadIsPlayedAgain(): Promise<this> {
    return this.act(() => this.playTheNextMoveAhead());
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

  // Sends `input` to the open game screen while the read of the saved game still waits.
  async whenAnInputArrivesBeforeTheReadEnds(input: ScreenInput, intent: unknown): Promise<this> {
    await this.arranged();
    await this.overlap(() => this.send(input, intent));
    await settle();
    return this;
  }

  // Sends `input` to the open game screen, with `intent` for a move.
  async whenAnInputArrivesOnTheScreen(input: ScreenInput, intent: unknown): Promise<this> {
    await this.arranged();
    await this.send(input, intent);
    await settle();
    return this;
  }

  // --- Then

  // The screen says that it cannot read the saved game, and offers to try again.
  thenTheScreenAsksAboutAnUnreadGame(): this {
    const texts = textCatalog.es;
    expect(this.opened().presenter.viewModel().question).toEqual({
      title: texts['play.saved.unread'],
      continue: texts['play.saved.retry'],
      newGame: texts['play.saved.new-game'],
    });
    return this;
  }

  thenTheScreenAsksTheUsualQuestion(): this {
    expect(this.opened().presenter.viewModel().question?.title).toBe(
      textCatalog.es['play.saved.question'],
    );
    return this;
  }

  thenTheScreenShowsNoBoard(): this {
    expect(this.opened().presenter.viewModel().cells).toEqual([]);
    return this;
  }

  thenTheScreenShowsTheLockedLevel(): this {
    expect(this.opened().presenter.viewModel().error).toBe(
      textCatalog.es['play.error.level-locked'],
    );
    return this;
  }

  thenTheScreenShowsTheMissingLevel(): this {
    expect(this.opened().presenter.viewModel().error).toBe(
      textCatalog.es['play.error.level-not-found'],
    );
    return this;
  }

  // `OpenGame` answered that a saved game waits, and it started no game.
  thenTheOpeningWaitsForTheAnswerOfThePlayer(waits: boolean): this {
    expect(this.value()).toEqual(expect.objectContaining({ saved: waits }));
    return this;
  }

  thenASavedGameIsFound(found: boolean): this {
    expect(this.value()).toEqual({ saved: found });
    return this;
  }

  thenTheGameIsAsNoted(): this {
    expect(this.stateNow()).toEqual(this.atTheStop);
    return this;
  }

  // The running game is as the same move left it when it was played ahead.
  thenTheMoveAnswersAsItDidWithNoRestart(): this {
    expect(this.replayed).toBeGreaterThan(0);
    expect(this.stateNow()).toEqual(this.states[this.replayed - 1]);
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

  // A counter is written after the answer of the move, so this step first lets each write end.
  async thenNoAchievementCounterIsWrittenAgain(): Promise<this> {
    await settle();
    expect(this.counted.writes).toBeGreaterThan(0);
    expect(this.counters()).toEqual(this.counted);
    return this;
  }

  thenTheLogKeepsTheFailureOf(useCase: string, code: string = FailureCode.loadFailed): this {
    const entry = this.log.entries.filter((candidate) => candidate.useCase === useCase).at(-1);
    expect(entry?.outcome).toBe('failure');
    expect(entry?.error?.code).toBe(code);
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

  // --- Parts

  protected async continueTheSavedGame(): Promise<Answer> {
    return this.keep((await this.savedGame().continueSavedGame.execute({})) as Answer);
  }

  private async playTheNextMoveAhead(): Promise<Answer> {
    if (this.replayed === this.nextMoves.length) throw new RangeError('No move is left to play.');
    const move = this.nextMoves[this.replayed];
    this.replayed += 1;
    return this.keep((await this.game().applyMove.execute({ move })) as Answer);
  }

  // The text of the saved game. A game with no saved game throws a RangeError.
  protected savedText(): string {
    const text = this.store.saved(savedGameKeyOf(this.gameId, this.figure));
    if (text === undefined) throw new RangeError('No saved game.');
    return text;
  }

  private send(input: ScreenInput, intent: unknown): Promise<void> {
    const { presenter } = this.opened();
    if (input === 'undo') return presenter.onUndo();
    if (input === 'redo') return presenter.onRedo();
    return presenter.onMove(intent as never);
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
