import type { FailureCode, Result } from '../../../../src/application/result';
import { HexGeometry } from '../../../../src/domain/engine/geometry/hex-geometry';
import type { HexCoord } from '../../../../src/domain/engine/geometry/hex-topology';
import { GameId } from '../../../../src/domain/shared/game-id';
import { FitFactory } from '../../../../src/domain/variants/hexa-fit/fit-factory';
import type { FitMove } from '../../../../src/domain/variants/hexa-fit/fit-move';
import type { FitLevel } from '../../../../src/domain/variants/hexa-fit/fit-level';
import type { FitView } from '../../../../src/domain/variants/hexa-fit/fit-state';
import type { PieceId } from '../../../../src/domain/variants/hexa-fit/piece-id';
import { levelDefinitionOf } from '../../../../src/adapters/level-file-section';
import { errorOf, gameUseCases, valueOf } from '../../application/game-use-cases';
import { GameLevelRepositoryDouble } from '../../doubles/game-level-repository-double';
import { ManualClock } from '../../engine/manual-clock';
import { delivered } from '../../engine/value-receiver';
import type { LevelFile } from '../../mothers/level-file-mother';
import { LevelMother } from '../../mothers/level-mother';
import type { FitTry } from '../../mothers/move-fit-mother';
import { fitViewData } from '../../variants/view-data';
import { fitLevels } from '../game/level-variants';
import { levelGameOver } from '../wiring/game-wiring';
import { type AppliesMoves, type Moved, MovesTestingApi } from './moves-testing-api';
import { turnLinesOf } from './turn-lines';

const hexTopology = new HexGeometry().createTopology();

// What a move result shows: the piece on each filled cell as `q,r:piece`, sorted, the tray,
// the placed pieces and the move count.
export interface FitShown {
  readonly cells: string[];
  readonly tray: string[];
  readonly placed: string[];
  readonly moves: number;
}

// The placed pieces, the move count and the count of filled cells of an answer.
export interface FitPieces {
  readonly placed: string[];
  readonly moves: number;
  readonly filled: number;
}

function shown(result: Moved<unknown, unknown>): FitShown {
  const { remaining, placed, moves } = fitViewData(result.payload as FitView<unknown>);
  const cells = result.cells as [HexCoord, PieceId][];
  return {
    cells: cells.map(([c, id]) => `${delivered(hexTopology.key(c))}:${delivered(id)}`).sort(),
    tray: remaining.map((piece) => delivered(piece.occupant()) as string),
    placed: placed.map((id) => delivered(id)),
    moves: delivered(moves),
  };
}

// The keys of the free cells of a move result, sorted.
function freeKeys(result: Moved<unknown, unknown>): string[] {
  return (result.freeSpaces as HexCoord[]).map((c) => delivered(hexTopology.key(c))).sort();
}

// The moves of a Hexa Fit game on the real engine (issue #495).
export class FitMovesTestingApi extends MovesTestingApi<unknown, unknown, unknown> {
  private moves: AppliesMoves<unknown, unknown, unknown> | undefined;
  private tried: { name: string; result: Result<unknown> }[] = [];
  private readonly givenRefusals: Result<unknown>[] = [];
  private readonly givenMoveCounts: number[] = [];

  protected applyMove(): AppliesMoves<unknown, unknown, unknown> {
    if (this.moves === undefined) throw new RangeError('No given method opened a game.');
    return this.moves;
  }

  // A new game of the level of `file` on the hexagon. `StartGame` starts the level by its id over
  // a level repository double that holds the one file, so no bundled level is read (#639).
  givenAStartedLevelOfTheFile(file: LevelFile): this {
    const variant = fitLevels(new HexGeometry(), new ManualClock());
    const { startGame, applyMove } = levelGameOver({
      gameId: GameId.of('hexa-fit'),
      registered: variant.factoryOf(levelDefinitionOf(file)),
      levels: new GameLevelRepositoryDouble([file]),
      levelVariant: variant,
      events: this.eventPublisher(),
    });
    this.moves = applyMove as unknown as AppliesMoves<unknown, unknown, unknown>;
    return this.arrange(async () => {
      valueOf(await startGame.execute({ levelId: LevelMother.id(file.levelId) }));
    });
  }

