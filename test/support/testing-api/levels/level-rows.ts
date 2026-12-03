import type { LevelSummary } from '../../../../src/application/levels/level-summary';
import { LevelStatus } from '../../../../src/domain/progress/level-status';
import { delivered } from '../../engine/value-receiver';

// One summary as plain data. A status gives its name through `equals()`.
export type Row = { level: string; status: string; stars?: number };

const names: readonly (readonly [LevelStatus, string])[] = [
  [LevelStatus.completed, 'completed'],
  [LevelStatus.open, 'open'],
  [LevelStatus.locked, 'locked'],
];

export function rowOf(summary: LevelSummary): Row {
  const status = names.find(([named]) => named.equals(summary.status))?.[1] ?? 'unknown';
  const row = { level: delivered(summary.levelId), status };
  return summary.stars === undefined ? row : { ...row, stars: delivered(summary.stars) };
}
