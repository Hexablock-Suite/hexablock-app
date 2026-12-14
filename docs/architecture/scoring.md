# Scoring

Each variant gives the engine one [`IScoringPolicy`](../../src/domain/engine/turn/scoring-policy.ts). After each accepted turn, the engine adds the points of the policy to the score of the game. A policy reads the photo of the state before and after the turn and keeps no game data. The points are a [`Score`](../../src/domain/shared/score.ts), a safe integer of 0 or more. A policy that gives any other number throws a `RangeError`, and the engine does not keep the turn.

## Hexa Lines

`points = cells + 10 × lines × (lines + streak - 1)`

- [`LinesScoring`](../../src/domain/variants/hexa-lines/lines-scoring.ts) gives 1 point for each placed cell and 10 for each cleared line.
- [`ComboMultiplierDecorator`](../../src/domain/variants/hexa-lines/combo-multiplier-decorator.ts) wraps it and multiplies the line points by the [`ComboFactor`](../../src/domain/variants/hexa-lines/combo-factor.ts). The cell points keep factor 1.
- The streak counts the placements in a row that clear a line, with the current one. A placement that clears no line has no bonus.

| Placement of one cell | Streak | Points              |
| --------------------- | ------ | ------------------- |
| Clears 1 line         | 1      | 1 + 10 × 1 × 1 = 11 |
| Clears 2 lines        | 1      | 1 + 10 × 2 × 2 = 41 |
| Clears 1 line         | 2      | 1 + 10 × 1 × 2 = 21 |

[`lines-business-rules.test.ts`](../../test/application/lines-business-rules.test.ts) covers these rules.

## Hexa Merge

`points = the sum of the tiles that the merges make`

[`MergeScoring`](../../src/domain/variants/hexa-merge/merge-scoring.ts) has no constant. A slide that makes a 16 and a 4 gives 20 points. The new tile of the turn adds nothing, and a slide with no merge gives 0. [`merge-business-rules.test.ts`](../../test/application/merge-business-rules.test.ts) covers these rules.

## Hexa Sort

`points = cleared tiles × 10`

- [`SortScoring`](../../src/domain/variants/hexa-sort/sort-scoring.ts) counts every tile of each stack that clears. A stack of 11 tiles gives 110 points.
- A won level also gives stars by moves. Each star of the level file has a `maxMoves`.

[`sort-points.test.ts`](../../test/domain/variants/hexa-sort/sort-points.test.ts) covers the points.

## Hexa Fit

Fit grades a won level with stars, not with points. [`FitScoring`](../../src/domain/variants/hexa-fit/fit-scoring.ts) gives 0 on every turn.

- A star needs both `moves <= maxMoves` and `elapsedMs <= maxElapsedMs`.
- Each accepted place, rotate and remove counts one move. A rejected move counts nothing, and an undo takes the count back.
- With one star of 10 moves and 60,000 ms, a play of 10 moves in 60,000 ms gets the star. A play of 10 moves in 60,001 ms gets none.

## Stars

[`starsOf()`](../../src/domain/progress/star-count.ts) counts the stars of Fit and Sort. The stars are cumulative: the count stops at the first threshold that the play misses. [`FitLevel`](../../src/domain/variants/hexa-fit/fit-level.ts) and [`SortLevel`](../../src/domain/variants/hexa-sort/sort-level.ts) keep the thresholds of their level file.

The best result of a level has more stars, then fewer moves, then less time. A full tie keeps the stored result. The backend ranks the leaderboard of a level in the same order.
