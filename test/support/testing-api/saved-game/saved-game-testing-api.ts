import { ConsoleLogger } from '../../../../src/adapters/console-logger';
import { MergeMoveCodec } from '../../../../src/adapters/merge-move-codec';
import { SessionManager } from '../../../../src/adapters/session-manager';
import type { UseCaseLogEntry } from '../../../../src/application/aspects/logger';
import type { EndedSavedGame } from '../../../../src/application/game/end-saved-game';
import type { MoveResult } from '../../../../src/application/game/move-result';
import type { ProgressSummary } from '../../../../src/application/progress/progress-summary';
import { FailureCode, type Result } from '../../../../src/application/result';
import { Outcome } from '../../../../src/domain/engine/events/outcome';
import type { GeometryFactory } from '../../../../src/domain/engine/geometry/geometry-factory';
import { HexGeometry } from '../../../../src/domain/engine/geometry/hex-geometry';
import { SquareGeometry } from '../../../../src/domain/engine/geometry/square-geometry';
import { TriangleGeometry } from '../../../../src/domain/engine/geometry/triangle-geometry';
import type { LevelId } from '../../../../src/domain/progress/level-id';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { HexAxis } from '../../../../src/domain/engine/geometry/hex-topology';
import { TopologyId } from '../../../../src/domain/shared/topology-id';
import { Turns } from '../../../../src/domain/engine/geometry/turns';
import { PlaceFitPiece } from '../../../../src/domain/variants/hexa-fit/fit-move';
import { PieceId } from '../../../../src/domain/variants/hexa-fit/piece-id';
import type { GameSession } from '../../../../src/infrastructure/ui/screen-services';
import { PlacePiece } from '../../../../src/domain/variants/hexa-lines/place-piece';
import { TrayPosition } from '../../../../src/domain/variants/hexa-lines/tray-position';
import { Slide, SlideSense } from '../../../../src/domain/variants/hexa-merge/slide';
import { createApiClient } from '../../../../src/infrastructure/api/client';
import {
  CompositionRoot,
  type GameUseCases,
} from '../../../../src/infrastructure/composition-root';
import { saveIn } from '../../adapters/saved-progress';
import { valueOf } from '../../application/game-use-cases';
import { RecordingLogger } from '../../application/recording-logger';
import { SavedGameStoreDouble, type HeldWrite } from '../../doubles/saved-game-store-double';
import { SecretStoreDouble } from '../../doubles/secret-store-double';
import { ManualClock } from '../../engine/manual-clock';
import { delivered } from '../../engine/value-receiver';
import { fakeFetch, requestsBesideLevels, useFakeFetch } from '../../fake-fetch';
import { GameIdMother } from '../../mothers/game-id-mother';
import { MergeMoveMother } from '../../mothers/move-merge-mother';
import { LevelMother } from '../../mothers/level-mother';
import { ProgressMother } from '../../mothers/progress-mother';
import { SessionMother } from '../../mothers/session-mother';
import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import { textCatalog } from '../../../../src/adapters/texts/text-catalog';
import { rootMergeGameThatStartsWith } from '../moves/merge-moves-testing-api';
import { TestingApi } from '../testing-api';

const BACKEND = 'http://backend.test';

type Answer = Result<MoveResult<unknown, unknown>>;
type Game = GameUseCases<unknown, unknown, unknown, unknown>;

const GEOMETRIES = new Map<TopologyId, GeometryFactory<unknown>>([
  [TopologyId.hex, new HexGeometry() as GeometryFactory<unknown>],
  [TopologyId.square, new SquareGeometry() as GeometryFactory<unknown>],
  [TopologyId.triangle, new TriangleGeometry() as GeometryFactory<unknown>],
]);

// The key of the saved game, as the app writes it (#529).
export function savedGameKeyOf(gameId: GameId, figure: TopologyId, userId?: string): string {
  const owner = userId === undefined ? '' : `${userId}:`;
  return `saved-game:${owner}${delivered(figure)}:${delivered(gameId)}`;
}

// The text of a saved game with the pending score `score`.
export function savedGameTextOf(score: number): string {
  return `{"version":1,"pendingScore":${score}}`;
}

// The text of a saved game of Hexa Merge that the screen can offer to continue, with the pending
// score `score` (#530). It holds the version of the Merge codec (#705). A new game replays none of
// it, so it holds no action.
export function continuableSavedGameTextOf(score: number): string {
  const { version } = new MergeMoveCodec([]);
  return `{"version":${version},"pendingScore":${score},"draw":0.5,"actions":[],"score":${score},"occupiedSpaces":0}`;
}

