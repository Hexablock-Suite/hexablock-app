import { BoardId } from '../../../../src/domain/engine/board/board-id';
import { GameStateId } from '../../../../src/domain/engine/board/game-state-id';
import { MatchId } from '../../../../src/domain/engine/match-id';
import { gameUseCases, valueOf } from '../../application/game-use-cases';
import { seededDraw } from '../../engine/step-random';
import { linesFactory } from '../../variants/hexa-lines/lines-game';
import { TestingApi } from '../testing-api';

// The use cases open the first game with the match id `match-1`.
const MATCH = MatchId.of('match-1');
const OTHER = MatchId.of('match-2');

// The Testing API of a running game that gets a state of another match (#236 and #495).
export class StateIdentityTestingApi extends TestingApi<unknown> {
  private startForeignState: (() => void) | undefined;
  private belongsToItsMatch: (() => boolean) | undefined;
  private occupied: (() => unknown) | undefined;
  private occupiedBefore: unknown;
  private thrown: unknown;

  givenAStartedLinesGame(): this {
    const factory = linesFactory();
    const { games, startGame } = gameUseCases(factory);
    const foreignState = factory.createInitialState(
      OTHER,
      GameStateId.of(MATCH),
      BoardId.of(MATCH),
      seededDraw(1),
    );
    this.startForeignState = () => games.running().start(foreignState);
    this.occupied = () => games.running().snapshot().boardCopy().occupiedCells();
    this.belongsToItsMatch = () => games.running().snapshot().belongsTo(MATCH);
    return this.arrange(async () => void valueOf(await startGame.execute({})));
  }

  // The engine takes the state itself, with no use case.
  async whenAStateOfAnotherMatchStartsTheEngine(): Promise<this> {
    await this.arranged();
    this.occupiedBefore = this.occupied!();
    try {
      this.startForeignState!();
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

  thenTheBoardIsKept(): this {
    expect(this.occupied!()).toEqual(this.occupiedBefore);
    return this;
  }

  thenTheGameKeepsItsMatch(): this {
    expect(this.belongsToItsMatch!()).toBe(true);
    return this;
  }
}
