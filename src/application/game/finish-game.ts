import { Outcome } from '../../domain/engine/events/outcome';
import type { LevelId } from '../../domain/progress/level-id';
import type { Stars } from '../../domain/progress/stars';
import type { Score } from '../../domain/shared/score';
import { LevelStatus } from '../../domain/progress/level-status';
import type { GameResult } from '../../domain/progress/progress-model';
import type { GameId } from '../../domain/shared/game-id';
import type { TopologyId } from '../../domain/shared/topology-id';
import type { LevelList } from '../levels/level-summary';
import type { ListLevelsRequest } from '../levels/list-levels';
import { pendingSyncOf, type PendingSync } from '../progress/pending-sync';
import type { SyncProgressRequest } from '../progress/sync-progress';
import { caughtError, FailureCode, Result, type UseCaseError } from '../result';
import type { SavedProgress } from '../progress/save-progress';
import type { UseCase } from '../use-case';
import type { MoveResult } from './move-result';
import type { SavedEnd, SavedGameKeeper } from './saved-game-keeper';

// The request of `FinishGame`: the parts of the response of the move that ends a game.
// A `MoveResult` is a request, so the presenter passes the response as it is.
export type FinishGameRequest = Pick<
  MoveResult<unknown, unknown>,
  'outcome' | 'score' | 'moves' | 'levelId' | 'elapsedMs'
>;

// What the player can do after the end of a game (APP-FR-07).
// - `next-level`: play the next level of the won level.
// - `retry`: play the lost level again.
// - `new-start`: start the game with no levels again.
export type NextChoice =
  | { readonly kind: 'next-level'; readonly levelId: LevelId }
  | { readonly kind: 'retry' }
  | { readonly kind: 'new-start' };

// The answer of `FinishGame`. It is plain data.
// `choice` is missing when the player can only go back to the map.
// `failure` is the error of a failed save or of a failed list of the levels. The result of the game
// stays valid, so the answer is a success all the same (decision 29).
// `sync` is the pending sync of the game. It exists only after a successful save with a
// `SyncProgress`.
// `saveFailure` is a failed removal of the saved game after a successful save (#529). The screen
// shows no text for it, and the logging aspect copies it into the log entry.
// `stars` are the stars that the won level keeps after the save, as `ListLevels` lists them
// (#679). A lost level, a game with no levels and a failed list have none.
// `highScore` is the high score of a game with no levels after the save of this end, as
// `LoadProgress` reads it (#679). A game with levels and a failed read have none.
// `newRecord` exists only when `SaveProgress` answers that the progress keeps the result as a new
// record (#294): a higher high score, or the first or a better result of a level. The result sign
// shows its confetti with it.
// `recordRibbon` exists only with `newRecord`, when the end of the game says that the sign shows the
// record as the ribbon «¡Nuevo récord!» (#704). A game with no levels says so. A level shows its
// stars, so it adds no ribbon.
export interface FinishedGame {
  readonly choice?: NextChoice;
  readonly stars?: Stars;
  readonly highScore?: Score;
  readonly newRecord?: true;
  readonly recordRibbon?: true;
  readonly failure?: UseCaseError;
  readonly saveFailure?: UseCaseError;
  readonly sync?: PendingSync;
}

// The game that `FinishGame` ends: its id and its board figure.
export interface PlayedGame {
  readonly gameId: GameId;
  readonly figure: TopologyId;
}

// The end of one kind of game (D26, #704, classes.md decision 61). `FinishGame` asks it each step
// that depends on the kind of the game, and never asks which kind runs. `EndlessGameEnd` holds the
// steps of a game with no levels, and `LevelGameEnd` those of a game with levels. A game of a new
// kind adds a class of this interface and its line in the registry, and `FinishGame` stays.
export interface GameEnd {
  // The `GameResult` that `SaveProgress` records for `request`, or `undefined` when the end saves
  // nothing.
  resultOf(request: FinishGameRequest, victory: boolean): GameResult | undefined;
  // The high score after the save that the result sign shows, or `undefined` when the game has
  // none or the read fails. It never rejects.
  highScore(): Promise<Score | undefined>;
  // What the player can do next. `next` is the next level that the list offers, when there is one.
  choiceOf(victory: boolean, next: LevelId | undefined): NextChoice | undefined;
  // Whether the sign shows a new record as the ribbon «¡Nuevo récord!».
  showsRecordRibbon(): boolean;
}