// A logger that keeps each entry and the line that `ConsoleLogger` writes for it.
class Log extends RecordingLogger {
  readonly lines: string[] = [];
  private readonly console = new ConsoleLogger({ info: (line) => void this.lines.push(line) });

  override log(entry: UseCaseLogEntry): void {
    super.log(entry);
    this.console.log(entry);
  }
}

// Lets every pending step of the app run.
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

// The Testing API of the saved game of a game with no levels (#529). Each run of the app is a real
// composition root with the real HTTP client. Only the key-value store, the secure store, the
// fetch of the backend, the clock and the logger are doubles. A restart builds a new root over
// the same stores. It drives Hexa Merge on the hexagon unless a test chooses another game.
export class SavedGameTestingApi extends TestingApi<unknown> {
  protected readonly store = new SavedGameStoreDouble();
  protected readonly secrets = new SecretStoreDouble();
  protected readonly log = new Log();
  protected readonly clock = new ManualClock();
  private syncHangs = false;
  private heldSyncs: ((reason: Error) => void)[] = [];
  private tokenRefused = false;
  private screen: GameSession | undefined;
  // The levels that the backend gives. A restart reads them again.
  protected backendLevels: readonly unknown[] = [];
  private readonly backend = fakeFetch({
    '/v1/levels': () => ({ status: 200, body: { levels: this.backendLevels } }),
    '/v1/auth/register': { status: 201, body: {} },
    '/v1/auth/login': { status: 200, body: { accessToken: 'token-of-ada' } },
    '/v1/auth/me': { status: 200, body: { userId: SessionMother.adaId() } },
    '/v1/progress': (request) =>
      this.tokenRefused
        ? { status: 401, body: { statusCode: 401 } }
        : {
            status: 200,
            body: {
              gameId: (JSON.parse(request.body) as { gameId: string }).gameId,
              highScore: null,
              updatedAt: '2026-12-03T10:00:00.000Z',
              results: [],
            },
          },
  });
  protected root: CompositionRoot;
  private last: MoveResult<unknown, unknown> | undefined;
  private loaded: ProgressSummary | undefined;
  private scoring: { slide: unknown; before: number; after: number } | undefined;
  private noted: string | undefined;
  private notedAda: string | undefined;
  private notedSavedGameText: string | undefined;
  private notedAdaSavedGameText: string | undefined;
  private notedScore: number | undefined;
  private notedSlideScore: number | undefined;
  private slidesToTheEnd: readonly unknown[] | undefined;
  private settledInOrder: string[] = [];
  private secondLastScore: number | undefined;
  protected readonly accepted: unknown[] = [];

  constructor(
    protected readonly gameId: GameId = GameIdMother.merge(),
    protected readonly figure: TopologyId = TopologyId.hex,
  ) {
    super();
    useFakeFetch({
      requests: this.backend.requests,
      fetch: async (request) => {
        const answer = this.backend.fetch(request);
        if (this.syncHangs && request.url.endsWith('/v1/progress')) {
          return new Promise<Response>((_, reject) => {
            this.heldSyncs.push(reject);
          });
        }
        return answer;
      },
    });
    this.root = this.newRoot();
  }

  // --- Given

  givenASignedInPlayer(): this {
    return this.arrange(() => new SessionManager(this.secrets).write(SessionMother.ada()));
  }

  givenAStoredHighScore(score: number): this {
    return this.arrange(async () => {
      const repository = new LocalProgressRepository(this.store, new SessionManager(this.secrets));
      await saveIn(repository, ProgressMother.scored(score, this.gameId), await repository.owner());
    });
  }

  givenTheSavedGameText(text: string, figure: TopologyId = this.figure): this {
    return this.arrange(() => this.store.set(savedGameKeyOf(this.gameId, figure), text));
  }

  // A running game with a pending score above 0.
  givenAGameInProgress(): this {
    return this.arrange(async () => {
      valueOf(await this.game().startGame.execute({}));
      while ((await this.play()) === 0);
    });
  }

  // A started game before its first accepted move.
  givenAStartedGame(): this {
    return this.arrange(async () => {
      valueOf((await this.game().startGame.execute({})) as Answer);
    });
  }

  // A running game whose next slide adds points: that slide was played and then undone.
  givenAGameWithAScoringSlideAhead(): this {
    return this.arrange(async () => {
      let score = valueOf((await this.game().startGame.execute({})) as Answer).score;
      let before = delivered(score);
      let after = before;
      while (before === 0 || after === before) {
        before = after;
        after = await this.play();
      }
      valueOf(await this.game().undoMove.execute({}));
      this.scoring = { slide: this.accepted.at(-1), before, after };
    });
  }

