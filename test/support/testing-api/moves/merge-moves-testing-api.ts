import type { Outcome } from '../../../../src/domain/engine/events/outcome';
import type { HexAxis, HexCoord } from '../../../../src/domain/engine/geometry/hex-topology';
import { GameId } from '../../../../src/domain/shared/game-id';
import { MergeFactory } from '../../../../src/domain/variants/hexa-merge/merge-factory';
import { MergeScoring } from '../../../../src/domain/variants/hexa-merge/merge-scoring';
import type {
  MergeSnapshot,
  MergeView,
} from '../../../../src/domain/variants/hexa-merge/merge-state';
import type { MergeTile } from '../../../../src/domain/variants/hexa-merge/merge-tile';
import type { Slide } from '../../../../src/domain/variants/hexa-merge/slide';
import { gameUseCases } from '../../application/game-use-cases';
import { BOARD_ID, STATE_ID } from '../../engine/entity-ids';
import { MATCH_ID } from '../../engine/match-id';
import type { TileAt } from '../../mothers/move-merge-mother';
import {
  type HexMergeState,
  mergeFactory,
  mergeGame,
  valueOf as tileValueOf,
} from '../../variants/hexa-merge/merge-game';
import { tileMergedDataOf } from '../../variants/hexa-merge/tile-merged';
import { mergeViewData } from '../../variants/view-data';
import { shownTiles, tilesOf } from './merge-tiles';
import { type AppliesMoves, MovesTestingApi } from './moves-testing-api';
import { movesRoot } from './root-wiring';

// The variant factory of Hexa Merge that the composition root registers on the hexagon.
function registeredMergeFactory(): MergeFactory<HexCoord> {
  const factory = movesRoot()
    .registry()
    .gameOf(GameId.of('hexa-merge'))
    .withFactory({ use: (_gameId, variant) => variant as unknown });
  if (!(factory instanceof MergeFactory)) throw new Error('The root registers no MergeFactory.');
  return factory as MergeFactory<HexCoord>;
}

// The slides of a Hexa Merge game that starts from a chosen board, with `MergeRules` and
// `MergeScoring` (issue #495).
export class MergeMovesTestingApi extends MovesTestingApi<MergeTile, HexCoord, Slide<HexAxis>> {
  private moves: AppliesMoves<MergeTile, HexCoord, Slide<HexAxis>> | undefined;

  protected applyMove(): AppliesMoves<MergeTile, HexCoord, Slide<HexAxis>> {
    if (this.moves === undefined) throw new RangeError('No given method opened a game.');
    return this.moves;
  }

  givenABoard(initial: HexMergeState): this {
    const { games, applyMove } = gameUseCases(mergeFactory(), this.eventPublisher());
    games.replace(mergeGame(initial, new MergeScoring<HexCoord, HexAxis>()).engine);
    this.moves = applyMove;
    return this;
  }

  // The first state of the registered factory keeps the registered target. It takes back the
  // photo of a chosen board of the same size, which keeps the tiles and no new tile.
  givenTheRegisteredGameWithTheBoard(chosen: HexMergeState): this {
    const state = registeredMergeFactory().createInitialState(
      MATCH_ID,
      STATE_ID,
      BOARD_ID,
    ) as unknown as HexMergeState;
    state.restore(chosen.snapshot() as MergeSnapshot<MergeTile, HexCoord, HexAxis>);
    return this.givenABoard(state);
  }

  thenTheTilesAre(tiles: readonly TileAt[]): this {
    expect(tilesOf(this.value())).toEqual(shownTiles(tiles));
    return this;
  }

  thenTheTileCountIs(count: number): this {
    expect(tilesOf(this.value())).toHaveLength(count);
    return this;
  }

  // The last answers of `this` and `other` show the same tiles.
  thenTheTilesAreThoseOf(other: MergeMovesTestingApi): this {
    expect(tilesOf(this.value())).toEqual(tilesOf(other.value()));
    return this;
  }

  // Besides the tiles `others`, the answer shows one tile that matches `pattern`.
  thenTheOnlyOtherTileMatches(others: readonly TileAt[], pattern: RegExp): this {
    const expected = shownTiles(others);
    expect(tilesOf(this.value()).filter((tile) => !expected.includes(tile))).toEqual([
      expect.stringMatching(pattern),
    ]);
    return this;
  }

  // The values of every tile of the answer except the tile `slid`.
  thenTheTileValuesBesidesAre(slid: TileAt, values: string[]): this {
    const [known] = shownTiles([slid]);
    expect(
      tilesOf(this.value())
        .filter((tile) => tile !== known)
        .map((tile) => tile.split(':')[1] as string),
    ).toEqual(values);
    return this;
  }

  // Each cell of the answer, as «lies on `at`» and the value of its tile.
  thenTheCellsComparedTo(at: HexCoord, expected: [boolean, number][]): this {
    expect(this.value().cells.map(([c, tile]) => [c.equals(at), tileValueOf(tile)])).toEqual(
      expected,
    );
    return this;
  }

  // The value of the tile of each `TileMerged` event.
  thenTheMergedTileValuesAre(values: number[]): this {
    expect(
      this.events().map((event) => tileValueOf(tileMergedDataOf<MergeTile>(event).tile)),
    ).toEqual(values);
    return this;
  }

  // The tiles, the «target reached» flag of the Merge view and the outcome of the answer.
  thenTheTargetViewShows(tiles: readonly TileAt[], reached: boolean, outcome: Outcome): this {
    const result = this.value();
    expect([tilesOf(result), this.targetReached(), result.outcome]).toEqual([
      shownTiles(tiles),
      reached,
      outcome,
    ]);
    return this;
  }

  thenTheTilesAndTheTargetFlagAre(tiles: readonly TileAt[], reached: boolean): this {
    expect([tilesOf(this.value()), this.targetReached()]).toEqual([shownTiles(tiles), reached]);
    return this;
  }

  // Whether the last answer shows the target tile, as the Merge view delivers it.
  private targetReached(): boolean {
    return mergeViewData(this.value().payload as MergeView).targetReached;
  }
}
