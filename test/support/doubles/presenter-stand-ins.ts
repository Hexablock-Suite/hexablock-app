import type { MovePreview, PreviewMoveRequest } from '../../../src/application/game/preview-move';
import type { ReadPlayTimeRequest } from '../../../src/application/game/read-play-time';
import { Result } from '../../../src/application/result';
import type { UseCase } from '../../../src/application/use-case';
import type { PauseUseCases } from '../../../src/adapters/game-presenter';
import type { ElapsedTime } from '../../../src/domain/shared/elapsed-time';

// Plain stand-ins for the boundaries that `GamePresenter` takes and that a test of another rule
// does not use. The pause pair pauses and resumes nothing, the clock gives no time and the preview
// accepts no move.
export const pauseStandIn: PauseUseCases = {
  pauseGame: { execute: async () => Result.success(undefined) },
  resumeGame: { execute: async () => Result.success(undefined) },
};

export const playTimeStandIn: UseCase<ReadPlayTimeRequest, ElapsedTime | undefined> = {
  execute: async () => Result.success(undefined),
};

export const previewStandIn: UseCase<PreviewMoveRequest<string>, MovePreview<never>> = {
  execute: async () => Result.success({ accepted: undefined, cleared: [] }),
};
