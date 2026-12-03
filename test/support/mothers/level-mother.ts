import { LevelId } from '../../../src/domain/progress/level-id';

// The same data with the keys of every object in the reverse order.
function inReverseKeyOrder<T>(data: T): T {
  if (Array.isArray(data)) return data.map(inReverseKeyOrder) as T;
  if (typeof data !== 'object' || data === null) return data;
  const entries = Object.entries(data).reverse();
  return Object.fromEntries(entries.map(([name, value]) => [name, inReverseKeyOrder(value)])) as T;
}

// Level data (issue #495). The level files of the variants are in `test/support/variants/`.
export const LevelMother = {
  inReverseKeyOrder,
  id: (levelId: string): LevelId => LevelId.of(levelId),
  // A copy of the level file `file` with one field of its section set to `value`.
  withSectionField: <TFile extends { section: object }>(
    file: TFile,
    field: string,
    value: unknown,
  ): TFile => ({ ...file, section: { ...file.section, [field]: value } }),
};
