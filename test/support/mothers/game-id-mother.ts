import { GameId } from '../../../src/domain/shared/game-id';

// The ids of the four games (issue #495).
const LINES = GameId.of('hexa-lines');
const FIT = GameId.of('hexa-fit');
const SORT = GameId.of('hexa-sort');
const MERGE = GameId.of('hexa-merge');

export const GameIdMother = {
  lines: (): GameId => LINES,
  fit: (): GameId => FIT,
  sort: (): GameId => SORT,
  merge: (): GameId => MERGE,
};
