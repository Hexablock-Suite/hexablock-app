import type { ApplyMoveRequest } from '../../../../src/application/game/apply-move';
import type { MoveResult } from '../../../../src/application/game/move-result';
import type { GameEventPublisher } from '../../../../src/application/ports/game-event-publisher';
import type { FailureCode } from '../../../../src/application/result';
import type { UseCase } from '../../../../src/application/use-case';
import type { GameEvent } from '../../../../src/domain/engine/events/game-events';
import { Outcome } from '../../../../src/domain/engine/events/outcome';
import { Score } from '../../../../src/domain/shared/score';
import { errorOf, valueOf } from '../../application/game-use-cases';
import { RecordingPublisher } from '../../application/recording-publisher';
import { dataOf, gameEndedEventsIn } from '../../engine/game-ended';
import { TestingApi } from '../testing-api';

export type Moved<TCell, TCoord> = MoveResult<TCell, TCoord, unknown>;

export type AppliesMoves<TCell, TCoord, TMove> = UseCase<
  ApplyMoveRequest<TMove>,
  Moved<TCell, TCoord>
>;

// A case gives an outcome as its text, such as `'victory'`, and a score as its number (#862).
// The domain object also works, for the cases that still build it.
const outcomeOf = (outcome: Outcome | string): Outcome =>
  typeof outcome === 'string' ? Outcome.of(outcome) : outcome;
const scoreOf = (score: Score | number): Score =>
  typeof score === 'number' ? Score.of(score) : score;

// The base of the Testing APIs that play moves through `ApplyMove` (issue #495).
// A subclass builds the game and gives its `ApplyMove`.
export abstract class MovesTestingApi<TCell, TCoord, TMove> extends TestingApi<
  Moved<TCell, TCoord>
> {
  private readonly publisher = new RecordingPublisher();

  protected abstract applyMove(): AppliesMoves<TCell, TCoord, TMove>;

  // The publisher of the game that a subclass builds.
  protected eventPublisher(): GameEventPublisher {
    return this.publisher;
  }

  // Each event that the game published, in the order of arrival.
  protected events(): readonly GameEvent[] {
    return this.publisher.events;
  }

  // The value of every `when...` call. A failure fails the test.
  protected values(): Moved<TCell, TCoord>[] {
    return this.results().map((result) => valueOf(result));
  }

  // A move of the Given part. A failure fails the test with its error code.
  givenAPlayedMove(move: TMove): this {
    return this.arrange(async () => {
      valueOf(await this.applyMove().execute({ move }));
    });
  }

  whenAMoveIsPlayed(move: TMove): Promise<this> {
    return this.act(() => this.applyMove().execute({ move }));
  }

  thenTheOutcomeIs(outcome: Outcome | string): this {
    expect(this.value().outcome).toBe(outcomeOf(outcome));
    return this;
  }

  thenTheScoreIs(score: Score | number): this {
    expect(this.value().score).toEqual(scoreOf(score));
    return this;
  }

  // The score of the answer of every `when...` call, in call order.
  thenTheScoresAre(...scores: Score[]): this {
    expect(this.values().map((value) => value.score)).toEqual(scores);
    return this;
  }

  // The points of the turn of the answer of every `when...` call, in call order (#294).
  thenThePointsOfTheTurnAre(...points: (Score | number)[]): this {
    expect(this.values().map((value) => value.points)).toEqual(points.map(scoreOf));
    return this;
  }

  // The error code of the answer of every `when...` call, in call order.
  thenTheRefusalCodesAre(codes: FailureCode[]): this {
    expect(this.results().map((result) => errorOf(result).code)).toEqual(codes);
    return this;
  }

  thenNoSpaceIsFree(): this {
    expect(this.value().freeSpaces).toEqual([]);
    return this;
  }

  thenTheFreeSpaceCountIs(count: number): this {
    expect(this.value().freeSpaces).toHaveLength(count);
    return this;
  }

  thenTheCellCountIs(count: number): this {
    expect(this.value().cells).toHaveLength(count);
    return this;
  }

  // The answer of the last `when...` call gives the events of its turn: the same events that
  // the publisher got, in the same order (#189).
  thenTheAnswerGivesThePublishedEvents(count: number): this {
    const events = this.value().events;
    expect(events).toHaveLength(count);
    expect(events).toEqual(this.events().slice(-count));
    events?.forEach((event, index) => expect(event).toBe(this.events().at(index - count)));
    return this;
  }

  // The answer of the last `when...` call is a failure, so it gives no events (#189).
  thenTheAnswerGivesNoEvents(): this {
    const result = this.result();
    expect(result.ok ? result.value.events : undefined).toBeUndefined();
    expect(result).not.toHaveProperty('value');
    return this;
  }

  thenNoEventIsPublished(): this {
    expect(this.events()).toEqual([]);
    return this;
  }

  thenTheEventCountIs(count: number): this {
    expect(this.events()).toHaveLength(count);
    return this;
  }

  // The event at `index` is a `GameEnded` event with `outcome`.
  thenAnEventSaysTheGameEnded(index: number, outcome: Outcome): this {
    expect(dataOf(this.events()[index]).outcome).toBe(outcome);
    return this;
  }

  thenOneGameEndedEventSays(outcome: Outcome | string): this {
    const ended = gameEndedEventsIn(this.events());
    expect(ended).toHaveLength(1);
    expect(dataOf(ended[0]).outcome).toBe(outcomeOf(outcome));
    return this;
  }

  thenNoGameEndedEventIsPublished(): this {
    expect(gameEndedEventsIn(this.events())).toEqual([]);
    return this;
  }
}
