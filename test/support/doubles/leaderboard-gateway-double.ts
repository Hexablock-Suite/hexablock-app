import type { Leaderboard } from '../../../src/application/ports/leaderboard';
import type { LeaderboardGateway } from '../../../src/application/ports/leaderboard-gateway';
import type { Session } from '../../../src/application/ports/session';
import type { LevelId } from '../../../src/domain/progress/level-id';
import type { GameId } from '../../../src/domain/shared/game-id';
import { tokenOf } from '../application/session-parts';
import { delivered } from '../engine/value-receiver';
import { LeaderboardMother } from '../mothers/leaderboard-mother';

// A double of the `LeaderboardGateway` port (issue #495). It records each call and gives the boards
// of `LeaderboardMother`. After `failWith()`, it rejects.
export class LeaderboardGatewayDouble implements LeaderboardGateway {
  private readonly asked: string[] = [];
  private failure: { thrown: unknown } | undefined;

  failWith(thrown: unknown): void {
    this.failure = { thrown };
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

  private answer(call: string, board: Leaderboard): Promise<Leaderboard> {
    this.asked.push(call);
    return this.failure === undefined
      ? Promise.resolve(board)
      : Promise.reject(this.failure.thrown);
  }
}
