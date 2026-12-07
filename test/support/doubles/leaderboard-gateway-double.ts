import type { Leaderboard } from '../../../src/application/ports/leaderboard';
import type { LeaderboardGateway } from '../../../src/application/ports/leaderboard-gateway';
import type { Session } from '../../../src/application/ports/session';
import type { LevelId } from '../../../src/domain/progress/level-id';
import type { GameId } from '../../../src/domain/shared/game-id';
import { tokenOf } from '../application/session-parts';
import { delivered } from '../engine/value-receiver';
import { LeaderboardMother } from '../mothers/leaderboard-mother';

// A double of the `LeaderboardGateway` port (issue #495). It records each call and gives the boards
// of `LeaderboardMother`. After `failWith()`, it rejects. After `meanwhile()`, it waits for an
// action before it answers, as a slow request does.
export class LeaderboardGatewayDouble implements LeaderboardGateway {
  private readonly asked: string[] = [];
  private failure: { thrown: unknown } | undefined;
  private slowAction: (() => Promise<void>) | undefined;

  failWith(thrown: unknown): void {
    this.failure = { thrown };
  }

  // Runs `action` after each call arrives and before the double answers.
  meanwhile(action: () => Promise<void>): void {
    this.slowAction = action;
  }

  globalBoard(session: Session, gameId: GameId): Promise<Leaderboard> {
    return this.answer(
      `global ${tokenOf(session)} ${delivered(gameId)}`,
      LeaderboardMother.highScores(),
    );
  }

  levelBoard(session: Session, gameId: GameId, levelId: LevelId): Promise<Leaderboard> {
    const call = `level ${tokenOf(session)} ${delivered(gameId)} ${delivered(levelId)}`;
    return this.answer(call, LeaderboardMother.level());
  }

  calls(): readonly string[] {
    return this.asked;
  }

  private async answer(call: string, board: Leaderboard): Promise<Leaderboard> {
    this.asked.push(call);
    await this.slowAction?.();
    if (this.failure !== undefined) throw this.failure.thrown;
    return board;
  }
}