  // A new game of the one level `level` on the hexagon.
  givenAStartedGameOfTheLevel(level: FitLevel<HexCoord>): this {
    const { startGame, applyMove } = gameUseCases(
      new FitFactory(new HexGeometry(), level, new ManualClock()),
      this.eventPublisher(),
    );
    this.moves = applyMove as unknown as AppliesMoves<unknown, unknown, unknown>;
    return this.arrange(async () => {
      valueOf(await startGame.execute({}));
    });
  }

  givenAPlayedMoveAndNotesItsCount(move: FitMove<HexCoord>): this {
    return this.arrange(async () => {
      const result = valueOf(await this.applyMove().execute({ move }));
      this.givenMoveCounts.push(shown(result).moves);
    });
  }

  thenTheGivenMoveCountsAre(counts: number[]): this {
    expect(this.givenMoveCounts).toEqual(counts);
    return this;
  }

  // A refused move is part of the Given state when the next action must show that it changed
  // nothing. Its own response is covered by a separate one-action case.
  givenARefusedMove(move: FitMove<HexCoord>): this {
    return this.arrange(async () => {
      this.givenRefusals.push(await this.applyMove().execute({ move }));
    });
  }

  // Each move of `tries` is refused, one after the other, on the same game.
  givenEveryMoveIsRefused(tries: readonly FitTry[]): this {
    tries.forEach(({ move }) => this.givenARefusedMove(move));
    return this;
  }

  thenTheGivenMovesWereRejected(): this {
    this.givenRefusals.forEach((result) => expect(errorOf(result).code).toBe('move-rejected'));
    return this;
  }

  // Plays each move in turn and keeps its answer under its name.
  async whenEachMoveIsTried(tries: readonly FitTry[]): Promise<this> {
    this.tried = [];
    for (const { name, move } of tries) {
      await this.whenAMoveIsPlayed(move);
      this.tried.push({ name, result: this.result() });
    }
    return this;
  }

  // No tried move has another answer than `move-rejected`.
  thenEveryTriedMoveIsRejected(): this {
    const accepted = this.tried
      .filter(({ result }) => result.ok || result.error.code !== 'move-rejected')
      .map(({ name }) => name);
    expect(accepted).toEqual([]);
    return this;
  }

  // Every tried move fails, and `code` is the only error code.
  thenTheTriedMovesFailOnlyWith(code: FailureCode): this {
    expect(new Set(this.tried.map(({ result }) => errorOf(result).code))).toEqual(new Set([code]));
    return this;
  }

  thenTheMoveShows(expected: FitShown): this {
    expect(shown(this.value())).toEqual(expected);
    return this;
  }

  thenTheFilledCellsAre(cells: string[]): this {
    expect(shown(this.value()).cells).toEqual(cells);
    return this;
  }

  thenTheFreeCellsAre(keys: string[]): this {
    expect(freeKeys(this.value())).toEqual(keys);
    return this;
  }

  thenTheMoveCountIs(count: number): this {
    expect(shown(this.value()).moves).toBe(count);
    return this;
  }

  // The move count of the answer of every `when...` call, in call order.
  thenTheMoveCountsAre(counts: number[]): this {
    expect(this.values().map((value) => shown(value).moves)).toEqual(counts);
    return this;
  }

  thenThePiecesAre(expected: FitPieces): this {
    const result = this.value();
    const { placed, moves } = fitViewData(result.payload as FitView<unknown>);
    expect({
      placed: placed.map((id) => delivered(id)),
      moves: delivered(moves),
      filled: result.cells.length,
    }).toEqual(expected);
    return this;
  }

  // The events of the turn of the last answer, one line for each event, in their order (#293).
  thenTheTurnGives(lines: readonly string[]): this {
    expect(turnLinesOf(this.value().events ?? [], (at: HexCoord) => hexTopology.key(at))).toEqual(
      lines,
    );
    return this;
  }
}
