import type { ProgressOwner } from '../application/ports/progress-owner';
import type { SavedPlay } from '../application/ports/saved-game';
import {
  PlayedMove,
  PlayedRedo,
  PlayedUndo,
  type PlayedAction,
} from '../domain/engine/turn/played-action';
import { RandomDraw } from '../domain/engine/random/random-draw';
import type { GameId } from '../domain/shared/game-id';
import { Moves } from '../domain/shared/moves';
import { Score } from '../domain/shared/score';
import type { TopologyId } from '../domain/shared/topology-id';
import { onlyValue, optionalValueOf, valueOf } from './delivered';
import type { MoveCodec } from './move-codec';
import { isObject, numberIn, optionalNumberIn, optionalOf } from './saved-json';

// The record of a saved game (#529, #530): its key and its text in a `KeyValueStore`.
// The key follows the shape of the key of the progress (classes.md decision 66):
// `saved-game:<figure>:<game id>` for the anonymous owner, and
// `saved-game:<user id>:<figure>:<game id>` for a user. No part of a key of the progress starts
// with `saved-game:`, so no sync and no merge ever reads a saved game (SAV-07).
// The text of version 2 is
// `{"version":2,"pendingScore":n,"draw":n,"actions":[...],"score":n,"occupiedSpaces":n}`,
// with `"moves":n` for a game that counts its moves. Each action is `"undo"`, `"redo"` or
// `{"move":data}`, with the data of the move codec of the game. A later version keeps
// `pendingScore` with this name and this meaning.
// An old record would replay to another board after a change of a rule, of a draw or of the data
// of a move. So that change raises `VERSION`. The fixture record of each variant in
// `test/fixtures/saved-games/` fails first.

const VERSION = 2;
const INVALID = 'The saved game is not valid.';
const OTHER_VERSION = 'The saved game has a version that this app cannot continue.';
const UNDO = 'undo';
const REDO = 'redo';

export function savedGameKey(owner: ProgressOwner, figure: TopologyId, gameId: GameId): string {
  const userId = valueOf<string | undefined>(owner);
  const space = userId === undefined ? 'saved-game' : `saved-game:${userId}`;
  return `${space}:${valueOf(figure)}:${valueOf(gameId)}`;
}

// The text of a record of `play` with the pending score `pendingScore`. `codec` gives the data
// of each move.
export function savedGameText<TMove>(
  pendingScore: Score,
  play: SavedPlay<TMove>,
  codec: MoveCodec<TMove>,
): string {
  const moves = optionalValueOf<number>(play.moves);
  return JSON.stringify({
    version: VERSION,
    pendingScore: valueOf(pendingScore),
    draw: valueOf(play.draw),
    actions: play.actions.map((action) => actionData(action, codec)),
    score: valueOf(play.score),
    occupiedSpaces: play.occupiedSpaces,
    ...(moves === undefined ? {} : { moves }),
  });
}

// The saved play of the text of a record. A text that is not JSON throws a `SyntaxError`.
// A record of another version, a part of the wrong shape, a value that the domain refuses
// or a move that `codec` does not know throws a `RangeError`.
export function savedPlayIn<TMove>(text: string, codec: MoveCodec<TMove>): SavedPlay<TMove> {
  const data: unknown = JSON.parse(text);
  if (!isObject(data)) throw new RangeError(INVALID);
  if (data.version !== VERSION) throw new RangeError(OTHER_VERSION);
  if (!Array.isArray(data.actions)) throw new RangeError(INVALID);
  const occupiedSpaces = numberIn(data, 'occupiedSpaces', INVALID);
  const moves = optionalOf(optionalNumberIn(data, 'moves', INVALID), (count) => Moves.of(count));
  return {
    draw: RandomDraw.of(numberIn(data, 'draw', INVALID)),
    actions: data.actions.map((action: unknown) => actionOf(action, codec)),
    score: Score.of(numberIn(data, 'score', INVALID)),
    occupiedSpaces,
    ...(moves === undefined ? {} : { moves }),
  };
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

// The JSON data of one action.
function actionData<TMove>(action: PlayedAction<TMove>, codec: MoveCodec<TMove>): unknown {
  return onlyValue<unknown>((keep) =>
    action.deliverTo({
      receiveMove: (move) => keep({ move: codec.toData(move) }),
      receiveUndo: () => keep(UNDO),
      receiveRedo: () => keep(REDO),
    }),
  );
}

// The action of the JSON data of one action.
function actionOf<TMove>(data: unknown, codec: MoveCodec<TMove>): PlayedAction<TMove> {
  if (data === UNDO) return new PlayedUndo<TMove>();
  if (data === REDO) return new PlayedRedo<TMove>();
  if (!isObject(data) || data.move === undefined) throw new RangeError(INVALID);
  return new PlayedMove(codec.toMove(data.move));
}
