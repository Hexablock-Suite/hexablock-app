import type { MatchId } from '../match-id';

// The id of one board: the board of the state of one match (classes.md decision 7).
// The board is a part of the state with its own identity, and this id is that identity.
// The id is local: it has a meaning only inside the game of its match (decision 52).
// `GameFactory` builds it from the `MatchId` of the root, so no generator gives it.
// It is a typed id that never changes. The compiler refuses a `GameStateId` or a `LevelTimerId`
// in its place, as in `createInitialState(matchId, stateId, boardId)`.
// It keeps the `MatchId` of its match,
// and two ids are equal when their matches are equal. No operation gives the match away.
export class BoardId {
  private constructor(private readonly matchId: MatchId) {}

  static of(matchId: MatchId): BoardId {
    return new BoardId(matchId);
  }

  equals(other: BoardId): boolean {
    return this.matchId.equals(other.matchId);
  }
}
