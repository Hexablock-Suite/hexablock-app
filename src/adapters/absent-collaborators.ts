import { OpenGame } from '../application/game/open-game';
import type { FindSavedGameRequest, FoundSavedGame } from '../application/game/find-saved-game';
import type { KeepSavedGameRequest, KeptSavedGame } from '../application/game/keep-saved-game';
import type { MoveResult } from '../application/game/move-result';
import type { PauseGameRequest } from '../application/game/pause-game';
import type { MovePreview, PreviewMoveRequest } from '../application/game/preview-move';
import type { ReadPlayTimeRequest } from '../application/game/read-play-time';
import type { ResumeGameRequest } from '../application/game/resume-game';
import type { StartGameRequest } from '../application/game/start-game';
import type { Session } from '../application/ports/session';
import type { ProgressSummary } from '../application/progress/progress-summary';
import { FailureCode, Result, UseCaseError } from '../application/result';
import type { UseCase } from '../application/use-case';
import type { ElapsedTime } from '../domain/shared/elapsed-time';
import type {
  BestScoreSource,
  GameEndListener,
  PauseUseCases,
  SavedGameUseCases,
} from './game-presenter';

// The null objects of the parts that a game screen may not have (#707). `GamePresenter` takes each
// one of them as a required collaborator, so none of its methods tests an `undefined`. A root gives
// a null object where it has no real part, as `NEVER_DUE` does in `apply-move.ts`. Each null object
// answers as the presenter acted before it had one: nothing happens, and no failure shows a text.

// A use case that always answers `failure`, for a part whose answer the presenter ignores when it
// fails: a failed read of the best score keeps no record, and a failed preview shows no place.
function refusing<TRequest, TResponse>(
  code: FailureCode,
  message: string,
): UseCase<TRequest, TResponse> {
  return { execute: async () => Result.failure(new UseCaseError(code, message)) };
}

// The end listener of a game screen that shows no result.
export const NO_END: GameEndListener = { onFinish: async () => undefined };

// The use cases of the saved game of a game with none, over its `startGame`. `OpenGame` finds no
// saved game and starts a new one, so the screen never asks the question. `ContinueOrStartGame` is a
// new game, and `KeepSavedGame` writes nothing.
export function noSavedGame<TCell, TCoord, TView>(
  startGame: UseCase<StartGameRequest, MoveResult<TCell, TCoord, TView>>,
): SavedGameUseCases<TCell, TCoord, TView> {
  const nothingFound: UseCase<FindSavedGameRequest, FoundSavedGame> = {
    execute: async () => Result.success({ saved: false }),
  };
  const nothingKept: UseCase<KeepSavedGameRequest, KeptSavedGame> = {
    execute: async () => Result.success({}),
  };
  return {
    openGame: new OpenGame(nothingFound, startGame),
    continueOrStartGame: startGame,
    keepSavedGame: nothingKept,
  };
}

// The pause of a screen with no pause sign: it pauses and resumes nothing.
export const NO_PAUSE: PauseUseCases = {
  pauseGame: { execute: async (_request: PauseGameRequest) => Result.success(undefined) },
  resumeGame: { execute: async (_request: ResumeGameRequest) => Result.success(undefined) },
};

// The best score of a game with none: the read fails, so the presenter keeps no record and the
// score sign shows no best.
export const NO_BEST_SCORE: BestScoreSource = refusing<void, ProgressSummary | undefined>(
  FailureCode.loadFailed,
  'This game shows no best score.',
);

// The time of play of a screen with no clock: no time.
export const NO_PLAY_TIME: UseCase<ReadPlayTimeRequest, ElapsedTime | undefined> = {
  execute: async () => Result.success(undefined),
};

// The preview of a screen with no drag: it cannot tell, so the presenter answers `undefined`.
export const NO_PREVIEW: UseCase<PreviewMoveRequest<never>, MovePreview> = refusing(
  FailureCode.noRunningGame,
  'This screen has no preview of a move.',
);

// The account of a screen with no session store: nobody is signed in.
export const NO_ACCOUNT: UseCase<void, Session | undefined> = {
  execute: async () => Result.success(undefined),
};
