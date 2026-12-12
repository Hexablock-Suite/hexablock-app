import { AchievementCount } from '../../../../src/domain/achievements/achievement-count';
import { Board } from '../../../../src/domain/engine/board/board';
import { RegionSize } from '../../../../src/domain/engine/geometry/region-size';
import type { HexAxis, HexCoord } from '../../../../src/domain/engine/geometry/hex-topology';
import { FixedListPieceSource } from '../../../../src/domain/engine/random/piece-source';
import { GameEngine } from '../../../../src/domain/engine/turn/game-engine';
import { GameId } from '../../../../src/domain/shared/game-id';
import { Score } from '../../../../src/domain/shared/score';
import { MergeRules } from '../../../../src/domain/variants/hexa-merge/merge-rules';
import { MergeState } from '../../../../src/domain/variants/hexa-merge/merge-state';
import type { IMergeable } from '../../../../src/domain/variants/hexa-merge/mergeable';
import type { NewTile } from '../../../../src/domain/variants/hexa-merge/new-tile';
import type { Slide } from '../../../../src/domain/variants/hexa-merge/slide';
import { BOARD_ID, STATE_ID } from '../../engine/entity-ids';
import { MATCH_ID } from '../../engine/match-id';
import { delivered } from '../../engine/value-receiver';
import { hexTopology } from './merge-game';

// A cell of Hexa Merge that is not a `MergeTile`: a text. It exists only in test/.
// The rules need only `IMergeable` from a cell (statement §3.1, classes.md decision 8).
export interface LabelCell extends IMergeable<LabelCell> {
  readonly label: string;
}

// A cell with the text `label`. Two cells are equal when they have the same text, and a merge joins
// the two texts. `canMerge` tells which texts can merge: by default, two equal texts.
export function labelCell(
  label: string,
  canMerge: (one: string, other: string) => boolean = (one, other) => one === other,
): LabelCell {
  return {
    label,
    equals: (other) => other.label === label,
    canMergeWith: (other) => canMerge(label, other.label),
    mergeWith: (other) => labelCell(label + other.label, canMerge),
    asAchievementCount: () => AchievementCount.of(label.length),
  };
}

// A started Merge game on a hexagon of 3 rings with `cells` and the target `target`.
// No new tile appears after a slide, and no slide gives points.
export function labelGame(
  cells: readonly [HexCoord, LabelCell][],
  target: LabelCell = labelCell('target'),
) {
  const board = new Board<LabelCell, HexCoord, HexAxis>(
    BOARD_ID,
    hexTopology.region(RegionSize.of(3)),
    hexTopology,
  );
  for (const [at, cell] of cells) board.occupy(at, cell);
  const engine = new GameEngine<
    LabelCell,
    HexCoord,
    Slide<HexAxis>,
    MergeState<LabelCell, HexCoord, HexAxis>
  >(MATCH_ID, GameId.of('hexa-merge'), new MergeRules<LabelCell, HexCoord, HexAxis>(), {
    score: () => Score.of(0),
  });
  engine.start(
    new MergeState(
      STATE_ID,
      MATCH_ID,
      board,
      new FixedListPieceSource<NewTile<LabelCell>>([]),
      target,
    ),
  );
  return engine;
}

// The text of each filled cell, by the topology key of its coordinate.
export function labelsOf(game: ReturnType<typeof labelGame>): Record<string, string> {
  const cells = game.snapshot().boardCopy().occupiedCells();
  return Object.fromEntries(
    cells.map(([at, cell]) => [delivered(hexTopology.key(at)), cell.label]),
  );
}
