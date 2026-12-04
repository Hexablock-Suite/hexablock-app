import type { MoveResult } from '../../../../src/application/game/move-result';
import type { GameId } from '../../../../src/domain/shared/game-id';
import type { FitView } from '../../../../src/domain/variants/hexa-fit/fit-state';
import { CompositionRoot } from '../../../../src/infrastructure/composition-root';
import { RecordingLogger } from '../../application/recording-logger';
import { ManualClock } from '../../engine/manual-clock';
import { delivered } from '../../engine/value-receiver';
import { LevelMother } from '../../mothers/level-mother';
import { fitViewData } from '../../variants/view-data';
import { TestingApi } from '../testing-api';

// The Testing API of `StartGame` as the composition root builds it (issues #579 and #495).
// The root has a manual clock and no store, as the app builds it for a first start.
export class RootStartTestingApi extends TestingApi<MoveResult<unknown, unknown>> {
  private readonly root = new CompositionRoot({
    clock: new ManualClock(),
    logger: new RecordingLogger(),
  });

  // With no level id, the game starts the registered game.
  whenAGameStarts(gameId: GameId, levelId?: string): Promise<this> {
    return this.act(() =>
      this.root
        .gameUseCases(gameId)
        .startGame.execute(levelId === undefined ? {} : { levelId: LevelMother.id(levelId) }),
    );
  }

  // A space is a cell of the answer or a free space: the two lists name each space of the board
  // once.
  thenTheBoardOffersSpaces(count: number): this {
    const started = this.value();
    expect(started.cells.length + started.freeSpaces.length).toBe(count);
    return this;
  }

  thenTheFitGameStartsAs(expected: {
    filled: number;
    free: number;
    tray: string[];
    placed: unknown[];
    moves: number;
  }): this {
    const started = this.value();
    const { remaining, placed, moves } = fitViewData(started.payload as FitView<unknown>);
    expect({
      filled: started.cells.length,
      free: started.freeSpaces.length,
      tray: remaining.map((piece) => delivered(piece.occupant())),
      placed,
      moves: delivered(moves),
    }).toEqual(expected);
    return this;
  }
}
