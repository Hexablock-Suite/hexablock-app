import { BundledLevelRepository } from '../../../../src/adapters/bundled-level-repository';
import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import { SessionManager } from '../../../../src/adapters/session-manager';
import type { FinishedGame, FinishGameRequest } from '../../../../src/application/game/finish-game';
import type { LevelSummary } from '../../../../src/application/levels/level-summary';
import { SyncFailure } from '../../../../src/application/ports/progress-gateway';
import type { Session } from '../../../../src/application/ports/session';
import type { ProgressSummary } from '../../../../src/application/progress/progress-summary';
import type { FailureCode, Result } from '../../../../src/application/result';
import { SquareGeometry } from '../../../../src/domain/engine/geometry/square-geometry';
import type { LevelStatus } from '../../../../src/domain/progress/level-status';
import type { GameId } from '../../../../src/domain/shared/game-id';
import type { Score } from '../../../../src/domain/shared/score';
import { TopologyId } from '../../../../src/domain/shared/topology-id';
import { EndlessGameKind, LevelGameKind } from '../../../../src/infrastructure/game-kind';
import { InMemorySecretStore } from '../../adapters/in-memory-secret-store';
import { valueOf } from '../../application/game-use-cases';
import { KeyValueStoreDouble } from '../../doubles/key-value-store-double';
import { ProgressGatewayDouble } from '../../doubles/progress-gateway-double';
import { ManualClock } from '../../engine/manual-clock';
import { delivered } from '../../engine/value-receiver';
import { GameIdMother } from '../../mothers/game-id-mother';
import { LevelFileMother } from '../../mothers/level-file-mother';
import { linesFactory } from '../../variants/hexa-lines/lines-game';
import { TestingApi } from '../testing-api';
import { finishGameOver } from '../wiring/finish-wiring';
import { fitLevels } from '../game/level-variants';
import { loadProgressOver } from '../wiring/progress-wiring';

// The text of the level id of the next level of `finished`, or the kind of its choice.
function choiceOf(finished: FinishedGame): string | undefined {
  const { choice } = finished;
  if (choice?.kind === 'next-level') return delivered(choice.levelId);
  return choice?.kind;
}

// The Testing API of `FinishGame` of one game on the square (issue #495). It runs the real use
// cases over the real local repository on a store in memory, the real `BundledLevelRepository`
// over the invented level files of `LevelFileMother` (#639) and the real
// session manager on a secure store in memory. Hexa Fit has levels, and another game has none.
export class FinishGameTestingApi extends TestingApi<FinishedGame> {
  private readonly store = new KeyValueStoreDouble();
  private readonly sessions = new SessionManager(new InMemorySecretStore());
  private readonly backend = new ProgressGatewayDouble();
  private readonly useCases: ReturnType<typeof finishGameOver>;
  private readonly givenAnswers: FinishedGame[] = [];
  private syncAnswer: Result<void> | undefined;
  private pendingSync: FinishedGame['sync'];
  private saved: ProgressSummary | undefined | 'not read' = 'not read';
  private level: LevelSummary | undefined;

  constructor(private readonly gameId: GameId) {
    super();
    const variant = fitLevels(new SquareGeometry(), new ManualClock());
    this.useCases = finishGameOver({
      game: { gameId, figure: TopologyId.square },
      kind: gameId.equals(GameIdMother.fit()) ? new LevelGameKind() : new EndlessGameKind(),
      levels: new BundledLevelRepository(LevelFileMother.inventedLevels()),
      progress: new LocalProgressRepository(this.store, this.sessions),
      sessions: this.sessions,
      gateway: this.backend,
      levelModelOf: (definition) => variant.factoryOf(definition).createProgressModel(),
      endlessModel: () => linesFactory().createProgressModel(),
    });
  }

  givenASignedInPlayer(session: Session): this {
    return this.arrange(() => this.sessions.write(session));
  }

  givenAFullDisk(): this {
    this.store.failWrites();
    return this;
  }

  givenTheBackendRefusesTheToken(): this {
    this.backend.failWith(new SyncFailure('session-expired', 'POST /v1/progress answered 401.'));
    return this;
  }

