import type { Resolution } from '../../../src/domain/engine/turn/resolution';

// The two public operations of a game that show its phase.
export interface PhaseShowingGame<TMove> {
  accepts(move: TMove): boolean;
  tryPlay(move: TMove): Resolution;
}

const REFUSAL = /^The game cannot accept a move in the (.+) phase\.$/;

// The name of the phase that a game shows through its public answers (#789).
// No query of the game gives its phase, so the helper asks two operations with the move `probe`.
// A game that accepts the probe is in the playing phase. `accepts()` changes nothing.
// A phase that refuses every move throws a RangeError that names the phase, before any change.
// A game in the playing phase rejects a probe that its rules reject, and it changes nothing.
// So the helper never changes the game, and a test reads the phase as plain text.
export function phaseShownBy<TMove>(game: PhaseShowingGame<TMove>, probe: NoInfer<TMove>): string {
  if (game.accepts(probe)) return 'playing';
  let turn: Resolution;
  try {
    turn = game.tryPlay(probe);
  } catch (error) {
    const named = error instanceof RangeError ? REFUSAL.exec(error.message) : null;
    if (named === null) throw error;
    return named[1];
  }
  if (turn.wasAccepted()) throw new Error('The game played the probe that accepts() refused.');
  return 'playing';
}
