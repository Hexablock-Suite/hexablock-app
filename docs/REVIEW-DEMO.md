# Review demo

Two changes show that the tests survive a refactor and catch a change of behavior ([#498](https://github.com/Hexablock-Suite/hexablock-app/issues/498)). Make each change on its own scratch branch, and never merge it. The results below are from commit `4a2b64ec`, run on 2026-12-12 ([#864](https://github.com/Hexablock-Suite/hexablock-app/issues/864)). On the unchanged commit, `pnpm test` gives `Tests: 1657 passed, 1657 total`, with 120 suites passed.

**1. A refactor that keeps the behavior.** Rename the private method `isLocked` of the use case `StartGame` to `isLevelLocked`. The tests reach the method only through `StartGame.execute()`, so no test names it.

```bash
git switch -c demo/refactor main
# In src/application/game/start-game.ts, rename isLocked to isLevelLocked:
# the declaration of the method and its one call in execute().
pnpm format       # the longer name wraps the declaration of the method
git diff --stat   # 1 file changed: src/application/game/start-game.ts, no file of test/
pnpm test         # passes
git restore src/application/game/start-game.ts   # undo the edit, or the switch takes it to main
git switch main && git branch -D demo/refactor
```

```diff
-        if (await this.isLocked(levels, levelId)) {
+        if (await this.isLevelLocked(levels, levelId)) {
-  private async isLocked(levels: readonly LevelDefinition[], levelId: LevelId): Promise<boolean> {
+  private async isLevelLocked(
+    levels: readonly LevelDefinition[],
+    levelId: LevelId,
+  ): Promise<boolean> {
```

Observed result: no test case changes, and `pnpm test` gives the counts of the unchanged commit, `Tests: 1657 passed, 1657 total`. Without `pnpm format`, `pnpm format:check` fails on the longer line of the declaration. The class diagram `docs/architecture/classes.drawio` still names `isLocked`; the demo leaves it, because nobody merges the branch.

**2. A change of behavior.** Give 20 points, not 10, for each line that a placement clears in Hexa Lines.

```bash
git switch -c demo/behavior main
# In src/domain/variants/hexa-lines/line-count.ts, change POINTS_PER_LINE from 10 to 20.
pnpm test         # fails
git restore src/domain/variants/hexa-lines/line-count.ts
git switch main && git branch -D demo/behavior
```

Observed result: `Tests: 9 failed, 1648 passed, 1657 total`. The 9 failing cases are in four suites:

| Suite                                                    | Failing cases |
| -------------------------------------------------------- | ------------- |
| `test/application/lines-business-rules.test.ts`          | 5             |
| `test/application/continue-saved-game.test.ts`           | 1             |
| `test/application/turn-points.test.ts`                   | 2             |
| `test/domain/variants/hexa-lines/lines-clearing.test.ts` | 1             |

The first three are use case suites. In `lines-business-rules.test.ts`, the case `LIN-12 each cleared line adds 10 points › should_add_10_points_of_line_bonus_when_a_placement_clears_1_line` plays through `ApplyMove`, expects `Score` 11 (1 cell + 10 for the line) and receives 21. In `continue-saved-game.test.ts`, the case `the fixture record of each variant › should_replay_to_the_known_board_when_the_fixture_record_of_a_variant_is_continued` fails for the Hexa Lines record only: `ContinueSavedGame` refuses a record whose replay gives another score (SAV-11). Under a heavy machine load, a contract test can also pass its 5 s timeout; that failure is not a part of the demo.
