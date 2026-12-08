import { OpenGame } from '../application/game/open-game';
import type { FindSavedGameRequest, FoundSavedGame } from '../application/game/find-saved-game';
import type { KeepSavedGameRequest, KeptSavedGame } from '../application/game/keep-saved-game';
import type { MoveResult } from '../application/game/move-result';
import type { StartGameRequest } from '../application/game/start-game';
import type { Session } from '../application/ports/session';
import { FailureCode, Result, UseCaseError } from '../application/result';
import type { UseCase } from '../application/use-case';
import type { BestScoreSource, SavedGameUseCases } from './game-presenter';

// The null objects of the parts that a root may not give to a game screen (#707). `GamePresenter`
// takes each one of them as a required collaborator, so none of its methods tests an `undefined`.
// The root gives a null object where it has no real part, as `NEVER_DUE` does in `apply-move.ts`.
// Each null object answers as the presenter acted before it had one: nothing happens, and no
// failure shows a text. The root always has the end listener, the pause, the clock and the
// preview, so it needs no null object for them.

// The use cases of the saved game of a game with none, over its `startGame`. A root with no local
// store, or a game with no move codec, has no saved game. `OpenGame` finds no saved game and starts
// a new one, so the screen never asks the question. `ContinueOrStartGame` is a new game, and
// `KeepSavedGame` writes nothing.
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

// The best score of a game with none: a game with levels, or a root with no local store. The read
// fails, so the presenter keeps no record and the score sign shows no best.
export const NO_BEST_SCORE: BestScoreSource = {
  execute: async () =>
    Result.failure(new UseCaseError(FailureCode.loadFailed, 'This game shows no best score.')),
};

// The account of a root with no secure storage or no backend: nobody is signed in.
export const NO_ACCOUNT: UseCase<void, Session | undefined> = {
  execute: async () => Result.success(undefined),
};
