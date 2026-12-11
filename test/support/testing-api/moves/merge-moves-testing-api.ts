import type { Outcome } from '../../../../src/domain/engine/events/outcome';
import type { HexAxis, HexCoord } from '../../../../src/domain/engine/geometry/hex-topology';
import { GameId } from '../../../../src/domain/shared/game-id';
import { GameEngine } from '../../../../src/domain/engine/turn/game-engine';
import { MergeFactory } from '../../../../src/domain/variants/hexa-merge/merge-factory';
import type { Result } from '../../../../src/application/result';
import type { CompositionRoot } from '../../../../src/infrastructure/composition-root';
import { MergeScoring } from '../../../../src/domain/variants/hexa-merge/merge-scoring';
import type {
  MergeSnapshot,
  MergeView,
} from '../../../../src/domain/variants/hexa-merge/merge-state';
import type { MergeTile } from '../../../../src/domain/variants/hexa-merge/merge-tile';
import { TileMerged } from '../../../../src/domain/variants/hexa-merge/tile-merged';
import type { Slide } from '../../../../src/domain/variants/hexa-merge/slide';
import { gameUseCases, valueOf } from '../../application/game-use-cases';
import { BOARD_ID, STATE_ID } from '../../engine/entity-ids';
import { MATCH_ID } from '../../engine/match-id';
import type { TileAt } from '../../mothers/move-merge-mother';
import {
  type HexMergeState,
  mergeFactory,
  hexTopology,
  mergeGame,
  valueOf as tileValueOf,
} from '../../variants/hexa-merge/merge-game';
import { tileMergedDataOf } from '../../variants/hexa-merge/tile-merged';
import { mergeViewData } from '../../variants/view-data';
import { shownTiles, tilesOf } from './merge-tiles';
import { type AppliesMoves, type Moved, MovesTestingApi } from './moves-testing-api';
import { movesRoot } from './root-wiring';
import { turnLinesOf } from './turn-lines';
import { seededDraw } from '../../engine/step-random';

// The variant factory of Hexa Merge that `root` registers on the hexagon.
function registeredMergeFactory(root: CompositionRoot = movesRoot()): MergeFactory<HexCoord> {
  const factory = root
    .registry()
    .gameOf(GameId.of('hexa-merge'))
    .withFactory({ use: (_gameId, variant) => variant as unknown });
  if (!(factory instanceof MergeFactory)) throw new Error('The root registers no MergeFactory.');
  return factory as MergeFactory<HexCoord>;
}

// Makes each start of the Merge game of `root` on the hexagon take back the photo of the board
// `chosen`, which has the size that the root registers. The start still reads the draw of the
// match, and the registered target stays (#810).
export function startTheMergeGameOfWith(root: CompositionRoot, chosen: HexMergeState): void {
  const factory = registeredMergeFactory(root);
  const createInitialState = factory.createInitialState.bind(factory);
  jest.spyOn(factory, 'createInitialState').mockImplementation((matchId, _stateId, _id, draw) => {
    const state = createInitialState(matchId, STATE_ID, BOARD_ID, draw) as unknown as HexMergeState;
    state.restore(chosen.snapshot() as MergeSnapshot<MergeTile, HexCoord, HexAxis>);
    return state as unknown as ReturnType<typeof createInitialState>;
  });
}

// The slides of a Hexa Merge game that starts from a chosen board, with `MergeRules` and
// `MergeScoring` (issue #495).
export class MergeMovesTestingApi extends MovesTestingApi<MergeTile, HexCoord, Slide<HexAxis>> {
  private moves: AppliesMoves<MergeTile, HexCoord, Slide<HexAxis>> | undefined;
  private undo: (() => Promise<Result<Moved<MergeTile, HexCoord>>>) | undefined;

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

  givenAnUndoableBoard(initial: HexMergeState): this {
    const factory = mergeFactory();
    const { games, applyMove, undoMove } = gameUseCases(factory, this.eventPublisher());
    const game = new GameEngine(
      MATCH_ID,
      GameId.of('hexa-merge'),
      factory.createRules(),
      new MergeScoring<HexCoord, HexAxis>(),
      factory.createHistory(),
    );
    game.start(initial);
    games.replace(game);
    this.moves = applyMove;
    this.undo = () => undoMove.execute({});
    return this;
  }

  // The first state of the registered factory keeps the registered target. It takes back the
  // photo of a chosen board of the same size, which keeps the tiles and no new tile.
  givenTheRegisteredGameWithTheBoard(chosen: HexMergeState): this {
    const state = registeredMergeFactory().createInitialState(
      MATCH_ID,
      STATE_ID,
      BOARD_ID,
      seededDraw(1),
    ) as unknown as HexMergeState;
    state.restore(chosen.snapshot() as MergeSnapshot<MergeTile, HexCoord, HexAxis>);
    return this.givenABoard(state);
  }

  // The Hexa Merge game of the composition root, with its own `ApplyMove` and `UndoMove`, so the
  // offer to continue is the one that the root wires (MER-13). A start of the registered factory
  // draws its first tiles from a seed, so the given part makes that start take back the photo
  // of a chosen board of the same size. The registered target stays.
  givenTheGameOfTheRootThatStartsWith(chosen: HexMergeState): this {
    const root = movesRoot();
    startTheMergeGameOfWith(root, chosen);
    const game = root.gameUseCases(GameId.of('hexa-merge'));
    this.moves = game.applyMove as unknown as AppliesMoves<MergeTile, HexCoord, Slide<HexAxis>>;
    this.undo = () => game.undoMove.execute({}) as Promise<Result<Moved<MergeTile, HexCoord>>>;
    return this.arrange(async () => {
      valueOf(await game.startGame.execute({}));
    });
  }

  whenTheSlideIsUndone(): Promise<this> {
    const undo = this.undo;
    if (undo === undefined) throw new RangeError('No given method opened a game of the root.');
    return this.act(undo);
  }

  // Whether the answer of every `when...` call offers to continue, in call order.
  thenTheOffersToContinueAre(offers: boolean[]): this {
    expect(this.values().map((value) => value.offersToContinue === true)).toEqual(offers);
    return this;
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

  // The value of the tile of each `TileMerged` event. The `TilesSlid` and `TileAdded` events of
  // the slides do not count here (#293).
  thenTheMergedTileValuesAre(values: number[]): this {
    expect(
      this.events()
        .filter((event) => event instanceof TileMerged)
        .map((event) => tileValueOf(tileMergedDataOf<MergeTile>(event).tile)),
    ).toEqual(values);
    return this;
  }

  // No event of the slides merges two tiles. A slide still gives its `TilesSlid` event (#293).
  thenNoTileIsMerged(): this {
    expect(this.events().filter((event) => event instanceof TileMerged)).toEqual([]);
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

  // One line for each event that the answer of the last slide gives, in the order of the turn
  // (#293).
  thenTheTurnGives(lines: readonly string[]): this {
    expect(turnLinesOf(this.value().events ?? [], (at: HexCoord) => hexTopology.key(at))).toEqual(
      lines,
    );
    return this;
  }

  // Whether the last answer shows the target tile, as the Merge view delivers it.
  private targetReached(): boolean {
    return mergeViewData(this.value().payload as MergeView).targetReached;
  }
}
