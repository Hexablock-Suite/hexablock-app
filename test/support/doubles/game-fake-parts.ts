import { MoveHistory } from '../../../src/domain/engine/history/move-history';
import type { IRedoable } from '../../../src/domain/engine/history/undo-capabilities';
import type { MatchIdGenerator } from '../../../src/domain/engine/factory/match-id-generator';
import type { Resolution } from '../../../src/domain/engine/turn/resolution';
import { FakeRules, type FakeMove, type FakeSnapshot, type FakeState } from '../engine/fake-game';
import { MATCH_ID } from '../engine/match-id';

// Rules that throw in `resolve()`, before the engine saves the turn.
export class ResolveThrowingRules extends FakeRules {
  override resolve(_state: FakeState): Resolution {
    throw new Error('The rules broke.');
  }
}

// A history that can redo, as the factory of a redo variant gives it.
export class RedoingHistory extends MoveHistory<FakeMove, FakeSnapshot> implements IRedoable {
  override redoable(): IRedoable {
    return this;
  }

  canRedo(): boolean {
    return true;
  }

  redo(): void {
    return;
  }
}

// A generator that gives the one fixed `MATCH_ID`.
export const fixedMatchIds: MatchIdGenerator = { next: () => MATCH_ID };

// A generator that throws in place of an id.
export const failingMatchIds: MatchIdGenerator = {
  next: () => {
    throw new Error('The generator has no id.');
  },
};
