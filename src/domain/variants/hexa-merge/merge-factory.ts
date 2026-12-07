import type { Board } from '../../engine/board/board';
import type { BoardId } from '../../engine/board/board-id';
import { BoardBuilder } from '../../engine/board/board-builder';
import { GameId } from '../../shared/game-id';
import type { GameStateId } from '../../engine/board/game-state-id';
import type { GeometryFactory } from '../../engine/geometry/geometry-factory';
import { HighScoreProgress } from '../../progress/high-score-progress';
import type { GridAxis } from '../../engine/geometry/grid-topology';
import type { MatchId } from '../../engine/match-id';
import { MoveHistory } from '../../engine/history/move-history';
import type { SeededPieceSource } from '../../engine/random/piece-source';
import type { RandomDraw } from '../../engine/random/random-draw';
import type { RegionSize } from '../../engine/geometry/region-size';
import type { IGameRules } from '../../engine/turn/rules';
import type { IScoringPolicy } from '../../engine/turn/scoring-policy';
import { UndoLimit } from '../../engine/history/undo-limit';
import type { IVariantFactory } from '../../engine/factory/variant-factory';
import type { Chance } from './chance';
import { MergeRules } from './merge-rules';
import { MergeScoring } from './merge-scoring';
import { MergeState, type MergeSnapshot } from './merge-state';
import type { MergeTile } from './merge-tile';
import { DEFAULT_FOUR_CHANCE, mergeTileSource } from './merge-tile-source';
import type { NewTile } from './new-tile';
import type { Slide } from './slide';
import { TargetBonusDecorator } from './target-bonus-decorator';

// The count of tiles on the first board. Statement §1.4 does not give it.
// D23 of `docs/REQUIREMENTS.md` gives two tiles: the value follows 2048, as the chance of a 4 does.
// The team accepted D23 on 2026-11-16 (#57).
// Only this file reads the two counts (issue #232).
const START_TILES = 2;

// The count of moves that the Merge history keeps (statement §5.1.8, APP-FR-08).
const MERGE_UNDO_LIMIT = 1;

// The settings of one Hexa Merge game: the board region, the target tile and the chance
// that a new tile is a 4. The settings hold no seed: each match gets its own (issue #417).
// It is a value object (classes.md decision 48, issue #210), in the form of `FitLevel`:
// it never changes, its fields are private, and two settings are equal when their parts are equal.
// An object literal is no longer the settings of a game.
// Each part is a value object that checks itself, so settings with a wrong chance cannot exist. `fourChance` defaults to `DEFAULT_FOUR_CHANCE`.
export class MergeSettings {
  private constructor(
    private readonly size: RegionSize,
    private readonly target: MergeTile,
    private readonly fourChance: Chance,
  ) {
    Object.freeze(this);
  }

  static of(
    size: RegionSize,
    target: MergeTile,
    fourChance: Chance = DEFAULT_FOUR_CHANCE,
  ): MergeSettings {
    return new MergeSettings(size, target, fourChance);
  }

  // The size of the board region of the game.
  boardSize(): RegionSize {
    return this.size;
  }

  // The tile that the player tries to make.
  targetTile(): MergeTile {
    return this.target;
  }

  // The chance that a new tile is a 4.
  chanceOfFour(): Chance {
    return this.fourChance;
  }

  // Two settings are equal when they hold the same size, the same target
  // and the same chance of a 4.
  equals(other: MergeSettings): boolean {
    return (
      this.size.equals(other.size) &&
      this.target.equals(other.target) &&
      this.fourChance.equals(other.fourChance)
    );
  }
}

// Abstract Factory (classes.md decision 31): the whole family of Hexa Merge.
// The bound `IMergeable` of `MergeRules` is bound here to `MergeTile` (decision 8).
// The piece source gives `NewTile` draws, so the factory binds `TPiece` to `NewTile<MergeTile>`.
// The geometry comes by composition (APP-FR-16, D11), so the factory runs on any figure.
// The contract of the geometry gives a topology with any axis, so a slide takes any `GridAxis`.
// The randomness of a match comes as its draw (R-domain-determinism, classes.md decision 25).
// The draw picks the seed of the match, so a new draw gets other tiles (issue #417),
// and the same draw gives the same game (APP-NFR-07, #530).
export class MergeFactory<TCoord> implements IVariantFactory<
  MergeTile,
  TCoord,
  Slide<GridAxis>,
  MergeState<MergeTile, TCoord, GridAxis>,
  NewTile<MergeTile>
> {
  private readonly gameId = GameId.of('hexa-merge');

  constructor(
    private readonly geometry: GeometryFactory<TCoord>,
    private readonly settings: MergeSettings,
  ) {}

  // True when `gameId` names Hexa Merge. The id stays private (issue #234).
  isFor(gameId: GameId): boolean {
    return this.gameId.equals(gameId);
  }

  createRules(): IGameRules<Slide<GridAxis>, MergeState<MergeTile, TCoord, GridAxis>> {
    return new MergeRules<MergeTile, TCoord, GridAxis>();
  }

  // Hexa Merge has no timer (classes.md decision 19).
  createTimer(_matchId: MatchId): undefined {
    return undefined;
  }

  createScoring(): IScoringPolicy<MergeState<MergeTile, TCoord, GridAxis>> {
    return new TargetBonusDecorator(new MergeScoring<TCoord, GridAxis>());
  }

  // A new source for each match, from the seed that the draw of the match picks.
  createPieceSource(draw: RandomDraw): SeededPieceSource<NewTile<MergeTile>> {
    return mergeTileSource(draw.pickSeed(), this.settings.chanceOfFour());
  }

  createBoard(boardId: BoardId): Board<MergeTile, TCoord> {
    return new BoardBuilder(this.geometry)
      .withRegion(this.settings.boardSize())
      .build<MergeTile>(boardId);
  }

  // The first tiles come from the same source as the later tiles.
  // The state keeps the target tile of the settings (issue #426).
  createInitialState(
    matchId: MatchId,
    stateId: GameStateId,
    boardId: BoardId,
    draw: RandomDraw,
  ): MergeState<MergeTile, TCoord, GridAxis> {
    const state = new MergeState(
      stateId,
      matchId,
      this.createBoard(boardId),
      this.createPieceSource(draw),
      this.settings.targetTile(),
    );
    for (let i = 0; i < START_TILES; i += 1) state.addNewTile();
    return state;
  }

  // Hexa Merge undoes one move (APP-FR-08, classes.md decision 3).
  createHistory(): MoveHistory<Slide<GridAxis>, MergeSnapshot<MergeTile, TCoord, GridAxis>> {
    return new MoveHistory(UndoLimit.of(MERGE_UNDO_LIMIT));
  }

  // Hexa Merge keeps a high score (APP-FR-04).
  createProgressModel(): HighScoreProgress {
    return new HighScoreProgress();
  }
}