// Ends a game (APP-FR-07, APP-FR-09, APP-FR-13, #518, docs/architecture/flows.md use case 2).
// It is the one owner of the order «save, then sync». The kind of the game comes from `end`, the
// `GameEnd` of the game (#704).
// - A game with levels saves the result of a won level through `SaveProgress`: its level id, its
//   moves and its time. A lost level saves nothing (SAV-03).
// - A game with no levels saves its score at each end of a game (SAV-04, D26).
// - A game with a saved game has `savedGame`: after a successful save, it removes the saved game
//   of the ended game, and a failed save keeps it. The record of another game stays: a left game
//   that still waits for its score (SAV-08, #529) and another level (SAV-14, #531).
//   `EndSavedGame` records the score of a left game.
// - After a won level, it lists the levels of the figure through `ListLevels`, which holds the
//   rule of an open level. It offers the next level only when that level exists and is not locked
//   (RES-01).
// - After a lost level, it offers a retry of the same level. After each end of a game with no
//   levels, it offers a new start (RES-02).
// - After a successful save, it hands back the pending sync of the game (SYN-07, #46). The
//   presenter shows the result first and runs the sync after it. A save that fails or that does
//   not happen gives no pending sync.
// - For the result sign (#679), it answers the stars that the won level keeps, from the same list
//   of the levels, and, with a `LoadProgress`, the high score of a game with no levels after the
//   save. A failed read of the high score adds no failure: the sign only shows no high score.
// - It passes on the new record that `SaveProgress` answers (#294), so the sign celebrates it.
// A response of a game that goes on saves nothing and offers nothing.
// A port that throws gives the failure of its step: `save-failed` or `list-failed`.
// No exception leaves `execute()` (decision 28).
export class FinishGame implements UseCase<FinishGameRequest, FinishedGame> {
  constructor(
    private readonly game: PlayedGame,
    private readonly end: GameEnd,
    private readonly saveProgress: UseCase<GameResult, SavedProgress>,
    private readonly listLevels: UseCase<ListLevelsRequest, LevelList>,
    private readonly syncProgress?: UseCase<SyncProgressRequest, void>,
    private readonly savedGame?: SavedGameKeeper,
  ) {}

  async execute(request: FinishGameRequest): Promise<Result<FinishedGame>> {
    if (!request.outcome.endsTheGame()) return Result.success({});
    const victory = request.outcome.equals(Outcome.victory);
    const ended = await this.save(request, victory);
    const saved = ended?.saved;
    const next = victory ? await this.nextLevel(request.levelId) : undefined;
    const failed = [saved, next?.listed].find((result) => result !== undefined && !result.ok);
    const choice = this.end.choiceOf(victory, next?.levelId);
    const highScore = await this.end.highScore();
    const newRecord = saved?.ok === true && saved.value.newRecord;
    const { syncProgress } = this;
    return Result.success({
      ...(choice === undefined ? {} : { choice }),
      ...(next?.stars === undefined ? {} : { stars: next.stars }),
      ...(highScore === undefined ? {} : { highScore }),
      ...(newRecord ? { newRecord: true as const } : {}),
      ...(newRecord && this.end.showsRecordRibbon() ? { recordRibbon: true as const } : {}),
      ...(failed === undefined || failed.ok ? {} : { failure: failed.error }),
      ...(ended?.saveFailure === undefined ? {} : { saveFailure: ended.saveFailure }),
      ...(saved?.ok !== true || syncProgress === undefined
        ? {}
        : { sync: pendingSyncOf(syncProgress, [this.game.gameId]) }),
    });
  }

  // Saves the result of `request` through `SaveProgress`. It gives the answer of the save, with
  // the failure of the removal of the saved game, or `undefined` when nothing is saved.
  private async save(request: FinishGameRequest, victory: boolean): Promise<SavedEnd | undefined> {
    const result = this.end.resultOf(request, victory);
    if (result === undefined) return undefined;
    const save = () => attempt(FailureCode.saveFailed, () => this.saveProgress.execute(result));
    if (this.savedGame === undefined) return { saved: await save() };
    return this.savedGame.saveEnded(save);
  }

  // The level after the won level `won` in the list of `ListLevels`, when it is not locked,
  // with the answer of the list and the stars that the won level keeps. A game with no level id
  // lists nothing.
  private async nextLevel(
    won: LevelId | undefined,
  ): Promise<{ listed: Result<LevelList>; levelId?: LevelId; stars?: Stars } | undefined> {
    if (won === undefined) return undefined;
    const { gameId, figure } = this.game;
    const listed = await attempt(FailureCode.listFailed, () =>
      this.listLevels.execute({ gameId, figure }),
    );
    if (!listed.ok) return { listed };
    const { levels } = listed.value;
    const at = levels.findIndex((summary) => summary.levelId.equals(won));
    const stars = at === -1 ? undefined : levels[at].stars;
    const kept = stars === undefined ? {} : { stars };
    const next = at === -1 ? undefined : levels[at + 1];
    if (next === undefined || next.status.equals(LevelStatus.locked)) return { listed, ...kept };
    return { listed, levelId: next.levelId, ...kept };
  }
}

// The answer of `call`. A port that throws gives a failure with the code `code`.
async function attempt<T>(code: FailureCode, call: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await call();
  } catch (thrown) {
    return Result.failure(caughtError(code, thrown));
  }
}
