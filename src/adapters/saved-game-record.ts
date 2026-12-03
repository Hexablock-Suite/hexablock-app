import type { ProgressOwner } from '../application/ports/progress-owner';
import type { GameId } from '../domain/shared/game-id';
import { Score } from '../domain/shared/score';
import type { TopologyId } from '../domain/shared/topology-id';
import { valueOf } from './delivered';
import { isObject } from './saved-json';

// The record of a saved game (#529): its key and its text in a `KeyValueStore`.
// The key follows the shape of the key of the progress (classes.md decision 66):
// `saved-game:<figure>:<game id>` for the anonymous owner, and
// `saved-game:<user id>:<figure>:<game id>` for a user. No part of a key of the progress starts
// with `saved-game:`, so no sync and no merge ever reads a saved game (SAV-07).
// The text is `{"version":1,"pendingScore":n}`. A later version keeps `pendingScore` with this
// name and this meaning.

const VERSION = 1;

export function savedGameKey(owner: ProgressOwner, figure: TopologyId, gameId: GameId): string {
  const userId = valueOf<string | undefined>(owner);
  const space = userId === undefined ? 'saved-game' : `saved-game:${userId}`;
  return `${space}:${valueOf(figure)}:${valueOf(gameId)}`;
}

export function savedGameText(pendingScore: Score): string {
  return JSON.stringify({ version: VERSION, pendingScore: valueOf(pendingScore) });
}

// The pending score of the text of a record, whatever its version and its other parts.
// A text that is not JSON, or that holds no valid score, gives `undefined`.
export function pendingScoreIn(text: string): Score | undefined {
  try {
    const data: unknown = JSON.parse(text);
    if (!isObject(data) || typeof data.pendingScore !== 'number') return undefined;
    return Score.of(data.pendingScore);
  } catch {
    return undefined;
  }
}