  givenTheSavedGameTextOfAda(text: string, figure: TopologyId = this.figure): this {
    const key = savedGameKeyOf(this.gameId, figure, SessionMother.adaId());
    return this.arrange(() => this.store.set(key, text));
  }

  givenTheSavedGameTextIsNoted(): this {
    this.notedSavedGameText = this.store.saved(savedGameKeyOf(this.gameId, this.figure));
    return this;
  }

  givenTheSavedGameTextOfAdaIsNoted(): this {
    this.notedAdaSavedGameText = this.store.saved(
      savedGameKeyOf(this.gameId, this.figure, SessionMother.adaId()),
    );
    return this;
  }

  givenTheStoreRefusesTheWritesOf(prefix: 'progress:' | 'saved-game:'): this {
    return this.arrange(() => this.store.refuseWritesOf(prefix));
  }

  givenTheStoreAcceptsTheWritesAgain(): this {
    return this.arrange(() => this.store.acceptWrites());
  }

  givenTheBackendDoesNotAnswerTheSync(): this {
    return this.arrange(() => void (this.syncHangs = true));
  }

  // The backend answers 401 to each sync: it refuses the token of the session.
  givenTheBackendRefusesTheToken(): this {
    return this.arrange(() => void (this.tokenRefused = true));
  }

  givenTheBackendAcceptsTheToken(): this {
    return this.arrange(() => void (this.tokenRefused = false));
  }

  // The kept session reads once more, and the read after it fails: the owner of the progress then
  // answers the anonymous owner (#619).
  givenTheSessionReadFailsAfterOneMoreRead(): this {
    return this.arrange(() => this.secrets.refuseReadAfter(1));
  }

  givenTheSavedGamesCannotBeRead(): this {
    return this.arrange(() => this.store.refuseReadsOf('saved-game:'));
  }

  // A Merge game of the root that starts from a full board and ends on its second slide (#810).
  // So a test plays the last two moves of a game with no whole game before them.
  givenAGameThatEndsOnItsSecondSlide(): this {
    rootMergeGameThatStartsWith(this.root, MergeMoveMother.endsOnTheSecondSlide());
    const slide = MergeMoveMother.forward(HexAxis.q);
    this.slidesToTheEnd = [slide, slide];
    return this;
  }

  givenTheProgressTextIsNoted(): this {
    return this.arrange(() => void (this.noted = this.progressText()));
  }

  // Plays the first move that the rules accept.
  givenAPlayedMove(): this {
    return this.arrange(async () => void valueOf(await this.accept()));
  }

  givenTheAppHasRestarted(): this {
    return this.arrange(async () => void (await this.whenTheAppRestarts()));
  }

  // The game screen is open and shows a game, at the level `levelId` if it has one.
  givenTheGameScreenIsOpen(levelId?: string): this {
    return this.arrange(async () => {
      await this.openScreen(levelId === undefined ? undefined : LevelMother.id(levelId));
      this.thenTheScreenShowsABoard();
    });
  }

  // One second of the clock of the game screen went by before (#685).
  givenTheScreenHasTicked(): this {
    return this.arrange(async () => void (await this.whenTheScreenTicks()));
  }

  // The pause sign of the game screen is open (#295).
  givenTheScreenIsPaused(): this {
    return this.arrange(async () => {
      await this.whenTheScreenPauses();
      expect(this.opened().presenter.viewModel().pauseSign).toBeDefined();
    });
  }

  // The player answered «continue» on the pause sign, so the sign is closed (#295).
  givenTheScreenIsResumed(): this {
    return this.arrange(async () => {
      await this.whenTheScreenResumes();
      expect(this.opened().presenter.viewModel().pauseSign).toBeUndefined();
    });
  }

  // --- When

  async whenTheAppRestarts(): Promise<this> {
    await this.arranged();
    this.clock.advance(1000);
    this.root = this.newRoot();
    // The root asks the backend for its levels when it is built.
    await settle();
    this.last = undefined;
    return this;
  }

  whenTheGameStarts(): Promise<this> {
    return this.act(async () => this.keep((await this.game().startGame.execute({})) as Answer));
  }

  // Plays the first move that the rules accept.
  whenAMoveIsPlayed(): Promise<this> {
    return this.act(async () => this.accept());
  }

  // Plays accepted moves until the game ends. Each answer stays in `results()`.
  async whenTheGameIsPlayedToItsEnd(): Promise<this> {
    do {
      await this.whenAMoveIsPlayed();
    } while (!this.running().outcome.endsTheGame());
    return this;
  }

