// The data of one level in the shared level format: the common part and the section of the game.
// The level doubles of `test/support/adapters/levels-api-double.ts` and the level files of the tests
// use it. Since #581 no adapter runs a contract suite of the `LevelRepository` port: the tests of
// `ListLevels` and `StartGame` check the adapters through the port.
export interface LevelData {
  readonly gameId: string;
  readonly levelId: string;
  readonly order: number;
  readonly version: number;
  readonly topology: string;
  readonly section: unknown;
}