  givenTheGameHasEnded(request: FinishGameRequest): this {
    return this.arrange(async () => {
      const result = await this.useCases.finishGame.execute(request);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.failure).toBeUndefined();
        this.givenAnswers.push(result.value);
      }
    });
  }

  givenThePendingSyncIsHandedBack(request: FinishGameRequest): this {
    return this.arrange(async () => {
      const result = await this.useCases.finishGame.execute(request);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.failure).toBeUndefined();
      expect(result.value.sync).toBeDefined();
      this.pendingSync = result.value.sync;
    });
  }

  // Each end of a game must return a FinishedGame answer.
  async whenTheGameEnds(request: FinishGameRequest): Promise<this> {
    await this.act(() => this.useCases.finishGame.execute(request));
    this.pendingSync = this.value().sync;
    return this;
  }

  async whenThePendingSyncRuns(): Promise<this> {
    await this.arranged();
    if (this.pendingSync === undefined) throw new RangeError('No pending sync was handed back.');
    this.syncAnswer = await this.pendingSync();
    return this;
  }

  thenThereIsNoFailure(): this {
    expect(this.value().failure).toBeUndefined();
    return this;
  }

  thenTheFailureOfTheEndIs(code: FailureCode): this {
    expect(this.value().failure?.code).toBe(code);
    return this;
  }

  thenTheNextChoiceIs(choice: string | undefined): this {
    expect(choiceOf(this.value())).toBe(choice);
    return this;
  }

  // The choice of every end of a game, in call order.
  thenTheNextChoicesAre(...choices: string[]): this {
    expect(this.results().map((result) => choiceOf(valueOf(result)))).toEqual(choices);
    return this;
  }

  thenAPendingSyncIsHandedBack(): this {
    expect(this.value().sync).toBeDefined();
    return this;
  }

  thenNoPendingSyncIsHandedBack(): this {
    expect(this.value().sync).toBeUndefined();
    return this;
  }

  thenTheSyncSucceeds(): this {
    expect(this.syncAnswer?.ok).toBe(true);
    return this;
  }

  thenTheSyncFailsWith(code: FailureCode): this {
    const answer = this.syncAnswer;
    expect(answer === undefined || answer.ok ? undefined : answer.error.code).toBe(code);
    return this;
  }

  thenNothingIsSent(): this {
    expect(this.backend.sentGames()).toEqual([]);
    return this;
  }

  thenTheSentGamesAre(...games: GameId[]): this {
    expect(this.backend.sentGames()).toEqual(games);
    return this;
  }

  async thenTheSavedProgressIsReadAfterARestart(): Promise<this> {
    const restarted = new LocalProgressRepository(this.store, this.sessions);
    this.saved = valueOf(await loadProgressOver(restarted).execute({ gameId: this.gameId }));
    return this;
  }

  thenNoProgressIsSaved(): this {
    expect(this.saved).toBeUndefined();
    return this;
  }

  thenTheSavedHighScoreIs(score: Score): this {
    const saved = this.saved === 'not read' ? undefined : this.saved;
    expect(saved?.highScore?.equals(score)).toBe(true);
    return this;
  }

  thenTheListedLevelHasStars(): this {
    expect(this.level?.stars).toBeDefined();
    return this;
  }

  async thenTheLevelIsListed(levelId: string): Promise<this> {
    const list = valueOf(
      await this.useCases.listLevels.execute({ gameId: this.gameId, figure: TopologyId.square }),
    );
    this.level = list.levels.find((summary) => delivered(summary.levelId) === levelId);
    expect(this.level).toBeDefined();
    return this;
  }

  // The stars of the answer are the stars of the level listed after the end (#679).
  thenTheAnsweredStarsAreTheListedStars(): this {
    const answered = this.value().stars;
    const listed = this.level?.stars;
    expect(answered === undefined ? 'none' : delivered(answered)).toBe(
      listed === undefined ? 'missing' : delivered(listed),
    );
    return this;
  }

  thenTheAnsweredStarsAre(stars: number): this {
    const answered = this.value().stars;
    expect(answered === undefined ? undefined : delivered(answered)).toBe(stars);
    return this;
  }

  thenNoStarsAreAnswered(): this {
    expect(this.value().stars).toBeUndefined();
    return this;
  }

  // The high score of every end of a game, in call order (#679).
  thenTheAnsweredHighScoresAre(...scores: (number | undefined)[]): this {
    expect(
      this.results().map((result) => {
        const highScore = valueOf(result).highScore;
        return highScore === undefined ? undefined : delivered(highScore);
      }),
    ).toEqual(scores);
    return this;
  }

  thenTheGivenAnsweredHighScoresAre(...scores: (number | undefined)[]): this {
    expect(
      this.givenAnswers.map((answer) =>
        answer.highScore === undefined ? undefined : delivered(answer.highScore),
      ),
    ).toEqual(scores);
    return this;
  }

  // Whether every end of a game answers a new record, in call order (#294).
  thenTheNewRecordAnswersAre(...expected: boolean[]): this {
    expect(this.results().map((result) => valueOf(result).newRecord === true)).toEqual(expected);
    return this;
  }

  thenTheGivenNewRecordAnswersAre(...expected: boolean[]): this {
    expect(this.givenAnswers.map((answer) => answer.newRecord === true)).toEqual(expected);
    return this;
  }

  // Whether every end of a game asks the sign for the ribbon of a record, in call order (#704).
  thenTheRecordRibbonAnswersAre(...expected: boolean[]): this {
    expect(this.results().map((result) => valueOf(result).recordRibbon === true)).toEqual(expected);
    return this;
  }

  thenTheListedLevelIs(status: LevelStatus): this {
    expect(this.level?.status.equals(status)).toBe(true);
    return this;
  }
}
