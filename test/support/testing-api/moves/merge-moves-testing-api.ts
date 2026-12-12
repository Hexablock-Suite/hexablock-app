import type { KeyValueStore } from '../../../../src/adapters/key-value-store';
import { Outcome } from '../../../../src/domain/engine/events/outcome';
import type { HexAxis, HexCoord } from '../../../../src/domain/engine/geometry/hex-topology';
import { GameId } from '../../../../src/domain/shared/game-id';
import { TopologyId } from '../../../../src/domain/shared/topology-id';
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
import { InMemoryKeyValueStore } from '../../adapters/in-memory-key-value-store';
import { errorOf, gameUseCases, valueOf } from '../../application/game-use-cases';
import { BOARD_ID, STATE_ID } from '../../engine/entity-ids';
import { MATCH_ID } from '../../engine/match-id';
import { delivered } from '../../engine/value-receiver';
import { GameIdMother } from '../../mothers/game-id-mother';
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
import { savedGameKeyOf } from '../saved-game/saved-game-testing-api';
import { shownTiles, tilesOf } from './merge-tiles';
import { type AppliesMoves, type Moved, MovesTestingApi } from './moves-testing-api';
import { gamesWithTheMergeTarget, movesRoot } from './root-wiring';
import { turnLinesOf } from './turn-lines';
import { seededDraw } from '../../engine/step-random';

// The variant factory of Hexa Merge that the composition root registers on the hexagon.
function registeredMergeFactory(): MergeFactory<HexCoord> {
  const factory = movesRoot()
    .registry()
    .gameOf(GameId.of('hexa-merge'))
    .withFactory({ use: (_gameId, variant) => variant as unknown });
  if (!(factory instanceof MergeFactory)) throw new Error('The root registers no MergeFactory.');
  return factory as MergeFactory<HexCoord>;
}

// Puts the saved game `record` in `store`, the store of `root`, and continues it with the real
// `ContinueSavedGame` (#854). A record that does not replay to its check values fails the test.
export async function continueMergeGame(
  root: CompositionRoot,
  store: KeyValueStore,
  record: string,
): Promise<void> {
  const merge = GameIdMother.merge();
  await store.set(savedGameKeyOf(merge, TopologyId.hex), record);
  const { savedGame } = root.gameUseCases(merge);
  if (savedGame === undefined) throw new RangeError('The root keeps no saved game.');
  valueOf(await savedGame.continueSavedGame.execute({}));
}

// The slides of a Hexa Merge game that starts from a chosen board, with `MergeRules` and
// `MergeScoring` (issue #495).
export class MergeMovesTestingApi extends MovesTestingApi<MergeTile, HexCoord, Slide<HexAxis>> {
  private moves: AppliesMoves<MergeTile, HexCoord, Slide<HexAxis>> | undefined;
  private undo: (() => Promise<Result<Moved<MergeTile, HexCoord>>>) | undefined;
  private tilesWithNoRejection: string[] | undefined;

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

  // The Hexa Merge game of the composition root with the target `target`, which continues the saved
  // game `record`. Its `ApplyMove` and `UndoMove` are the ones of the root, so the offer to
  // continue is the registered one, as the root wires it (MER-13).
  givenASavedGameOfTheRootWithTheTarget(target: number, record: string): this {
    const store = new InMemoryKeyValueStore();
    const root = movesRoot(store, gamesWithTheMergeTarget(target));
    const game = root.gameUseCases(GameIdMother.merge());
    this.moves = game.applyMove as unknown as AppliesMoves<MergeTile, HexCoord, Slide<HexAxis>>;
    this.undo = () => game.undoMove.execute({}) as Promise<Result<Moved<MergeTile, HexCoord>>>;
    return this.arrange(() => continueMergeGame(root, store, record));
  }

  // A rejected slide of the Given part. A slide that the rules accept fails the test.
  givenARejectedSlide(slide: Slide<HexAxis>): this {
    return this.arrange(async () => {
      expect(errorOf(await this.applyMove().execute({ move: slide })).code).toBe('move-rejected');
    });
  }

  // Another game on the board `initial` plays `slide` with no rejected slide before it.
  // Its tiles are kept for `thenTheTilesAreThoseOfTheGameWithNoRejection`.
  givenTheSlidePlayedOnAGameWithNoRejection(initial: HexMergeState, slide: Slide<HexAxis>): this {
    return this.arrange(async () => {
      const other = new MergeMovesTestingApi().givenABoard(initial);
      this.tilesWithNoRejection = tilesOf(
        valueOf(await other.applyMove().execute({ move: slide })),
      );
    });
  }

  // The undo of the last slide, in the Given part. A failure fails the test with its error code.
  givenTheSlideIsUndone(): this {
    return this.arrange(async () => {
      valueOf(await this.undoMove());
    });
  }

  whenTheSlideIsUndone(): Promise<this> {
    return this.act(() => this.undoMove());
  }

  // The answer offers to continue past the target, or it does not.
  thenTheOfferToContinueIs(offered: boolean): this {
    expect(this.value().offersToContinue === true).toBe(offered);
    return this;
  }

  thenTheScoreShows(points: number): this {
    expect(delivered(this.value().score)).toBe(points);
    return this;
  }

  // The answer ends the game, and one event says so.
  thenTheGameIsOver(): this {
    return this.thenTheOutcomeIs(Outcome.gameOver).thenOneGameEndedEventSays(Outcome.gameOver);
  }

  // The player can play on, and no event ends the game.
  thenTheGameGoesOn(): this {
    return this.thenTheOutcomeIs(Outcome.playing).thenNoGameEndedEventIsPublished();
  }

  thenTheTilesAre(tiles: readonly TileAt[]): this {
    expect(tilesOf(this.value())).toEqual(shownTiles(tiles));
    return this;
  }

  thenTheTileCountIs(count: number): this {
    expect(tilesOf(this.value())).toHaveLength(count);
    return this;
  }

  thenTheTilesAreThoseOfTheGameWithNoRejection(): this {
    expect(this.tilesWithNoRejection).toBeDefined();
    expect(tilesOf(this.value())).toEqual(this.tilesWithNoRejection);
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

  // The tiles and the «target reached» flag of the Merge view of the answer.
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

  private undoMove(): Promise<Result<Moved<MergeTile, HexCoord>>> {
    if (this.undo === undefined) throw new RangeError('No given method opened a game with undo.');
    return this.undo();
  }

  // Whether the last answer shows the target tile, as the Merge view delivers it.
  private targetReached(): boolean {
    return mergeViewData(this.value().payload as MergeView).targetReached;
  }
}
