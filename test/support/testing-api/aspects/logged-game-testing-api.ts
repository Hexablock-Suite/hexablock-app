import { LoggingAspect } from '../../../../src/application/aspects/logging-aspect';
import type { GameEventPublisher } from '../../../../src/application/ports/game-event-publisher';
import type { UseCase } from '../../../../src/application/use-case';
import type { BoardState } from '../../../../src/domain/engine/board/board-state';
import type { Cloneable } from '../../../../src/domain/engine/cloneable';
import { Outcome } from '../../../../src/domain/engine/events/outcome';
import type { IVariantFactory } from '../../../../src/domain/engine/factory/variant-factory';
import { PlacePiece } from '../../../../src/domain/variants/hexa-lines/place-piece';
import { TrayPosition } from '../../../../src/domain/variants/hexa-lines/tray-position';
import { gameUseCases, valueOf } from '../../application/game-use-cases';
import { RecordingLogger } from '../../application/recording-logger';
import { ThrowingPublisher } from '../../doubles/throwing-publisher';
import { square } from '../../engine/square-topology';
import { firstMoveOf } from '../../engine/variant-game';
import { fitFactory } from '../../variants/hexa-fit/fit-game';
import { linesFactory } from '../../variants/hexa-lines/lines-game';
import { mergeFactory } from '../../variants/hexa-merge/merge-game';
import { sortFactory } from '../../variants/hexa-sort/sort-game';
import { TestingApi } from '../testing-api';

// Starts one game and plays its first valid move, with or without the logging aspect.
async function startAndPlay<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
  TPiece,
>(factory: IVariantFactory<TCell, TCoord, TMove, TState, TPiece>, logger?: RecordingLogger) {
  const { startGame, applyMove } = gameUseCases(factory);
  const start = logger ? new LoggingAspect(startGame, logger, 'StartGame') : startGame;
  const play = logger ? new LoggingAspect(applyMove, logger, 'ApplyMove') : applyMove;
  const started = await start.execute({});
  const move = firstMoveOf(factory);
  const played = await play.execute({ move });
  return { started, played };
}

// The log of one wrapped start and move, and the wrapped and the plain results.
async function loggedRun<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
  TPiece,
>(factory: () => IVariantFactory<TCell, TCoord, TMove, TState, TPiece>) {
  const logger = new RecordingLogger();
  const wrapped = await startAndPlay(factory(), logger);
  const plain = await startAndPlay(factory());
  return { entries: logger.entries, wrapped, plain, started: valueOf(wrapped.started).outcome };
}

// The Testing API of `LoggingAspect` around the real game use cases of the variants
// (issues #101, #342 and #495).
export class LoggedGameTestingApi extends TestingApi<unknown> {
  private readonly log = new RecordingLogger();
  private runs: Awaited<ReturnType<typeof loggedRun>>[] = [];
  private move: (() => Promise<void>) | undefined;

  // A started Merge game with one played move, and `UndoMove` with a logging aspect.
  givenAPlayedMergeGame(): this {
    const factory = mergeFactory();
    const { startGame, applyMove, undoMove } = gameUseCases(factory);
    const undo = new LoggingAspect(undoMove, this.log, 'UndoMove');
    this.move = async () => void (await this.act(() => undo.execute({})));
    return this.arrange(async () => {
      await startGame.execute({});
      await applyMove.execute({ move: firstMoveOf(factory) });
    });
  }

  // A started Fit game whose event publisher fails, and `ApplyMove` with a logging aspect.
  givenAStartedFitGameWhoseEventPublisherFails(): this {
    return this.startedFitGame(new ThrowingPublisher());
  }

  // A Lines game that no one started, and `ApplyMove` with a logging aspect.
  givenALinesGameThatNeverStarted(): this {
    const { applyMove } = gameUseCases(linesFactory());
    const aspect = new LoggingAspect(applyMove, this.log, 'ApplyMove');
    const move = new PlacePiece(TrayPosition.of(0), square(0, 0));
    this.move = async () => void (await this.act(() => aspect.execute({ move })));
    return this;
  }

  // Each of the four variants starts a game and plays its first valid move two times:
  // with the logging aspect and without it.
  async whenEachVariantStartsAndPlays(): Promise<this> {
    await this.arranged();
    this.runs = [
      await loggedRun(linesFactory),
      await loggedRun(fitFactory),
      await loggedRun(sortFactory),
      await loggedRun(mergeFactory),
    ];
    return this;
  }

  // Runs the logged use case of the `given...` method.
  async whenTheLoggedCallRuns(): Promise<this> {
    await this.move!();
    return this;
  }

  thenEachVariantLogsOneSuccessForEachCall(): this {
    for (const run of this.runs) {
      expect(run.entries).toEqual([
        { useCase: 'StartGame', outcome: 'success' },
        { useCase: 'ApplyMove', outcome: 'success' },
      ]);
    }
    expect(this.runs).toHaveLength(4);
    return this;
  }

  thenEachLoggedRunAnswersAsThePlainRun(): this {
    for (const run of this.runs) expect(run.wrapped).toEqual(run.plain);
    return this;
  }

  thenEachStartedGameIsPlaying(): this {
    for (const run of this.runs) expect(run.started).toBe(Outcome.playing);
    return this;
  }

  thenTheFirstUndoLeavesNothingToUndo(): this {
    const first = valueOf(this.results()[0]!) as { canUndo: boolean };
    expect(first.canUndo).toBe(false);
    return this;
  }

  thenTheLoggedCallsAre(...calls: [string, 'success' | 'failure'][]): this {
    expect(this.log.entries.map(({ useCase, outcome }) => [useCase, outcome])).toEqual(calls);
    return this;
  }

  // The answer is a success with the failed deliveries of `codes`, and the one entry of the log
  // is a success that carries a frozen copy of them.
  thenTheOnlyEntryCarriesTheFailedDeliveries(...codes: string[]): this {
    const played = this.value() as { failedDeliveries?: readonly { code: string }[] };
    const failed = played.failedDeliveries ?? [];
    expect(failed.map((error) => error.code)).toEqual(codes);
    expect(this.log.entries).toEqual([
      { useCase: 'ApplyMove', outcome: 'success', failedDeliveries: failed },
    ]);
    expect(this.log.entries[0]!.failedDeliveries?.[0]).toBe(failed[0]);
    expect(Object.isFrozen(this.log.entries[0]!.failedDeliveries)).toBe(true);
    return this;
  }

  // The one entry is the failure of the answer, with the same error object.
  thenTheOnlyEntryHoldsTheErrorOfTheAnswer(): this {
    const error = this.error();
    expect(this.log.entries).toHaveLength(1);
    expect(this.log.entries[0]).toEqual({ useCase: 'ApplyMove', outcome: 'failure', error });
    expect(this.log.entries[0]!.error).toBe(error);
    return this;
  }

  private startedFitGame(events: GameEventPublisher): this {
    const factory = fitFactory();
    const { startGame, applyMove } = gameUseCases(factory, events);
    const aspect: UseCase<Parameters<typeof applyMove.execute>[0], unknown> = new LoggingAspect(
      applyMove,
      this.log,
      'ApplyMove',
    );
    this.move = async () =>
      void (await this.act(() => aspect.execute({ move: firstMoveOf(factory) })));
    return this.arrange(async () => void valueOf(await startGame.execute({})));
  }
}
