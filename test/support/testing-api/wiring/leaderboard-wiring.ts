import { SessionAspect } from '../../../../src/application/aspects/session-aspect';
import { GetGlobalLeaderboard } from '../../../../src/application/leaderboard/get-global-leaderboard';
import { GetLevelLeaderboard } from '../../../../src/application/leaderboard/get-level-leaderboard';
import type { LeaderboardGateway } from '../../../../src/application/ports/leaderboard-gateway';
import type { SessionStore } from '../../../../src/application/ports/session-store';

// The one place of test/ where a Testing API gets the leaderboard use cases (issue #495).

export function leaderboardsOver(sessions: SessionStore, gateway: LeaderboardGateway) {
  return {
    global: new GetGlobalLeaderboard(sessions, gateway),
    level: new GetLevelLeaderboard(sessions, gateway),
  };
}

// The two leaderboards with their `SessionAspect`, as the composition root builds them.
export function wrappedLeaderboardsOver(sessions: SessionStore, gateway: LeaderboardGateway) {
  const { global, level } = leaderboardsOver(sessions, gateway);
  return {
    global: new SessionAspect(global, sessions, 'required'),
    level: new SessionAspect(level, sessions, 'required'),
  };
}