  // A placement far from the board, which the rules of Hexa Lines reject.
  whenAMoveOffTheBoardIsPlayed(): Promise<this> {
    const far = GEOMETRIES.get(this.figure)!.createCoord([40, 40]);
    const move = new PlacePiece(TrayPosition.of(0), far);
    return this.act(() => this.game().applyMove.execute({ move }));
  }

  whenTheMoveIsUndone(): Promise<this> {
    return this.act(async () => this.keep((await this.game().undoMove.execute({})) as Answer));
  }

  async whenTheMoveIsPlayedAgainAndUndone(): Promise<this> {
    await this.arranged();
    this.keep((await this.game().applyMove.execute({ move: this.ahead().slide })) as Answer);
    return this.whenTheMoveIsUndone();
  }

  // Plays the scoring slide while the disk holds its write, and undoes it before the write ends.
  async whenTheScoringSlideIsUndoneWhileItsWriteIsSlow(): Promise<this> {
    await this.arranged();
    const held = this.store.holdNextWriteOf('saved-game:');
    const slide = this.noting('slide', this.game().applyMove.execute({ move: this.ahead().slide }));
    await held.reached;
    const undo = this.noting('undo', this.game().undoMove.execute({}));
    await this.release(held);
    await slide;
    return this.act(() => undo);
  }

  // Ends the running game, as the result screen does: the last answer, with a game over.
  async whenTheGameEnds(): Promise<this> {
    await this.arranged();
    await this.end(this.running());
    return this;
  }

  // Ends the game while the disk holds the write of its last move.
  async whenTheGameEndsWhileTheWriteOfAMoveIsSlow(): Promise<this> {
    await this.arranged();
    const before = this.running();
    const held = this.store.holdNextWriteOf('saved-game:');
    const move = this.accept();
    await held.reached;
    const ended = this.end(before);
    await this.release(held);
    await move;
    await ended;
    return this;
  }

  // Starts the game of `givenAGameThatEndsOnItsSecondSlide()` and plays its two slides. The disk
  // holds the write of the first slide while the second slide ends the game.
  async whenTheLastTwoMovesArePlayedWhileTheFirstWriteIsSlow(): Promise<this> {
    await this.arranged();
    if (this.slidesToTheEnd === undefined) {
      throw new RangeError('No given method chose the slides.');
    }
    const [move, last] = this.slidesToTheEnd;
    valueOf(await this.game().startGame.execute({}));
    const held = this.store.holdNextWriteOf('saved-game:');
    const first = this.noting('first', this.game().applyMove.execute({ move }));
    await held.reached;
    const ending = this.noting('ending', this.game().applyMove.execute({ move: last }));
    await this.release(held);
    this.secondLastScore = delivered(valueOf((await first) as Answer).score);
    return this.act(() => ending);
  }

  async whenTheProgressIsLoaded(): Promise<this> {
    await this.arranged();
    await this.act(() => this.root.loadProgress().execute({ gameId: this.gameId }));
    this.loaded = this.value() as ProgressSummary | undefined;
    return this;
  }

  whenTheLeftGameIsEnded(): Promise<this> {
    return this.act(() => this.savedGame().endSavedGame.execute({}));
  }

  // A new game starts through `StartNewGame`, which ends the saved game that it replaces.
  // A new game of a level that the game does not hold: `StartGame` answers `level-not-found`.
  whenANewGameOfAMissingLevelStarts(): Promise<this> {
    return this.act(() =>
      this.savedGame().startNewGame.execute({ levelId: LevelMother.id('missing') }),
    ) as Promise<this>;
  }

  whenANewGameStarts(): Promise<this> {
    return this.act(async () =>
      this.keep((await this.savedGame().startNewGame.execute({})) as Answer),
    );
  }

  // The new game moves while the disk holds the progress write of the left game.
  async whenAMoveIsPlayedWhileTheLeftScoreIsSavedSlowly(): Promise<this> {
    await this.arranged();
    const held = this.store.holdNextWriteOf('progress:');
    const ended = this.savedGame().endSavedGame.execute({});
    await held.reached;
    const move = this.accept();
    await this.release(held);
    await ended;
    return this.act(() => move);
  }

  async whenThePendingSyncRuns(): Promise<this> {
    await this.arranged();
    const { sync } = this.value() as EndedSavedGame;
    if (sync === undefined) throw new RangeError('The answer has no pending sync.');
    valueOf(await sync());
    return this;
  }

