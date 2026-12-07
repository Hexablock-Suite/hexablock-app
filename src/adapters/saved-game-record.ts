import type { ProgressOwner } from '../application/ports/progress-owner';
import type { SavedPlay } from '../application/ports/saved-game';
import {
  PlayedMove,
  PlayedRedo,
  PlayedUndo,
  type PlayedAction,
} from '../domain/engine/turn/played-action';
import { RandomDraw } from '../domain/engine/random/random-draw';
import type { LevelDefinition } from '../domain/progress/level-definition';
import { LevelId } from '../domain/progress/level-id';
import type { ILevelSection } from '../domain/progress/level-section';
import { ElapsedTime } from '../domain/shared/elapsed-time';
import type { GameId } from '../domain/shared/game-id';
import { Moves } from '../domain/shared/moves';
import { Score } from '../domain/shared/score';
import type { TopologyId } from '../domain/shared/topology-id';
import { onlyValue, optionalValueOf, valueOf } from './delivered';
import { levelDefinitionOf } from './level-file-section';
import type { MoveCodec } from './move-codec';
import {
  isObject,
  numberIn,
  optionalNumberIn,
  optionalOf,
  optionalTextIn,
  type JsonObject,
} from './saved-json';

// The record of a saved game (#529 to #531): its key and its text in a `KeyValueStore`.
// The key follows the shape of the key of the progress (classes.md decision 66):
// `saved-game:<figure>:<game id>` for the anonymous owner, and
// `saved-game:<user id>:<figure>:<game id>` for a user. No part of a key of the progress starts
// with `saved-game:`, so no sync and no merge ever reads a saved game (SAV-07).
// The text of a record is
// `{"version":n,"pendingScore":n,"draw":n,"actions":[...],"score":n,"occupiedSpaces":n}`,
// with `"moves":n` for a game that counts its moves. Each action is `"undo"`, `"redo"` or
// `{"move":data}`, with the data of the move codec of the game.
// The record of a game with levels holds no `pendingScore`, because a level has no pending high
// score. It holds `"elapsedMs":n`, the time of play at the write, and for a level
// `"level":{"levelId":s,"order":n,"version":n,"topology":s,"section":any}`, the copy that the
// player played in the shared level format.
// A later version keeps `pendingScore` with this name and this meaning.
// The version `n` is the `version` of the move codec of the game (#705). An old record would replay
// to another board after a change of a rule, of a draw or of the data of a move. So that change
// raises the version of the codec of that variant only. The fixture record of that variant in
// `test/fixtures/saved-games/` fails first, and the records of the other variants stay readable.
// `pendingScore` and `levelNamedIn()` read no codec, so they read a record of any version.

const INVALID = 'The saved game is not valid.';
const OTHER_VERSION = 'The saved game has a version that this app cannot continue.';
const UNDO = 'undo';
const REDO = 'redo';

export function savedGameKey(owner: ProgressOwner, figure: TopologyId, gameId: GameId): string {
  const userId = valueOf<string | undefined>(owner);
  const space = userId === undefined ? 'saved-game' : `saved-game:${userId}`;
  return `${space}:${valueOf(figure)}:${valueOf(gameId)}`;
}

// The text of a record of `play`, with the pending score `pendingScore` of a game with no levels.
// `codec` gives the data of each move.
export function savedGameText<TMove>(
  play: SavedPlay<TMove>,
  codec: MoveCodec<TMove>,
  pendingScore?: Score,
): string {
  const score = optionalValueOf<number>(pendingScore);
  const moves = optionalValueOf<number>(play.moves);
  const elapsedMs = optionalValueOf<number>(play.elapsedTime);
  return JSON.stringify({
    version: codec.version,
    ...(score === undefined ? {} : { pendingScore: score }),
    draw: valueOf(play.draw),
    actions: play.actions.map((action) => actionData(action, codec)),
    score: valueOf(play.score),
    occupiedSpaces: play.occupiedSpaces,
    ...(moves === undefined ? {} : { moves }),
    ...(play.level === undefined ? {} : { level: levelData(play.level) }),
    ...(elapsedMs === undefined ? {} : { elapsedMs }),
  });
}

// The saved play of the text of a record. A text that is not JSON throws a `SyntaxError`.
// A record of another version than `codec.version`, a part of the wrong shape, a value that the domain refuses
// or a move that `codec` does not know throws a `RangeError`. The section reader of the variant
// checks the section of a level copy later, when the game is built.
export function savedPlayIn<TMove>(text: string, codec: MoveCodec<TMove>): SavedPlay<TMove> {
  const data: unknown = JSON.parse(text);
  if (!isObject(data)) throw new RangeError(INVALID);
  if (data.version !== codec.version) throw new RangeError(OTHER_VERSION);
  if (!Array.isArray(data.actions)) throw new RangeError(INVALID);
  const occupiedSpaces = numberIn(data, 'occupiedSpaces', INVALID);
  const moves = optionalOf(optionalNumberIn(data, 'moves', INVALID), (count) => Moves.of(count));
  const elapsedTime = optionalOf(optionalNumberIn(data, 'elapsedMs', INVALID), (ms) =>
    ElapsedTime.ofMs(ms),
  );
  const level = optionalOf(data.level, levelOf);
  return {
    draw: RandomDraw.of(numberIn(data, 'draw', INVALID)),
    actions: data.actions.map((action: unknown) => actionOf(action, codec)),
    score: Score.of(numberIn(data, 'score', INVALID)),
    occupiedSpaces,
    ...(moves === undefined ? {} : { moves }),
    ...(level === undefined ? {} : { level }),
    ...(elapsedTime === undefined ? {} : { elapsedTime }),
  };
}

// The level id that the record `text` names, whatever its version and its other parts. A record
// with no level copy names no level, so it gives `{}`. A text that is not JSON, or a copy with no
// readable level id, gives `undefined`.
export function levelNamedIn(text: string): { readonly levelId?: LevelId } | undefined {
  try {
    const data: unknown = JSON.parse(text);
    if (!isObject(data)) return undefined;
    if (data.level === undefined) return {};
    if (!isObject(data.level) || typeof data.level.levelId !== 'string') return undefined;
    return { levelId: LevelId.of(data.level.levelId) };
  } catch {
    return undefined;
  }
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

// The JSON data of a level copy, in the shared level format with no game id: the key names it.
function levelData(level: LevelDefinition): unknown {
  const [levelId, order, version, topology, section] =
    valueOf<readonly [LevelId, number, number, TopologyId, ILevelSection]>(level);
  return {
    levelId: valueOf(levelId),
    order,
    version,
    topology: valueOf(topology),
    section: valueOf<unknown>(section),
  };
}

// The level copy of the JSON data `data`. `levelDefinitionOf()` checks its values.
function levelOf(data: unknown): LevelDefinition {
  if (!isObject(data)) throw new RangeError(INVALID);
  return levelDefinitionOf({
    levelId: textIn(data, 'levelId'),
    order: numberIn(data, 'order', INVALID),
    version: numberIn(data, 'version', INVALID),
    topology: textIn(data, 'topology'),
    section: data.section,
  });
}

function textIn(data: JsonObject, name: string): string {
  const text = optionalTextIn(data, name, INVALID);
  if (text === undefined) throw new RangeError(INVALID);
  return text;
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
