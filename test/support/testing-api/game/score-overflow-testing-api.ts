import type { MoveResult } from '../../../../src/application/game/move-result';
import type { ApplyMove } from '../../../../src/application/game/apply-move';
import { GameEngine } from '../../../../src/domain/engine/turn/game-engine';
import { PlayingPhase } from '../../../../src/domain/engine/turn/game-phase';
import { GameId } from '../../../../src/domain/shared/game-id';
import { Score } from '../../../../src/domain/shared/score';
import { MemoryGameRepository } from '../../application/game-use-cases';
import { RecordingPublisher } from '../../application/recording-publisher';
import type { FakeCell } from '../../engine/fake-cell';
import {
  emptyState,
  FakeRules,
  OnePointScoring,
  type FakeMove,
  type FakeState,
} from '../../engine/fake-game';
import { MATCH_ID } from '../../engine/match-id';
import { playMove } from '../../engine/play-move';
import type { SquareCoord } from '../../engine/square-topology';
import { GameMoveMother } from '../../mothers/game-move-mother';
import { TestingApi } from '../testing-api';
import { applyMoveOver } from '../wiring/play-wiring';

// The score of the state is the largest safe integer, so one more point passes it.
const FULL = Score.of(Number.MAX_SAFE_INTEGER);

// The Testing API of a turn whose points pass the largest safe integer (issues #203 and #495).
export class ScoreOverflowTestingApi extends TestingApi<MoveResult<unknown, unknown, unknown>> {
  private readonly games = new MemoryGameRepository<FakeCell, SquareCoord, FakeMove, FakeState>();
  private readonly publisher = new RecordingPublisher();
  private readonly applyMove: ApplyMove<FakeCell, SquareCoord, FakeMove, FakeState> = applyMoveOver(
    this.games,
    this.publisher,
  );
  private thrown: unknown;

  // One cell and the largest score: the only move would end the game with a total
  // that is not a valid score.
  givenAGameOneMoveFromAScorePastTheLargestSafeInteger(): this {
    const engine = new GameEngine(
      MATCH_ID,
      GameId.of('fake-game'),
      new FakeRules(),
      new OnePointScoring(),
    );
    const state = emptyState(1);
    state.addPoints(FULL);
    engine.start(state);
    this.games.replace(engine);
    return this;
  }

  whenTheMoveIsApplied(): Promise<this> {
    return this.act(() => this.applyMove.execute({ move: GameMoveMother.fake() }));
  }

  // The turn goes to the engine itself, with no use case.
  async whenTheEnginePlaysTheMove(): Promise<this> {
    await this.arranged();
    try {
      playMove(this.games.running(), GameMoveMother.fake());
    } catch (error) {
      this.thrown = error;
    }
    return this;
  }

  thenTheEngineThrows(error: Error): this {
    expect(() => {
      if (this.thrown !== undefined) throw this.thrown;
    }).toThrow(error);
    return this;
  }

  // No cell, the score and the phase of before the turn.
  thenTheGameIsAsBeforeTheTurn(): this {
    const engine = this.games.running();
    expect(engine.snapshot().boardCopy().occupiedCells()).toEqual([]);
    expect(engine.snapshot().scoreSoFar()).toEqual(FULL);
    expect(engine.currentPhase()).toBe(PlayingPhase.instance);
    return this;
  }

  thenNothingIsPublished(): this {
    expect(this.publisher.events).toEqual([]);
    return this;
  }

  thenTheEngineHoldsNoEvent(): this {
    expect(this.games.running().takeEvents()).toEqual([]);
    return this;
  }
}