  // Lets the sync that the result screen runs after a save end.
  async whenTheResultSyncSettles(): Promise<this> {
    await settle();
    return this;
  }

  // One move of the witness of the first Fit level of the hexagon: a start with no level id.
  whenTheFirstFitLevelIsPlayedOneMove(): Promise<this> {
    const move = new PlaceFitPiece(
      PieceId.of('b'),
      Turns.of(0),
      GEOMETRIES.get(this.figure)!.createCoord([0, 0]),
    );
    return this.act(() => this.game().applyMove.execute({ move }));
  }

  // Opens the game screen: a new session of the root, whose presenter starts the game.
  // It does not wait for the presenter, which can wait for the network.
  async whenTheGameScreenOpens(): Promise<this> {
    await this.arranged();
    await this.openScreen();
    return this;
  }

  // The network drops the sync with no answer. So the request ends, and the timer of its limit in
  // the client does not stay open after the test.
  async whenTheNetworkDropsTheHeldSync(): Promise<this> {
    for (const drop of this.heldSyncs.splice(0)) drop(new TypeError('Network request failed'));
    await settle();
    return this;
  }

  // Slides each way of the Merge screen until one is accepted.
  async whenTheScreenSlides(): Promise<this> {
    await this.arranged();
    const { presenter } = this.opened();
    for (const toward of ['east', 'north-east', 'north-west', 'west', 'south-west', 'south-east']) {
      await presenter.onMove({ toward } as never);
      await settle();
      if (presenter.viewModel().error === undefined) return this;
    }
    throw new RangeError('The screen accepts no slide.');
  }

  // Slides the Merge screen until a slide scores (#678).
  async whenTheScreenSlidesUntilItScores(): Promise<this> {
    for (let slide = 0; slide < 40; slide += 1) {
      await this.whenTheScreenSlides();
      if (this.screenScore() > 0) return this;
    }
    throw new RangeError('No slide of the screen scored.');
  }

  // A slide of the screen waits for the disk to write its record, and a redo that finds no move
  // answers with its error first (#619). The write ends, and the slide answers last.
  async whenARedoFindsNothingWhileTheWriteOfASlideIsSlow(): Promise<this> {
    await this.arranged();
    const { presenter } = this.opened();
    const held = this.store.holdNextWriteOf('saved-game:');
    let writing = false;
    void held.reached.then(() => (writing = true));
    let slide: Promise<void> | undefined;
    for (const toward of ['east', 'north-east', 'north-west', 'west', 'south-west', 'south-east']) {
      const call = presenter.onMove({ toward } as never);
      await settle();
      if (writing) {
        slide = call;
        break;
      }
      await call;
    }
    if (slide === undefined) throw new RangeError('The screen accepts no slide.');
    await presenter.onRedo();
    await this.release(held);
    await slide;
    return this;
  }

  async whenThePlayerSignsIn(): Promise<this> {
    await this.arranged();
    await this.root.accountPresenter().onLogin(SessionMother.credentials());
    return this;
  }

  // --- Reads for a test that compares runs

  givenTheShownScoreIsNoted(): this {
    this.notedScore = delivered(this.running().score);
    return this;
  }

  givenTheScoreBeforeTheSlideIsNoted(): this {
    return this.arrange(() => void (this.notedSlideScore = this.ahead().before));
  }

  givenTheScreenScoreIsNoted(): this {
    this.notedScore = this.screenScore();
    return this;
  }

  thenTheScreenShowsItsBestScore(): this {
    expect(this.opened().presenter.viewModel().score).toBe(delivered(this.running().score));
    return this;
  }

  thenTheScreenShowsTheNotedScoreAsItsBest(): this {
    return this.thenTheScreenShowsTheBest(this.requireNoted(this.notedScore));
  }

  thenTheScreenScoreMatchesTheNotedScore(): this {
    expect(this.opened().presenter.viewModel().score).toBe(this.requireNoted(this.notedScore));
    return this;
  }

  thenTheSentHighScoresIncludeTheHigherOfStoredAndShownScore(
    ...prefix: (number | undefined)[]
  ): this {
    return this.thenTheSentHighScoresAre(...prefix, Math.max(50, delivered(this.running().score)));
  }

  thenTheSentHighScoresIncludeTheNotedScore(...prefix: (number | undefined)[]): this {
    return this.thenTheSentHighScoresAre(...prefix, this.requireNoted(this.notedScore));
  }

  // One second of the clock of the game screen: its presenter asks the time of play (#685).
  async whenTheScreenTicks(): Promise<this> {
    await this.arranged();
    await this.opened().presenter.onTick();
    return this;
  }

