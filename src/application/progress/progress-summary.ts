import type { Score } from '../../domain/shared/score';

// The saved progress of one game, as `LoadProgress` reads it: the plain response model of the
// use case (issue #519), in the form of `LevelSummary` (decision 58).
// It holds no `GameProgress`, so a caller holds no object that can change the progress.
// `highScore` exists only when the saved progress keeps a high score.
// A presenter of layer 3 receives the number of the score with `deliverTo()` (decision 29).
export interface ProgressSummary {
  readonly highScore?: Score;
}
