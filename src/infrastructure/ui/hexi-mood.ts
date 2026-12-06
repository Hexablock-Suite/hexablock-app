import { useEffect, useState } from 'react';

import type { GameViewModel } from '../../adapters/game-presenter';
import type { HexiMood } from './hexi';

// How long Hexi keeps the face of a move before it goes back to its base mood.
const REACTION_MS = 1200;
// The size of a placement that surprises Hexi, in spaces (decision of the team prototype).
const BIG_PLACEMENT = 4;

// The mood of Hexi on the game screen (#679, GameScreen of the prototype). It reads only what the
// view model already gives: the steps of the animation of the last move, which the state mapper of
// the game builds from the events of the turn that `ApplyMove` answers (#189, #293), the message
// of a combo, and the count of free spaces. So the screen compares no boards and names no variant.
// After a move Hexi celebrates a combo, is happy about a clear and is surprised by a big placement,
// for a moment. Then it goes back to its base mood: nervous when the share of free spaces is below
// `nervousBelow`, which the registry entry of the game gives, and happy otherwise. The victory and
// the defeat show on the result sign, where Hexi celebrates or is sad.
export function useHexiMood(
  view: GameViewModel<unknown, unknown, unknown>,
  nervousBelow: number | undefined,
): HexiMood {
  const [reaction, setReaction] = useState<HexiMood | undefined>(undefined);
  const turn = view.animation?.turn;
  const steps = view.animation?.steps;
  const message = view.message;
  useEffect(() => {
    const mood = reactionOf(steps ?? [], message !== undefined);
    setReaction(mood);
    if (mood === undefined) return undefined;
    const timer = setTimeout(() => setReaction(undefined), REACTION_MS);
    return () => clearTimeout(timer);
  }, [turn, steps, message]);
  if (reaction !== undefined) return reaction;
  const total = view.cells.length;
  const free = view.freeSpaces;
  const crowded =
    nervousBelow !== undefined && free !== undefined && total > 0 && free / total < nervousBelow;
  return crowded ? 'nervous' : 'happy';
}

// The face of one move: a combo first, then a clear, then a big placement.
function reactionOf(
  steps: NonNullable<GameViewModel<unknown, unknown, unknown>['animation']>['steps'],
  combo: boolean,
): HexiMood | undefined {
  if (combo) return 'celebrate';
  if (steps.some((step) => step.kind === 'wave')) return 'happy';
  if (steps.some((step) => step.kind === 'snap' && step.spaces.length >= BIG_PLACEMENT)) {
    return 'surprised';
  }
  return undefined;
}