  // The player opens the pause sign of the game screen (#295).
  async whenTheScreenPauses(): Promise<this> {
    await this.arranged();
    await this.opened().presenter.onPause();
    return this;
  }

  // The player answers «continue» on the pause sign (#295).
  async whenTheScreenResumes(): Promise<this> {
    await this.arranged();
    await this.opened().presenter.onResume();
    return this;
  }

  // The score that the game screen shows (#678).
  // --- Then

  // The time of play that the game screen shows, such as `0:12`, or `undefined` with no time.
  thenTheScreenShowsTheTime(text: string | undefined): this {
    expect(this.opened().presenter.viewModel().time?.value).toBe(text);
    return this;
  }

  // No call of the use case `useCase` reached the log.
  thenTheLogHasNo(useCase: string): this {
    expect(this.log.entries.map((entry) => entry.useCase)).not.toContain(useCase);
    return this;
  }

  thenTheSavedGameTextIs(text: string | undefined, figure: TopologyId = this.figure): this {
    expect(this.store.saved(savedGameKeyOf(this.gameId, figure))).toBe(text);
    return this;
  }

  thenTheSavedGameTextMatchesTheNotedText(): this {
    expect(this.store.saved(savedGameKeyOf(this.gameId, this.figure))).toBe(
      this.notedSavedGameText,
    );
    return this;
  }

  thenTheSavedGameTextIsNotTheNotedText(): this {
    const savedText = this.store.saved(savedGameKeyOf(this.gameId, this.figure));
    expect(savedText).toBeDefined();
    expect(savedText).not.toBe(this.notedSavedGameText);
    return this;
  }

  thenTheSavedGameTextOfAdaMatchesTheNotedText(): this {
    expect(this.store.saved(savedGameKeyOf(this.gameId, this.figure, SessionMother.adaId()))).toBe(
      this.notedAdaSavedGameText,
    );
    return this;
  }

  thenTheNotedAdaSavedGameTextExists(): this {
    expect(this.notedAdaSavedGameText).toBeDefined();
    return this;
  }

  thenASavedGameIsKept(): this {
    expect(this.pendingScoreAt(savedGameKeyOf(this.gameId, this.figure))).toEqual(
      expect.any(Number),
    );
    return this;
  }

  thenTheSavedPendingScoreIs(score: number): this {
    expect(this.pendingScoreAt(savedGameKeyOf(this.gameId, this.figure))).toBe(score);
    return this;
  }

  thenTheSavedPendingScoreMatchesTheNotedScore(): this {
    return this.thenTheSavedPendingScoreIs(this.requireNoted(this.notedScore));
  }

  thenTheSavedPendingScoreMatchesTheNotedSlideScore(): this {
    return this.thenTheSavedPendingScoreIs(this.requireNoted(this.notedSlideScore));
  }

  thenTheLoadedHighScoreMatchesTheNotedSlideScore(): this {
    return this.thenTheLoadedHighScoreIs(this.requireNoted(this.notedSlideScore));
  }

  thenTheLoadedHighScoreMatchesTheNotedScore(): this {
    return this.thenTheLoadedHighScoreIs(this.requireNoted(this.notedScore));
  }

  thenTheStoredHighScoreMatchesTheNotedScore(userId?: string): this {
    return this.thenTheStoredHighScoreIs(this.requireNoted(this.notedScore), userId);
  }

  thenTheStoredHighScoreMatchesTheNotedSavedGameScore(): this {
    if (this.notedSavedGameText === undefined) {
      throw new RangeError('No given method noted a saved game.');
    }
    return this.thenTheStoredHighScoreIs(
      (JSON.parse(this.notedSavedGameText) as StoredRecord).pendingScore,
    );
  }

  thenTheStoredHighScoreIsTheNotedScoreIf(kept: boolean, fallback: number): this {
    return this.thenTheStoredHighScoreIs(kept ? this.requireNoted(this.notedScore) : fallback);
  }

  thenTheSavedPendingScoreOfAdaMatchesTheNotedScore(): this {
    return this.thenTheSavedPendingScoreOfAdaIs(this.requireNoted(this.notedScore));
  }

  thenTheSavedPendingScoreOfAdaIs(score: number): this {
    const key = savedGameKeyOf(this.gameId, this.figure, SessionMother.adaId());
    expect(this.pendingScoreAt(key)).toBe(score);
    return this;
  }

