import { LevelId } from '../../../src/domain/progress/level-id';

// Level data (issue #495). The level files of the variants are in `test/support/variants/`.
export const LevelMother = {
  id: (levelId: string): LevelId => LevelId.of(levelId),
  // A copy of the level file `file` with one field of its section set to `value`.
  withSectionField: <TFile extends { section: object }>(
    file: TFile,
    field: string,
    value: unknown,
  ): TFile => ({ ...file, section: { ...file.section, [field]: value } }),
};
