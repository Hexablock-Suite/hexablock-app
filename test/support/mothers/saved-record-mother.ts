// The record of a saved game as plain data, so a test can alter one part of it.
export interface RecordData {
  version: number;
  // Only the record of a game with no levels has a pending score.
  pendingScore?: number;
  draw: number;
  actions: unknown[];
  score: number;
  occupiedSpaces: number;
  moves?: number;
  // Only the record of a level has its copy and its time.
  level?: { levelId: string; order: number; version: number; topology: string; section: unknown };
  elapsedMs?: number;
}

// A change of a saved record: it gives the text that the store then keeps.
export type RecordChange = (record: RecordData) => string;

const altered =
  (change: (record: RecordData) => Partial<RecordData>): RecordChange =>
  (record) =>
    JSON.stringify({ ...record, ...change(record) });

const withBrokenLevelCopy = altered(({ level }) => ({ level: { ...level!, section: {} } }));

// Changes that leave a saved record that the app cannot continue (SAV-11).
export const SavedRecordMother = {
  // Each change of the record of a Merge game, and whether the record still holds its pending score.
  brokenMergeGames: (): (readonly [string, RecordChange, boolean])[] => [
    ['a text that is not JSON', () => 'not json', false],
    ['an older version', altered((r) => ({ version: r.version - 1 })), true],
    ['an unknown version', altered((r) => ({ version: r.version + 1 })), true],
    [
      'a move that names no way',
      altered((r) => ({ actions: [...r.actions, { move: 'up' }] })),
      true,
    ],
    ['a refused action', altered((r) => ({ actions: [...r.actions, 'undo', 'undo'] })), true],
    ['another score', altered((r) => ({ score: r.score + 1 })), true],
    ['another count of spaces', altered((r) => ({ occupiedSpaces: r.occupiedSpaces + 1 })), true],
    ['a count of moves of a game with none', altered(() => ({ moves: 1 })), true],
  ],
  // Each change of the record of a level.
  brokenLevels: (): (readonly [string, RecordChange])[] => [
    ['a copy that the builder refuses', withBrokenLevelCopy],
    ['no time', altered(() => ({ elapsedMs: undefined }))],
    ['a negative time', altered(() => ({ elapsedMs: -1 }))],
    [
      'a copy with a part of the wrong type',
      altered(({ level }) => ({ level: { ...level!, order: 'first' as never } })),
    ],
  ],
  withAnUnknownVersion: altered(() => ({ version: 99 })),
  withBrokenLevelCopy,
};