  thenAdaHasNoSavedGame(): this {
    const key = savedGameKeyOf(this.gameId, this.figure, SessionMother.adaId());
    expect(this.store.saved(key)).toBeUndefined();
    return this;
  }

  thenASavedGameWithNoPendingScoreIsKept(): this {
    const key = savedGameKeyOf(this.gameId, this.figure);
    expect(this.store.saved(key)).toBeDefined();
    expect(this.pendingScoreAt(key)).toBeUndefined();
    return this;
  }

  // The last move ends the game, and the saved game keeps the score of the move before it.
  thenTheSavedGameHoldsTheScoreOfTheMoveBeforeTheEnd(): this {
    expect((this.value() as MoveResult<unknown, unknown>).outcome.endsTheGame()).toBe(true);
    expect(this.secondLastScore).toBeDefined();
    return this.thenTheSavedPendingScoreIs(this.secondLastScore!);
  }

  thenTheScoreShownIs(score: number): this {
    expect(delivered(this.running().score)).toBe(score);
    return this;
  }

  private screenScore(): number {
    return this.opened().presenter.viewModel().score;
  }

  thenTheCallsEndedInTheOrder(...names: string[]): this {
    expect(this.settledInOrder).toEqual(names);
    return this;
  }

  thenTheLoadedHighScoreIs(score: number | undefined): this {
    const highScore = this.loaded?.highScore;
    expect(highScore === undefined ? undefined : delivered(highScore)).toBe(score);
    return this;
  }

  thenTheStoredHighScoreIs(score: number | undefined, userId?: string): this {
    const text = this.progressText(userId);
    const saved = text === undefined ? undefined : (JSON.parse(text) as StoredProgress);
    expect(saved?.highScore?.score).toBe(score);
    return this;
  }

  thenTheProgressTextIsAsNoted(): this {
    expect(this.noted).toBeDefined();
    expect(this.progressText()).toBe(this.noted);
    return this;
  }

  thenNoSaveFailureIsAnswered(): this {
    expect((this.value() as MoveResult<unknown, unknown>).saveFailure).toBeUndefined();
    return this;
  }

  thenTheAnswerCarriesASaveFailure(): this {
    expect((this.value() as MoveResult<unknown, unknown>).saveFailure?.code).toBe(
      FailureCode.saveFailed,
    );
    return this;
  }

  // Every answer of a `when...` call after the first `skipped`, but the one of the move that ends
  // the game, is a success with a save failure. The ending move writes nothing.
  thenEveryMoveButTheLastCarriesASaveFailure(skipped: number): this {
    const moves = this.results().slice(skipped, -1) as Answer[];
    expect(moves.length).toBeGreaterThan(0);
    expect(moves.map((answer) => (answer.ok ? answer.value.saveFailure?.code : 'failed'))).toEqual(
      moves.map(() => FailureCode.saveFailed),
    );
    return this;
  }

  thenTheLastLogEntryOfCarriesTheSaveFailure(useCase: string): this {
    const entry = this.log.entries.filter((candidate) => candidate.useCase === useCase).at(-1);
    expect(entry?.outcome).toBe('success');
    expect(entry?.saveFailure).toBe(
      (this.value() as MoveResult<unknown, unknown>).saveFailure ?? 'no failure',
    );
    expect(this.log.lines.at(-1)).toContain(`${useCase}: success, save failure save-failed (`);
    return this;
  }

  // The best score that the score sign of the game screen shows, or none (#678, SAV-06).
  thenTheScreenShowsTheBest(value: number | undefined): this {
    expect(this.opened().presenter.viewModel().best?.value).toBe(value);
    return this;
  }

  // The move count that the score sign of the game screen shows, or none (#678, #321).
  thenTheScreenShowsTheMoves(value: number | undefined): this {
    expect(this.opened().presenter.viewModel().moves?.value).toBe(value);
    return this;
  }

  thenTheScreenShowsABoard(): this {
    expect(this.opened().presenter.viewModel().cells.length).toBeGreaterThan(0);
    return this;
  }

  // The game screen asks the player to sign in, with the texts of the result screen (SYN-07).
  thenTheScreenAsksToSignIn(): this {
    const texts = textCatalog.es;
    expect(this.opened().presenter.viewModel().signIn).toEqual({
      text: texts['result.session-expired'],
      label: texts['result.sign-in'],
    });
    return this;
  }

  // The game screen shows the text of the failure `key` as its error.
  thenTheScreenShowsTheError(key: 'play.error.nothing-to-redo'): this {
    expect(this.opened().presenter.viewModel().error).toBe(textCatalog.es[key]);
    return this;
  }

