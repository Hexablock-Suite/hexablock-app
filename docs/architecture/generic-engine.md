# The generic engine

This page holds the detail behind the section [Generic Engine](../../README.md#generic-engine) of the README: the parts of the engine, the reason of each bound, the geometry family, and the places where the domain takes a primitive.

## Where the engine lives

| Folder                                                       | What it holds                                                                                   |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| [`src/domain/engine/`](../../src/domain/engine/)             | The board, the geometry, the turn, the history, the piece sources, the events and the factories |
| [`src/domain/shared/`](../../src/domain/shared/)             | The small values that every folder names, such as `GameId`, `Score` and `TopologyId`            |
| [`src/domain/progress/`](../../src/domain/progress/)         | The progress of the player and the level catalog                                                |
| [`src/domain/achievements/`](../../src/domain/achievements/) | The achievements and their counters                                                             |

## The core types

- **[`GameEngine`](../../src/domain/engine/turn/game-engine.ts)** is the one entry of a game. Nine methods change a game: `start()`, `tryPlay()`, `undo()`, `redo()`, `replay()`, `goOnFrom()`, `pause()`, `resume()` and `takeEvents()`. The history and the timer are its parts, and no method returns them. `snapshot()` gives an immutable photo, so no caller changes the state through it.
- **[`IGameRules`](../../src/domain/engine/turn/rules.ts)** declares what a caller needs: `validMoves()`, `playTurn()`, `accepts()` and `spacesClearedBy()`. The last two answer the preview of a dragged piece and play no turn. `BaseGameRules` fixes the order of the turn, and each variant writes the steps `isValid()`, `apply()`, `resolve()` and `evaluate()`.
- **[`Board`](../../src/domain/engine/board/board.ts)** stores the cells and asks its topology for every coordinate question. It refuses a cell outside its shape. A cell never changes in place, so two copies of a board share the cell objects.
- **[`GridTopology`](../../src/domain/engine/geometry/grid-topology.ts)** answers the questions of one grid: the key of a coordinate, its neighbors, its axes, a rotation, a translation, a line, a ring and a region.

`IGameRules` and `BaseGameRules` take only `TMove` and `TState`, because none of their members names a cell or a coordinate.

## The parts that each variant picks

| Variant    | Undo                        | Piece source                         | Progress                                 | Timer        |
| ---------- | --------------------------- | ------------------------------------ | ---------------------------------------- | ------------ |
| Hexa Lines | None                        | `SeededPieceSource`                  | `HighScoreProgress`                      | None         |
| Hexa Fit   | `RedoableHistory`, no limit | `FixedListPieceSource`               | `LevelProgress`, stars by moves and time | `LevelTimer` |
| Hexa Sort  | None                        | Seeded or fixed, as the level says   | `LevelProgress`, stars by moves          | `LevelTimer` |
| Hexa Merge | `MoveHistory`, one move     | `SeededPieceSource`, tiles of 2 or 4 | `HighScoreProgress`                      | None         |

[`GameFactory`](../../src/domain/engine/factory/game-factory.ts) puts the parts of every variant together, so a variant writes no assembly code. The suite [`one-path-for-every-variant.test.ts`](../../test/domain/variants/one-path-for-every-variant.test.ts) plays each variant on the three figures through `IVariantFactory`.

## The geometry family

[`GeometryFactory`](../../src/domain/engine/geometry/geometry-factory.ts) creates the coordinates, the topology and the piece shapes of one figure. [`HexGeometry`](../../src/domain/engine/geometry/hex-geometry.ts), [`SquareGeometry`](../../src/domain/engine/geometry/square-geometry.ts) and [`TriangleGeometry`](../../src/domain/engine/geometry/triangle-geometry.ts) implement it. A variant factory receives one of them, so the figure of a game changes with that one argument. [`BoardBuilder`](../../src/domain/engine/board/board-builder.ts) builds the board from it, with `withRegion()` or `withFigure()`.

`region(size)` gives a different figure on each topology:

| Topology | Region of `size`                                         |
| -------- | -------------------------------------------------------- |
| Hexagon  | The cells at a distance less than `size` from the center |
| Square   | `size` × `size` cells                                    |
| Triangle | `size` × `size` lattice cells of two triangles each      |

## Why each bound exists

The tables [Type parameters](../../README.md#type-parameters) and [Variant bounds](../../README.md#variant-bounds) of the README list every bound. These are the reasons in full.

- **`TState extends BoardState<TCell, TCoord> & Cloneable<TState>` on `GameEngine`.** The engine plays each turn on a clone, so a turn that throws changes nothing. `snapshot()` gives the photo that the scoring reads and the undo keeps, and `restore()` takes it back. `addPoints()` adds the points, so the engine writes no field of the state. `belongsTo()` lets `start()` refuse a state of another match. `BoardState.clone()` promises only a `BoardState`, and `Cloneable<TState>` makes the copy keep the type of the variant, with no cast.
- **`TAxis extends GridAxis` on `GridTopology` and `Board`.** Each topology has its own axis class with a closed set of instances, such as `HexAxis.q` or `SquareAxis.row`. So `line('nort', …)` does not compile, and neither does `line(HexAxis.q, …)` on the square grid. `GridAxis` holds only `equals()`, the one operation that code with no geometry needs. The parameter defaults to its bound, so code that reads no axis leaves it out.
- **`TInner extends IScoringPolicy<TState>` on [`ScoringDecorator`](../../src/domain/engine/turn/scoring-decorator.ts).** The bound makes every wrapped policy a policy of the same state. `ComboMultiplierDecorator` reads no member of the policy that it wraps, so it keeps the default and names only the state.
- **`TCell extends IMergeable<TCell>` on [`MergeRules`](../../src/domain/variants/hexa-merge/merge-rules.ts).** Two equal tiles become one of double value, so the rules ask a cell for `equals()`, `canMergeWith()`, `mergeWith()` and `asAchievementCount()`, and for nothing more. [`MergeTile`](../../src/domain/variants/hexa-merge/merge-tile.ts) is a class that wraps the number, because a primitive number cannot implement an interface.
- **`TAxis extends GridAxis` on the Merge classes.** `MergeRules`, `MergeState` and `MergeScoring` pass `TAxis` to `Board` or `GridTopology`. A type argument must meet the bound of the parameter that it fills, so the bound repeats there. `Slide` also compares two axes with `equals()`.

[`generic-bounds.test.ts`](../../test/docs/generic-bounds.test.ts) reads the code with the TypeScript parser. It fails when the code has a bound with no row, or when a row names a bound that the code lacks.

### Primitive types

The domain takes and gives no `number` and no `string`. A class wraps each one and checks it once, so a score cannot stand in for a move count. A `boolean` is allowed.

A primitive appears in a public signature only where a value enters or leaves the domain:

- A static factory method such as `Score.of()` takes the primitive and checks it. The short builders `hex()`, `square()`, `triangle()` and `createCoord()` count as factories.
- `deliverTo(receiver)` gives the value to a receiver of an adapter and returns nothing. No method returns the primitive.

[`primitive-types.test.ts`](../../test/docs/primitive-types.test.ts) scans every public signature under `src/domain/` and fails on any other primitive. This table explains the places and excuses none. The gate also fails when a row names a place that the code lacks.

| Primitive | Where                                                                                                                                      | Reason                                                                                                       |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `number`  | `Radius.of`, `RegionSize.of`, `Turns.of`, `Seed.of`                                                                                        | `of()` checks the number once, and the rest of the engine takes the class.                                   |
| `number`  | `Score.of`, `Score.deliverTo`                                                                                                              | A score or the points of a turn: a safe integer of 0 or more. The screen and the sync need the number.       |
| `number`  | `Moves.of`, `Moves.deliverTo`                                                                                                              | The move count of one play: a safe integer of 0 or more. The screen and the sync need the number.            |
| `number`  | `ElapsedTime.ofMs`, `ElapsedTime.deliverTo`                                                                                                | The time of play in milliseconds. The screen and the sync need the number.                                   |
| `number`  | `ClockReading.of`, `ClockReading.deliverTo`                                                                                                | One reading of the clock. The domain asks only for the time between two readings.                            |
| `number`  | `Stars.of`, `Stars.deliverTo`                                                                                                              | The stars of a won level: a safe integer of 0 or more.                                                       |
| `number`  | `HexCoord.of`, `hex`, `SquareCoord.of`, `square`, `TriangleCoord.of`, `triangle`, `GeometryFactory.createCoord`, `HexGeometry.createCoord` | The factories of the coordinates. A level file gives the values of a coordinate as a list.                   |
| `number`  | `HexCoord.deliverTo`, `SquareCoord.deliverTo`, `TriangleCoord.deliverTo`                                                                   | The screen layouts need the two values to place each cell.                                                   |
| `number`  | `SquareGeometry.createCoord`, `TriangleGeometry.createCoord`                                                                               | They take the values of a level file as a list, as `HexGeometry.createCoord()` does.                         |
| `string`  | `Outcome.of`, `TopologyId.of`                                                                                                              | They turn the text of a JSON body or a level file into the shared instance, and refuse an unknown text.      |
| `string`  | `Outcome.deliverTo`, `TopologyId.deliverTo`, `SlideSense.deliverTo`, `PieceId.deliverTo`                                                   | A screen or a JSON body needs the text.                                                                      |
| `string`  | `HexAxis.deliverTo`, `SquareAxis.deliverTo`, `TriangleAxis.deliverTo`                                                                      | An adapter needs the name of the axis. The domain compares two axes with `equals()`.                         |
| `string`  | `CoordKey.of`, `CoordKey.deliverTo`                                                                                                        | Each topology owns the format of its keys, such as `1,-2`.                                                   |
| `string`  | `GameId.of`                                                                                                                                | An open id: a new variant brings its own and changes no engine file. It must be a lowercase kebab-case slug. |
| `string`  | `MatchId.of`                                                                                                                               | Layer 4 makes the text of the id. It cannot be blank.                                                        |
| `string`  | `Color.of`                                                                                                                                 | A color is a name that a level writes, such as `red`. It cannot be blank.                                    |
| `string`  | `LevelId.of`, `LevelId.deliverTo`                                                                                                          | A level file gives the id, such as `fit-01`, and the sync needs the text.                                    |
| `number`  | `LevelDefinition.deliverTo`                                                                                                                | The order and the version of a level go with the copy that a saved game keeps.                               |
