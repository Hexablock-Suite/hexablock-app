import type { GameId } from '../../domain/shared/game-id';
import type { GameResult, IProgressModel } from '../../domain/progress/progress-model';
import type { PlayedCopies } from '../ports/game-repository';
import type { ProgressOwner } from '../ports/progress-owner';
import type { ProgressRepository } from '../ports/progress-repository';
import { caughtError, FailureCode, Result } from '../result';
import type { UseCase } from '../use-case';

// A result and the owner whose progress saves it (#619): the request of `SaveOwnedProgress`.
export interface OwnedResult {
  readonly owner: ProgressOwner;
  readonly result: GameResult;
}

// The answer of `SaveProgress` (#294): whether the progress keeps the saved result as a new record.
export interface SavedProgress {
  readonly newRecord: boolean;
}

// Saves the result of a finished game in the local progress of its game
// (APP-FR-09, docs/architecture/flows.md use case 2, issue #164).
// It reads the owner of the progress once through the `ProgressRepository` port (#46, classes.md
// decision 66) and writes only through `update()` of the port: the port loads the `GameProgress` of
// the game of that owner, or starts one, the progress model of the variant records the result in
// it, and the port saves it, in one queue per owner and game. So a sync that runs at the same time
// loses no result. The progress keeps the best result by the order of DS-4 and DS-12, so a worse
// result changes nothing.
// The progress model is the one of the played copy of the running game, which `StartGame` saved
// with the game: the stars are counted with the copy of the level that the player played, also
// when a newer copy arrived during the play (STA-06, #523). So the save reads no level.
// It reads the copy before its first `await`, so a game that starts after the call changes
// nothing. A result of a level that the running game does not play has no copy.
// `saveFor()` saves a result in the progress of an owner that the caller read already, with no
// second read of the owner (#619). The saved game of a game with no levels uses it, so the record
// that it picks and the progress that gets its score belong to one owner.
// The use case changes one boundary, the progress, and never the game (decision 52).
// A result keeps its game id private, so the composition root gives `gameId`,
// the id of the game of the repository, as it gives the id of a game to `GameFactory`.
// The response says whether the progress keeps the result as a new record, `newRecord`, as the
// progress model answers it (#294): a higher score than the stored high score, or the first or a
// better result of a level. The result sign shows «¡Nuevo récord!» with it. `LoadProgress` still
// reads the saved progress (S3-16 in #151).
// No exception leaves `execute()`. A result with no played copy, a port or a model that throws
// gives a `save-failed` failure. The repository then keeps its saved progress.
export class SaveProgress implements UseCase<GameResult, SavedProgress> {
  constructor(
    private readonly repository: ProgressRepository,
    private readonly games: PlayedCopies,
    private readonly gameId: GameId,
  ) {}

  execute(request: GameResult): Promise<Result<SavedProgress>> {
    return this.save(request, () => this.repository.owner());
  }

  // Saves `request` in the progress of `owner`. It reads the played copy before its first `await`.
  saveFor(owner: ProgressOwner, request: GameResult): Promise<Result<SavedProgress>> {
    return this.save(request, async () => owner);
  }

  private async save(
    request: GameResult,
    ownerOf: () => Promise<ProgressOwner>,
  ): Promise<Result<SavedProgress>> {
    try {
      const model = this.playedModelOf(request);
      const owner = await ownerOf();
      let newRecord = false;
      await this.repository.update(owner, this.gameId, (progress) => {
        newRecord = model.record(request, progress);
      });
      return Result.success({ newRecord });
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.saveFailed, thrown));
    }
  }

  // The progress model of the played copy of the level of `result`.
  private playedModelOf(result: GameResult): IProgressModel {
    const played = this.games.playedCopyOf(result.levelOfPlay());
    if (played === undefined) {
      throw new RangeError('The running game did not play the level of this result.');
    }
    return played.progressModel;
  }
}

// The use case of the save of a result in the progress of a given owner (#619). It is the one
// step of `SaveProgress` that skips the read of the owner, as a use case with its own request, so
// the root logs it as `SaveProgress` too.
export class SaveOwnedProgress implements UseCase<OwnedResult, SavedProgress> {
  constructor(private readonly saveProgress: SaveProgress) {}

  execute({ owner, result }: OwnedResult): Promise<Result<SavedProgress>> {
    return this.saveProgress.saveFor(owner, result);
  }
}
