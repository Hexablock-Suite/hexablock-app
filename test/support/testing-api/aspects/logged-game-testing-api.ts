import { LoggingAspect } from '../../../../src/application/aspects/logging-aspect';
import type { GameEventPublisher } from '../../../../src/application/ports/game-event-publisher';
import type { Result } from '../../../../src/application/result';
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

// Prepare one game with or without logging; the caller chooses when to start and play.
function gameJourney<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
  TPiece,
>(factory: IVariantFactory<TCell, TCoord, TMove, TState, TPiece>, logger?: RecordingLogger) {
  const { startGame, applyMove } = gameUseCases(factory);
  const start = logger ? new LoggingAspect(startGame, logger, 'StartGame') : startGame;
  const play = logger ? new LoggingAspect(applyMove, logger, 'ApplyMove') : applyMove;
  return {
    start: () => start.execute({}),
    play: () => play.execute({ move: firstMoveOf(factory) }),
  };
}

// The first two calls of one game.
interface Journey {
  readonly start: () => Promise<Result<unknown>>;
  readonly play: () => Promise<Result<unknown>>;
}

// One game of each variant. With a logger, the aspect wraps both calls.
const JOURNEYS = {
  'hexa-lines': (logger?: RecordingLogger) => gameJourney(linesFactory(), logger),
  'hexa-fit': (logger?: RecordingLogger) => gameJourney(fitFactory(), logger),
  'hexa-sort': (logger?: RecordingLogger) => gameJourney(sortFactory(), logger),
  'hexa-merge': (logger?: RecordingLogger) => gameJourney(mergeFactory(), logger),
};

export type LoggedVariant = keyof typeof JOURNEYS;

// The Testing API of `LoggingAspect` around the real game use cases of the variants
// (issues #101, #342 and #495).
export class LoggedGameTestingApi extends TestingApi<unknown> {
  private readonly log = new RecordingLogger();
  private wrapped: Journey = JOURNEYS['hexa-lines'](this.log);
  private plain: Journey = JOURNEYS['hexa-lines']();
  private plainAnswer: Result<unknown> | undefined;
  private move: (() => Promise<Result<unknown>>) | undefined;

  // Two new games of `variant`: one with the aspect around its use cases, and a plain one.
  givenTwoGamesOf(variant: LoggedVariant): this {
    this.wrapped = JOURNEYS[variant](this.log);
    this.plain = JOURNEYS[variant]();
    return this;
  }

  givenTheWrappedGameHasStarted(): this {
    return this.arrange(async () => void valueOf(await this.wrapped.start()));
  }

  givenThePlainGameHasStarted(): this {
    return this.arrange(() => this.answered(this.plain.start));
  }

  givenThePlainGameHasPlayed(): this {
    return this.arrange(() => this.answered(this.plain.play));
  }

  // A started Merge game with one played move, and `UndoMove` with a logging aspect.
  givenAPlayedMergeGame(): this {
    const factory = mergeFactory();
    const { startGame, applyMove, undoMove } = gameUseCases(factory);
    const undo = new LoggingAspect(undoMove, this.log, 'UndoMove');
    this.move = () => undo.execute({});
    return this.arrange(async () => {
      valueOf(await startGame.execute({}));
      valueOf(await applyMove.execute({ move: firstMoveOf(factory) }));
    });
  }

  // The first logged undo takes the one move back, so the game has nothing more to undo.
  givenTheOnlyMoveIsUndone(): this {
    return this.arrange(async () => {
      expect(valueOf(await this.move!())).toMatchObject({ canUndo: false });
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
    this.move = () => aspect.execute({ move });
    return this;
  }

  whenTheWrappedGameStarts(): Promise<this> {
    return this.act(this.wrapped.start);
  }

  whenTheWrappedGamePlays(): Promise<this> {
    return this.act(this.wrapped.play);
  }

  // Runs the logged use case of the `given...` method.
  whenTheLoggedCallRuns(): Promise<this> {
    return this.act(() => this.move!());
  }

  thenTheLogHoldsOneSuccessForEachCall(): this {
    expect(this.log.entries).toEqual([
      { useCase: 'StartGame', outcome: 'success' },
      { useCase: 'ApplyMove', outcome: 'success' },
    ]);
    return this;
  }

  // The answer equals the answer of the same call of the plain game.
  thenItAnswersAsThePlainGame(): this {
    expect(this.plainAnswer).toBeDefined();
    expect(this.result()).toEqual(this.plainAnswer);
    return this;
  }

  thenTheStartedGameIsPlaying(): this {
    expect((this.value() as { outcome: Outcome }).outcome).toBe(Outcome.playing);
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

  // Keeps the answer of a call of the plain game.
  private async answered(call: () => Promise<Result<unknown>>): Promise<void> {
    this.plainAnswer = await call();
    valueOf(this.plainAnswer);
  }

  private startedFitGame(events: GameEventPublisher): this {
    const factory = fitFactory();
    const { startGame, applyMove } = gameUseCases(factory, events);
    const aspect: UseCase<Parameters<typeof applyMove.execute>[0], unknown> = new LoggingAspect(
      applyMove,
      this.log,
      'ApplyMove',
    );
    this.move = () => aspect.execute({ move: firstMoveOf(factory) });
    return this.arrange(async () => void valueOf(await startGame.execute({})));
  }
}
