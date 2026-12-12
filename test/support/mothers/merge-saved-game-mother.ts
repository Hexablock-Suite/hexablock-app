import { MergeMoveCodec } from '../../../src/adapters/merge-move-codec';

// The saved games of Hexa Merge that stand just before a moment of the rules (#854). Each one is
// the text of a record, as the app keeps it: the draw of the match and its slides. The real app
// plays the slides again when it continues the game, so a test gets the board of a real game with
// no double of a domain class.
//
// A search outside the repository found the data. It played the rules of Hexa Merge on the hexagon
// for round draws, such as 0.01, 0.02 and so on, with short lists of slides.
// Search again when a change of the rules, of the new tiles or of the generator makes
// `ContinueSavedGame` refuse a record: the given step of the test then fails.

type Way = 'east' | 'north-east' | 'north-west' | 'west' | 'south-west' | 'south-east';

// The slides of `round` again and again, up to `count` slides.
function repeated(round: readonly Way[], count: number): Way[] {
  return Array.from({ length: count }, (_, i) => round[i % round.length] as Way);
}

// The record of the draw `draw` after `slides`. `score` and `occupiedSpaces` are the check values
// of the board that the slides give.
function recordOf(
  draw: number,
  slides: readonly Way[],
  score: number,
  occupiedSpaces: number,
): string {
  const { version } = new MergeMoveCodec([]);
  const actions = slides.map((move) => ({ move }));
  return JSON.stringify({ version, pendingScore: score, draw, actions, score, occupiedSpaces });
}

export const MergeSavedGameMother = {
  // On the 19 cells of the registered board, the tiles 2 on (-2, 0), 4 on (1, 0) and 4 on (2, 0).
  // The slide forward on q makes the first tile of 8 of the game.
  oneSlideBeforeATileOf8: (): string => recordOf(0.3, ['east', 'east', 'east'], 8, 3),
  // On the registered board. The slide forward on q makes the first tile of 256 of the game.
  // Search again after a change of the registered board size too.
  oneSlideBeforeATileOf256: (): string =>
    recordOf(0.5042, repeated(['south-east', 'north-east', 'west'], 118), 1488, 9),
  // On a full board of 7 cells. The next two slides go forward on q, each one merges tiles, and the
  // second one ends the game.
  twoSlidesBeforeTheEnd: (): string =>
    recordOf(0.166, repeated(['south-east', 'west', 'north-west', 'north-east'], 8), 20, 7),
};