  thenAPendingSyncIsHandedBack(): this {
    expect((this.value() as EndedSavedGame).sync).toBeDefined();
    return this;
  }

  thenNoPendingSyncIsHandedBack(): this {
    expect((this.value() as EndedSavedGame).sync).toBeUndefined();
    return this;
  }

  // The high score of each sync request that the backend received, in the order of arrival.
  // A request with no high score gives `undefined`.
  thenTheSentHighScoresAre(...scores: (number | undefined)[]): this {
    expect(this.sentHighScores()).toEqual(scores);
    return this;
  }

  // The high score of each sync request that the backend received, in the order of arrival.
  protected sentHighScores(): (number | undefined)[] {
    return requestsBesideLevels(this.backend)
      .filter(({ url }) => url === '/v1/progress')
      .map(({ body }) => (JSON.parse(body) as { score?: number }).score);
  }

  // --- Parts

  protected newRoot(): CompositionRoot {
    return new CompositionRoot({
      clock: this.clock,
      logger: this.log,
      store: this.store,
      secrets: this.secrets,
      api: createApiClient(BACKEND),
    });
  }

  protected game(): Game {
    return this.root.gameUseCases(this.gameId, this.figure);
  }

  protected async openScreen(levelId?: LevelId): Promise<void> {
    this.screen = this.root.gameSession(this.gameId, this.figure);
    void this.screen.presenter.onOpen(levelId);
    await settle();
  }

  protected opened(): GameSession {
    if (this.screen === undefined) throw new RangeError('No game screen is open.');
    return this.screen;
  }

  // The saved game of the game (#809). A game with no saved game throws a RangeError.
  protected savedGame(): NonNullable<Game['savedGame']> {
    const { savedGame } = this.game();
    if (savedGame === undefined) throw new RangeError('The game has no saved game.');
    return savedGame;
  }

  protected keep(answer: Answer): Answer {
    if (answer.ok) this.last = answer.value;
    return answer;
  }

  protected running(): MoveResult<unknown, unknown> {
    if (this.last === undefined) throw new RangeError('No game is running.');
    return this.last;
  }

  // The moves to try on the running game: each slide of the figure, or each placement of a tray
  // piece on a free space.
  protected candidates(): unknown[] {
    if (this.gameId.equals(GameIdMother.merge())) {
      return GEOMETRIES.get(this.figure)!
        .createTopology()
        .axes()
        .flatMap((axis) => SlideSense.all.map((toward) => Slide.of(axis, toward)));
    }
    return [0, 1, 2].flatMap((position) =>
      this.running().freeSpaces.map((at) => new PlacePiece(TrayPosition.of(position), at)),
    );
  }

  protected async accept(): Promise<Answer> {
    for (const move of this.candidates()) {
      const answer = (await this.game().applyMove.execute({ move })) as Answer;
      if (answer.ok) {
        this.accepted.push(move);
        return this.keep(answer);
      }
    }
    throw new RangeError('The rules accept no move.');
  }

  // Plays one accepted move and gives the score after it.
  private async play(): Promise<number> {
    return delivered(valueOf(await this.accept()).score);
  }

  private async end(response: MoveResult<unknown, unknown>): Promise<void> {
    const { result } = this.root.gameSession(this.gameId, this.figure);
    await result.onFinish({ ...response, outcome: Outcome.gameOver });
  }

  private ahead(): { slide: unknown; before: number; after: number } {
    if (this.scoring === undefined) throw new RangeError('No scoring slide is ahead.');
    return this.scoring;
  }

  private requireNoted(value: number | undefined): number {
    if (value === undefined) throw new RangeError('No given method noted a score.');
    return value;
  }

  // Lets the calls run as far as they can, releases the held write and lets them end.
  private async release(held: HeldWrite): Promise<void> {
    await settle();
    held.release();
    await settle();
  }

  private noting<T>(name: string, call: Promise<T>): Promise<T> {
    return call.then((answer) => {
      this.settledInOrder.push(name);
      return answer;
    });
  }

  // The pending score of the record under `key`, whatever its version.
  private pendingScoreAt(key: string): number | undefined {
    const text = this.store.saved(key);
    return text === undefined ? undefined : (JSON.parse(text) as StoredRecord).pendingScore;
  }

  private progressText(userId?: string): string | undefined {
    const owner = userId === undefined ? '' : `${userId}:`;
    return this.store.saved(`progress:${owner}${delivered(this.gameId)}`);
  }
}

interface StoredRecord {
  readonly pendingScore?: number;
}

interface StoredProgress {
  readonly highScore?: { readonly score: number };
}
