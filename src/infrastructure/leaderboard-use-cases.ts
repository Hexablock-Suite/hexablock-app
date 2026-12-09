import { ApiLeaderboardGateway } from '../adapters/api/api-leaderboard-gateway';
import { type LeaderboardBoards } from '../adapters/leaderboard-presenter';
import { GetGlobalLeaderboard } from '../application/leaderboard/get-global-leaderboard';
import { GetLevelLeaderboard } from '../application/leaderboard/get-level-leaderboard';
import type { SessionStore } from '../application/ports/session-store';
import { sessionAspect, type Decorate } from './decorate';

// `GetGlobalLeaderboard` and `GetLevelLeaderboard` over one gateway and the one session store
// `session` of the root, each through `decorate` (#47). Each board has its own input port, as
// hexablock-api#218 decided. Each one has a `SessionAspect` that requires the session (#481).
export function buildLeaderboardUseCases(
  gateway: ApiLeaderboardGateway,
  session: SessionStore,
  decorate: Decorate,
): LeaderboardBoards {
  return {
    global: decorate(new GetGlobalLeaderboard(session, gateway), 'GetGlobalLeaderboard', [
      sessionAspect(session, 'required'),
    ]),
    level: decorate(new GetLevelLeaderboard(session, gateway), 'GetLevelLeaderboard', [
      sessionAspect(session, 'required'),
    ]),
  };
}
