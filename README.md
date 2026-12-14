<!-- The banner comes from brand/tools/profile-assets/gen.py --repo hexablock-app in Hexablock-Suite/.github. Regenerate it there; do not edit the SVG files by hand. -->
<img src="docs/assets/banner-light.svg" alt="HexaBlock App. Mobile client: the four games on one generic engine." width="100%">

# HexaBlock Suite — Mobile App

Four hexagon puzzle games for the phone, built on one generic engine.

[Download the APK (v1.0.0)](https://github.com/Hexablock-Suite/hexablock-app/releases/tag/v1.0.0) · [API docs in Swagger](https://hexablock-api-qb26.onrender.com/docs) · [Documentation site](https://hexablock-suite.github.io/.github/docs/) · [Class diagram explorer](https://hexablock-suite.github.io/.github/diagram/) · [hexablock-api](https://github.com/Hexablock-Suite/hexablock-api)

## Project Title & Badges

[![hexablock-app CI](https://github.com/Hexablock-Suite/hexablock-app/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Hexablock-Suite/hexablock-app/actions/workflows/ci.yml)
[![tests: unit, integration, contract](https://img.shields.io/badge/tests-unit%20%7C%20integration%20%7C%20contract-blue?style=flat-square&labelColor=262830)](#running-tests)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square&labelColor=262830)](LICENSE)

## Description

HexaBlock Suite is a mobile app with four puzzle games: Hexa Lines, Hexa Fit, Hexa Sort and Hexa Merge. One generic engine runs the four games. Each game is a variant that gives the engine its cell, its move, its state, its rules and its scoring. The engine never names a game.

The player chooses a board of hexagons, squares or triangles, and the app speaks Spanish and English. The games run and save on the phone with no account and no network. With an account, the app syncs the progress and shows the leaderboards of [hexablock-api](https://github.com/Hexablock-Suite/hexablock-api).

The app uses Expo SDK 58, React Native, Expo Router and TypeScript.

### Find your way

| Question                                     | Answer                                                                    |
| -------------------------------------------- | ------------------------------------------------------------------------- |
| How does one engine run four games?          | [Generic Engine](#generic-engine)                                         |
| Why does each generic bound exist?           | [Type parameters](#type-parameters) and [Variant bounds](#variant-bounds) |
| How does a fifth game enter?                 | [EXTENSIBILITY.md](docs/EXTENSIBILITY.md)                                 |
| How does a move cross the layers?            | [One move through the layers](#one-move-through-the-layers)               |
| Which patterns does the code use, and where? | [Design Patterns](#design-patterns)                                       |
| How do the aspects work?                     | [AOP](#aop)                                                               |
| How do I run the app?                        | [Getting Started](#getting-started)                                       |
| How did the team use AI?                     | [AI_USAGE.md](AI_USAGE.md)                                                |

## Demo / Screenshots

<table>
  <tr>
    <td align="center" valign="top" width="25%"><img src="docs/web/screenshots/play-hexa-lines.png" width="180" alt="Hexa Lines in the middle of a game"><br><b>Hexa Lines</b><br>Place a piece, and a full line clears.</td>
    <td align="center" valign="top" width="25%"><img src="docs/web/screenshots/play-hexa-fit.png" width="180" alt="Hexa Fit in the middle of a level"><br><b>Hexa Fit</b><br>Place, rotate and remove pieces until they cover the figure.</td>
    <td align="center" valign="top" width="25%"><img src="docs/web/screenshots/play-hexa-sort.png" width="180" alt="Hexa Sort in the middle of a level"><br><b>Hexa Sort</b><br>Place a stack, and tiles of one color gather in one stack.</td>
    <td align="center" valign="top" width="25%"><img src="docs/web/screenshots/play-hexa-merge.png" width="180" alt="Hexa Merge in the middle of a game"><br><b>Hexa Merge</b><br>Slide the tiles, and two equal tiles become one.</td>
  </tr>
</table>

| Variant    | Move                                 | Resolution                                                         | Progress                        | Undo                 |
| ---------- | ------------------------------------ | ------------------------------------------------------------------ | ------------------------------- | -------------------- |
| Hexa Lines | Place one of 3 pieces                | Full lines clear, with a combo bonus                               | High score                      | None                 |
| Hexa Fit   | Place, remove or rotate a piece      | None: the level ends when the figure is covered                    | Levels, stars by moves and time | Unlimited, with redo |
| Hexa Sort  | Place one of 3 stacks                | Tiles of one color gather in cascade; a run of 10 clears its stack | Levels, stars by moves          | None                 |
| Hexa Merge | Slide all the tiles in one direction | Two equal tiles that collide merge                                 | High score                      | One move             |

### Features

Every game plays on three boards. This is Hexa Merge on each one:

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/web/screenshots/board-hexagons.png" width="260" alt="Hexa Merge on a board of hexagons"><br><b>Hexagons</b></td>
    <td align="center" width="33%"><img src="docs/web/screenshots/board-squares.png" width="260" alt="Hexa Merge on a board of squares"><br><b>Squares</b></td>
    <td align="center" width="33%"><img src="docs/web/screenshots/board-triangles.png" width="260" alt="Hexa Merge on a board of triangles"><br><b>Triangles</b></td>
  </tr>
</table>

| Feature          | What the player gets                                                    | Code                                                                                     |
| ---------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Three boards     | Every game on hexagons, squares or triangles                            | [`geometry/`](src/domain/engine/geometry/)                                               |
| Levels           | 21 levels of Hexa Fit and 16 of Hexa Sort, with stars and locked levels | [`levels/`](src/adapters/levels/), [`ListLevels`](src/application/levels/list-levels.ts) |
| Saved games      | A game in progress that goes on after the app closes                    | [`ContinueSavedGame`](src/application/game/continue-saved-game.ts)                       |
| Achievements     | Seven goals over the four games                                         | [`registeredAchievements`](src/infrastructure/registered-achievements.ts)                |
| Account and sync | The same progress on every device, and play with no account             | [`SyncProgress`](src/application/progress/sync-progress.ts)                              |
| Leaderboards     | One per game, and one per level of Fit and Sort                         | [`leaderboard/`](src/application/leaderboard/)                                           |
| Sound            | Effects and background music, with a mute option                        | [`AudioManager`](src/infrastructure/sound/audio-manager.ts)                              |
| Languages        | Spanish and English, with a switch in the settings                      | [`texts/`](src/adapters/texts/)                                                          |

The other screens are in [docs/web/README.md](docs/web/README.md#the-screenshots).

## Architecture

The app follows Clean Architecture with four layers. Every dependency points inward, toward the domain.

<img src="docs/architecture/layers/views/layers-2-rings.png" width="830" alt="The four layers as concentric rings, with the ports on the edge of layer 2, the adapters that implement them, and the logos of Expo, React Native, OpenAPI and Android outside">

| Layer                     | Folder                                                       | What lives there                                                                                   | May import                     |
| ------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- | ------------------------------ |
| 1. Entities               | [`src/domain/`](src/domain/)                                 | The generic engine, the four variants, the progress and the achievements                           | Layer 1, and no package        |
| 2. Use cases              | [`src/application/`](src/application/)                       | The use cases, such as `StartGame` and `ApplyMove`, their ports and the aspects                    | Layers 1 and 2, and no variant |
| 3. Interface adapters     | [`src/adapters/`](src/adapters/)                             | The presenters, the view models, the mappers, the repositories and the event bus                   | Layers 1 to 3, and no package  |
| 4. Frameworks and drivers | [`src/infrastructure/`](src/infrastructure/), [`app/`](app/) | The composition root, the React components, the HTTP client, the storage, the sound and the routes | Every layer and any package    |

**Dependency rule.** No layer imports a layer outside it, and `pnpm arch` fails on an import that breaks this rule ([rules](.dependency-cruiser.cjs)).

The place of each class is in [layers.md](docs/architecture/layers.md), with the [detailed layer diagram](docs/architecture/layers/views/layers-1-clean.png).

### One move through the layers

<img src="docs/architecture/overview/move.png" width="830" alt="A move goes from GameScreen to GamePresenter, ApplyMove and GameEngine, and the result goes back to the screen">

<details>
<summary>The seven steps, with their code</summary>

1. [`GameScreen`](app/game/[gameId].tsx) shows the board. A touch becomes a plain intent, and [`GameStage`](src/infrastructure/ui/game-stage.tsx) gives it to the presenter.
2. [`GamePresenter`](src/adapters/game-presenter.ts) turns the intent into the move of the variant and calls `ApplyMove` through the `UseCase` port.
3. [`ApplyMove`](src/application/game/apply-move.ts) takes the running game from the `GameRepository` port and plays the move on it.
4. [`GameEngine`](src/domain/engine/turn/game-engine.ts) lets the rules play the turn on a copy of the state. It then scores the turn, keeps the new state and records the events.
5. `ApplyMove` delivers the events through the [`GameEventPublisher`](src/application/ports/game-event-publisher.ts) port and returns a `MoveResult`.
6. `GamePresenter` maps the result to a view model.
7. `GameScreen` draws the view model.

</details>

[flows.md](docs/architecture/flows.md) draws five flows, each with a class view and a sequence diagram.

### Class diagram

This view shows one turn: `GameEngine`, its type parameters and the interfaces that it depends on.

<img src="docs/architecture/classes/views/engine-1-turn.png" width="830" alt="Class view of one turn: GameEngine with its type parameters, its rules, its scoring, its phase, its history and its events">

<details>
<summary>The four variants: how each one binds the generic types</summary>

<img src="docs/architecture/classes/views/variant-1-lines.png" width="830" alt="Class view of Hexa Lines with the type arguments of each engine interface">

<img src="docs/architecture/classes/views/variant-2-fit.png" width="830" alt="Class view of Hexa Fit with the type arguments of each engine interface">

<img src="docs/architecture/classes/views/variant-3-sort.png" width="830" alt="Class view of Hexa Sort with the type arguments of each engine interface">

<img src="docs/architecture/classes/views/variant-4-merge.png" width="830" alt="Class view of Hexa Merge with its bounded cell type">

</details>

<details>
<summary>The whole class model in one image</summary>

[<img src="docs/architecture/classes/all-classes.png" width="830" alt="The whole class model, with one color band for each layer">](docs/architecture/classes/all-classes.png)

</details>

- [Class diagram explorer](https://hexablock-suite.github.io/.github/diagram/): search a class and follow its relations.
- [classes.md](docs/architecture/classes.md): every view, with the use cases, the adapters and the wiring.
- [classes.drawio](docs/architecture/classes.drawio): the editable source of the whole model.

## Generic Engine

[`GameEngine`](src/domain/engine/turn/game-engine.ts) runs a game of any variant. It receives a move, lets the rules play the turn, adds the points, changes the phase and records the events. It imports no variant and no UI framework.

<img src="docs/architecture/overview/engine.png" width="830" alt="GameEngine with its four type parameters, the types that each game gives to them, and the three boards">

```ts
export class GameEngine<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
> {
```

`TCell` is the content of a cell, `TCoord` the coordinate of the board, `TMove` the move of the player and `TState` the state of the game. Only `TState` has a bound, because the engine calls no method of the other three.

| Engine type                                                       | Role                                                           |
| ----------------------------------------------------------------- | -------------------------------------------------------------- |
| [`Board`](src/domain/engine/board/board.ts)                       | Stores the cells and walks them by line, ring and neighborhood |
| [`IGameRules`](src/domain/engine/turn/rules.ts)                   | Gives the valid moves and plays a turn                         |
| [`IScoringPolicy`](src/domain/engine/turn/scoring-policy.ts)      | Gives the points of a turn                                     |
| [`IPieceSource`](src/domain/engine/random/piece-source.ts)        | Gives the next piece, from a seed or from a fixed list         |
| [`IProgressModel`](src/domain/progress/progress-model.ts)         | Records a result as a high score or as stars of a level        |
| [`IVariantFactory`](src/domain/engine/factory/variant-factory.ts) | Creates all the parts of one variant                           |

### How each variant binds the engine

Each variant fixes three parameters, and its factory creates its parts. Every variant stays generic over `TCoord`. The figure that the player chooses binds it to `HexCoord`, `SquareCoord` or `TriangleCoord`.

<details>
<summary>The classes of each variant, with their code</summary>

| Variant    | `TCell`                                                      | `TMove`                                                       | `TState`                                                      | Factory                                                           |
| ---------- | ------------------------------------------------------------ | ------------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------- |
| Hexa Lines | [`Color`](src/domain/engine/color.ts)                        | [`PlacePiece`](src/domain/variants/hexa-lines/place-piece.ts) | [`LinesState`](src/domain/variants/hexa-lines/lines-state.ts) | [`LinesFactory`](src/domain/variants/hexa-lines/lines-factory.ts) |
| Hexa Fit   | [`PieceId`](src/domain/variants/hexa-fit/piece-id.ts)        | [`FitMove`](src/domain/variants/hexa-fit/fit-move.ts)         | [`FitState`](src/domain/variants/hexa-fit/fit-state.ts)       | [`FitFactory`](src/domain/variants/hexa-fit/fit-factory.ts)       |
| Hexa Sort  | [`ColorStack`](src/domain/variants/hexa-sort/color-stack.ts) | [`PlaceStack`](src/domain/variants/hexa-sort/place-stack.ts)  | [`SortState`](src/domain/variants/hexa-sort/sort-state.ts)    | [`SortFactory`](src/domain/variants/hexa-sort/sort-factory.ts)    |
| Hexa Merge | [`MergeTile`](src/domain/variants/hexa-merge/merge-tile.ts)  | [`Slide`](src/domain/variants/hexa-merge/slide.ts)            | [`MergeState`](src/domain/variants/hexa-merge/merge-state.ts) | [`MergeFactory`](src/domain/variants/hexa-merge/merge-factory.ts) |

</details>

### Type parameters

A bound says what the engine needs from a type. The gate [`generic-bounds.test.ts`](test/docs/generic-bounds.test.ts) compares this table with the code.

| Parameter | What it is                 | Bound                                                     | Where                                                          | Status | Reason                                                                                |
| --------- | -------------------------- | --------------------------------------------------------- | -------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------- |
| `TState`  | The state of a game        | `BoardState<TCell, TCoord> & Cloneable<TState>`           | `GameEngine`, `IVariantFactory`, `LevelVariant`                | code   | The engine plays each turn on a clone, adds its points and takes photos for the undo. |
| `TState`  | The state to copy          | `Cloneable<TState>`                                       | `copy()`, private                                              | code   | `clone()` returns the variant state itself, with no cast.                             |
| `TState`  | The state to photograph    | `BoardState<TCell, TCoord>`                               | `photoOf()`, private                                           | code   | The helper only calls `snapshot()`.                                                   |
| `TInner`  | The wrapped scoring policy | `IScoringPolicy<TState>`                                  | `ScoringDecorator`                                             | code   | A bonus wraps only a policy of the same state.                                        |
| `TAxis`   | The axis of a grid         | [`GridAxis`](src/domain/engine/geometry/grid-topology.ts) | `GridTopology`, `Board`, `ReadonlyBoard`, `checkOwnSnapshot()` | code   | The compiler rejects a text and an axis of another grid.                              |

### Variant bounds

Only Hexa Merge bounds its own types, all in `src/domain/variants/hexa-merge/`.

| Parameter | What it is            | Bound                                                              | Where                                                                                                          | Status | Reason                                                                           |
| --------- | --------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------- |
| `TCell`   | The content of a cell | [`IMergeable<TCell>`](src/domain/variants/hexa-merge/mergeable.ts) | `MergeRules`, `MergeState`, `MergeSnapshot`, `NewTile`, `NewTile.of()`, `TileMerged`, `isSameCell()`, `pack()` | code   | A slide asks two cells whether they can merge, and merges them.                  |
| `TAxis`   | The axis of the grid  | [`GridAxis`](src/domain/engine/geometry/grid-topology.ts)          | `MergeRules`, `linesOf()`, `MergeState`, `MergeSnapshot`, `MergeScoring`                                       | code   | Each one passes its axis to `Board` or `GridTopology`, which ask for this bound. |
| `TAxis`   | The axis of a slide   | [`GridAxis`](src/domain/engine/geometry/grid-topology.ts)          | `Slide`, `Slide.of()`                                                                                          | code   | A slide compares its axis with `equals()`.                                       |

[generic-engine.md](docs/architecture/generic-engine.md) explains each bound, the geometry family and the few places where the domain takes a primitive.

### Adding a fifth variant

A new variant adds classes and one entry in the game list. No engine file, use case, presenter or other variant changes.

1. Write the cell, the move and the state in a new folder of [`src/domain/variants/`](src/domain/variants/).
2. Write the rules over [`BaseGameRules`](src/domain/engine/turn/rules.ts) and the scoring over `IScoringPolicy`.
3. Write the factory, which implements `IVariantFactory`.
4. Write its mappers in `src/adapters/`, and its cell renderer and controls in `src/infrastructure/`.
5. Register the game in [`registered-games.ts`](src/infrastructure/registered-games.ts) and add its texts in both languages.

<img src="docs/architecture/extensibility/views/ext-1-extension-points.png" width="830" alt="GameEngine in the center, the interfaces that a fifth variant implements around it, and the variants that extend it">

[EXTENSIBILITY.md](docs/EXTENSIBILITY.md) lists each file to create and each file that stays the same. It also covers a new board size, a new scoring policy and a new piece shape.

## Design Patterns

Strategy and Abstract Factory let one engine run four games. Each row links the main class, and [Code fragments](#code-fragments) shows each pattern in the code.

<img src="docs/architecture/overview/patterns.png" width="830" alt="The fifteen patterns in three moments of a game: before the game, one turn in nine steps, and after the turn">

| Pattern          | Kind       | Problem that it solves here                                                                           | Main class                                                               |
| ---------------- | ---------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Abstract Factory | Creational | The rules, scoring, pieces and board of one game must fit together                                    | [`IVariantFactory`](src/domain/engine/factory/variant-factory.ts)        |
| Builder          | Creational | A level has many parts, and a half-built level must never reach a game                                | [`ILevelBuilder`](src/domain/progress/level-builder.ts)                  |
| Prototype        | Creational | A turn that fails must leave the game as it was, so it runs on a copy                                 | [`Board`](src/domain/engine/board/board.ts)                              |
| Singleton        | Creational | The app needs one session and one audio manager, with no global access                                | [`SessionManager`](src/adapters/session-manager.ts)                      |
| Adapter          | Structural | The use cases must not know the backend or the storage                                                | [`ApiProgressGateway`](src/adapters/api/api-progress-gateway.ts)         |
| Composite        | Structural | A piece of one cell and a piece of many must answer the same calls                                    | [`ShapeGroup`](src/domain/engine/geometry/shape-node.ts)                 |
| Decorator        | Structural | The level timer, the combo bonus and the aspects add behavior without a change to the class they wrap | [`TimedRulesDecorator`](src/domain/engine/turn/timed-rules-decorator.ts) |
| Facade           | Structural | One object hides the rules, the phase, the timer and the history of a game                            | [`GameEngine`](src/domain/engine/turn/game-engine.ts)                    |
| Command          | Behavioral | Fit and Merge must take a move back, and Fit must play it again                                       | [`MoveCommand`](src/domain/engine/turn/move-command.ts)                  |
| Iterator         | Behavioral | The rules walk lines and neighbors without knowing how the board stores its cells                     | [`Board`](src/domain/engine/board/board.ts)                              |
| Memento          | Behavioral | A merge loses data, so undo needs the whole state before the move                                     | [`BoardSnapshot`](src/domain/engine/board/board-state.ts)                |
| Observer         | Behavioral | The sound and the achievements react to a game that does not know them                                | [`GameEventBus`](src/adapters/game-event-bus.ts)                         |
| State            | Behavioral | A paused or ended game must refuse a move, with no flags in the engine                                | [`GamePhase`](src/domain/engine/turn/game-phase.ts)                      |
| Strategy         | Behavioral | Each game has its own rules, scoring and pieces over one engine                                       | [`IGameRules`](src/domain/engine/turn/rules.ts)                          |
| Template Method  | Behavioral | Every variant must validate, apply, resolve and evaluate in the same order                            | [`BaseGameRules`](src/domain/engine/turn/rules.ts)                       |

[patterns.md](docs/architecture/patterns.md) lists every class of each pattern and its view in the class diagram.

### Scoring

Each variant gives the engine one `IScoringPolicy`.

| Variant    | Points of a turn                            | Stars             | Class                                                                                                                                                         |
| ---------- | ------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hexa Lines | `cells + 10 × lines × (lines + streak - 1)` | None              | [`LinesScoring`](src/domain/variants/hexa-lines/lines-scoring.ts), [`ComboMultiplierDecorator`](src/domain/variants/hexa-lines/combo-multiplier-decorator.ts) |
| Hexa Fit   | 0                                           | By moves and time | [`FitScoring`](src/domain/variants/hexa-fit/fit-scoring.ts)                                                                                                   |
| Hexa Sort  | 10 for each cleared tile                    | By moves          | [`SortScoring`](src/domain/variants/hexa-sort/sort-scoring.ts)                                                                                                |
| Hexa Merge | The sum of the tiles that the merges make   | None              | [`MergeScoring`](src/domain/variants/hexa-merge/merge-scoring.ts)                                                                                             |

[scoring.md](docs/architecture/scoring.md) has the formulas with examples.

### Code fragments

Each fragment is copied from its file, and [`pattern-fragments.test.ts`](test/docs/pattern-fragments.test.ts) fails when the two differ.

<details>
<summary>Abstract Factory: one factory for each game</summary>

#### Abstract Factory

`LinesFactory`, `FitFactory`, `SortFactory` and `MergeFactory` implement this interface. From [`variant-factory.ts`](src/domain/engine/factory/variant-factory.ts):

```ts
  createRules(): IGameRules<TMove, TState>;
  createTimer(matchId: MatchId): LevelTimer | undefined;
  createScoring(): IScoringPolicy<TState>;
  createPieceSource(draw: RandomDraw): IPieceSource<TPiece> | undefined;
  createBoard(boardId: BoardId): Board<TCell, TCoord>;
```

</details>

<details>
<summary>Builder: a level built step by step</summary>

#### Builder

Each step returns the builder, and only `build()` gives the level. `FitLevelBuilder` and `SortLevelBuilder` implement it. From [`level-builder.ts`](src/domain/progress/level-builder.ts):

```ts
export interface ILevelBuilder<TLevel> {
  withTopology(topology: TopologyId): ILevelBuilder<TLevel>;
  build(): TLevel;
}
```

</details>

<details>
<summary>Prototype: a copy of the board</summary>

#### Prototype

The copy has its own spaces, so a change to it leaves the original as it was. From [`board.ts`](src/domain/engine/board/board.ts):

```ts
  clone(): Board<TCell, TCoord, TAxis> {
    const copy = new Board<TCell, TCoord, TAxis>(this.identity, this.shape, this.topology);
    for (const [key, space] of this.content.entries()) copy.content.set(key, space.clone());
    return copy;
  }
```

</details>

<details>
<summary>Singleton: one session for the whole app</summary>

#### Singleton

The composition root creates one `SessionManager` and injects it. No class has a static `instance()`. From [`composition-root.ts`](src/infrastructure/composition-root.ts):

<!-- prettier-ignore -->
```ts
    const sessions =
      drivers.secrets === undefined ? undefined : new SessionManager(drivers.secrets);
    const local =
      drivers.store === undefined
        ? undefined
        : new LocalProgressRepository(drivers.store, sessions, drivers.logger);
```

</details>

<details>
<summary>Adapter: the backend behind a port</summary>

#### Adapter

The use cases know only the `ProgressGateway` port. From [`api-progress-gateway.ts`](src/adapters/api/api-progress-gateway.ts):

```ts
export class ApiProgressGateway implements ProgressGateway {
  constructor(
    private readonly api: ProgressApi,
    private readonly mapper: ApiDtoMapper,
  ) {}

  async sync(session: Session, progress: GameProgress): Promise<GameProgress> {
    const body = this.mapper.toSyncProgressDto(progress);
    const answer = await answerOf(() => this.api.syncProgress(tokenOf(session), body));
    return this.mapper.toGameProgress(answer);
  }
}
```

</details>

<details>
<summary>Composite: a shape made of shapes</summary>

#### Composite

A group answers `cells()` through its children, as one cell does. From [`shape-node.ts`](src/domain/engine/geometry/shape-node.ts):

```ts
export class ShapeGroup<TCoord> implements ShapeNode<TCoord> {
  private readonly children: readonly ShapeNode<TCoord>[];

  constructor(children: readonly ShapeNode<TCoord>[]) {
    if (children.length === 0) throw new RangeError('A shape group holds at least one child.');
    this.children = Object.freeze([...children]);
  }

  cells(): TCoord[] {
    return this.children.flatMap((child) => child.cells());
  }
```

</details>

<details>
<summary>Decorator: a timer around the rules</summary>

#### Decorator

`TimedRulesDecorator` wraps any `IGameRules` and times its turns. From [`timed-rules-decorator.ts`](src/domain/engine/turn/timed-rules-decorator.ts):

```ts
  playTurn(state: TState, move: TMove): Resolution {
    const resolution = this.inner.playTurn(state, move);
    if (!resolution.wasAccepted()) return resolution;
    this.timer.start();
    if (resolution.endsTheGame()) this.timer.stop();
    return resolution;
  }
```

</details>

<details>
<summary>Facade: one call for the phase and the timer</summary>

#### Facade

The caller sees neither part. From [`game-engine.ts`](src/domain/engine/turn/game-engine.ts):

```ts
  pause(): void {
    this.started();
    this.current = this.current.pause();
    this.timer?.pause();
  }
```

</details>

<details>
<summary>Command: a move that can go back</summary>

#### Command

The command keeps the photos of the state before and after its move. From [`move-command.ts`](src/domain/engine/turn/move-command.ts):

```ts
  execute(): Resolution {
    return this.game.playTurn(this.move, (before, after) => {
      this.photos = { before, after };
    });
  }

  undo(): void {
    this.game.restore(this.keptPhotos().before);
  }

  redo(): void {
    this.game.restore(this.keptPhotos().after);
  }
```

</details>

<details>
<summary>Iterator: a walk along a line</summary>

#### Iterator

The caller gets coordinates inside the board and sees no storage. From [`board.ts`](src/domain/engine/board/board.ts):

```ts
  *line(axis: TAxis, through: TCoord): Iterable<TCoord> {
    if (!this.contains(through)) return;
    yield* this.topology.line(axis, through, (c) => this.contains(c));
  }
```

</details>

<details>
<summary>Memento: the photo of a state</summary>

#### Memento

Every field of the photo is private. From [`board-state.ts`](src/domain/engine/board/board-state.ts):

```ts
export abstract class BoardSnapshot<TCell, TCoord, TAxis extends GridAxis = GridAxis> {
  protected constructor(
    private readonly stateId: GameStateId,
    private readonly matchId: MatchId,
    private readonly board: ReadonlyBoard<TCell, TCoord, TAxis>,
    private readonly score: Score,
  ) {}
```

</details>

<details>
<summary>Observer: the event bus</summary>

#### Observer

A listener that throws does not stop the others. From [`game-event-bus.ts`](src/adapters/game-event-bus.ts):

<!-- prettier-ignore -->
```ts
    for (const listener of listeners) {
      try {
        listener.onEvent(event);
      } catch (failure) {
        failures.push(failure);
      }
    }
```

</details>

<details>
<summary>State: a paused game</summary>

#### State

The paused phase inherits the refusal of every move and undo, and `resume()` leads back to play. From [`game-phase.ts`](src/domain/engine/turn/game-phase.ts):

```ts
export class PausedPhase extends RefusingPhase {
  static readonly instance = new PausedPhase();
  private constructor() {
    super('paused');
  }
  after(): GamePhase {
    return this;
  }
  pause(): GamePhase {
    return this;
  }
  resume(): GamePhase {
    return PlayingPhase.instance;
  }
}
```

</details>

<details>
<summary>Strategy: the engine asks its rules and its scoring</summary>

#### Strategy

`rules` is an `IGameRules` and `scoring` an `IScoringPolicy`. The engine knows no concrete class. From [`game-engine.ts`](src/domain/engine/turn/game-engine.ts):

<!-- prettier-ignore -->
```ts
    const next = copy(state);
    const resolution = this.rules.playTurn(next, move);
    if (!resolution.wasAccepted()) return undefined;
    const before = photoOf(state);
    const points = this.scoring.score(before, photoOf(next));
```

</details>

<details>
<summary>Template Method: the order of a turn</summary>

#### Template Method

Each variant writes the four steps, and this method fixes their order. From [`rules.ts`](src/domain/engine/turn/rules.ts):

```ts
  playTurn(state: TState, move: TMove): Resolution {
    if (!this.isValid(state, move)) return Resolution.rejected();
    const next = this.apply(state, move);
    const resolution = this.resolve(next);
    // A move that `resolve()` rejects ends no game, so `evaluate()` does not run.
    if (!resolution.wasAccepted()) return resolution;
    return resolution.evaluated(this.evaluate(next));
  }
```

</details>

### Considered and not used

- **Visitor.** A visitor over the variants would need a change in every visitor for each new variant.
- **Mediator.** `GameEventBus` only sends events to its listeners. It coordinates no classes, so it is an Observer.
- **Entity Component System.** It serves games with many objects that need speed. A board here has a few dozen cells.
- **boardgame.io.** It brings its own server and state. The domain of this app imports no package.

## SOLID Principles

Each principle has one example from the code.

- **Single responsibility.** `LoggingAspect` only writes the log of a use case, so `ApplyMove` and `StartGame` hold no line of logging ([logging-aspect.ts](src/application/aspects/logging-aspect.ts)).
- **Open/closed.** `ComboMultiplierDecorator` adds the combo bonus around `LinesScoring` and changes neither that class nor the engine ([combo-multiplier-decorator.ts](src/domain/variants/hexa-lines/combo-multiplier-decorator.ts)).
- **Liskov substitution.** `LinesRules`, `FitRules`, `SortRules` and `MergeRules` take the same place in the engine, which never asks which game it runs ([game-engine.ts](src/domain/engine/turn/game-engine.ts)). The gate [engine-game-id-gate.test.ts](test/gates/engine-game-id-gate.test.ts) fails on a branch over the game id.
- **Interface segregation.** `IUndoable` and `IRedoable` are two interfaces, so Hexa Merge undoes and never declares a redo. Hexa Lines has neither ([undo-capabilities.ts](src/domain/engine/history/undo-capabilities.ts)).
- **Dependency inversion.** `ApplyMove` depends on ports and interfaces of its own layer, and the composition root injects the classes that implement them ([apply-move.ts](src/application/game/apply-move.ts)).

<details>
<summary>The code of each principle</summary>

Single responsibility, the whole job of the logging aspect:

<!-- prettier-ignore -->
```ts
    const result = await super.around(request);
    try {
      const elapsedMs = started === undefined ? undefined : this.clock?.now().elapsedSince(started);
      this.logger.log(logEntryOf(this.name, result, elapsedMs));
    } catch {
      // The use case already ran. A failed log entry does not rewrite its result.
    }
    return result;
```

Open/closed, the bonus over the score of the wrapped policy:

<!-- prettier-ignore -->
```ts
    const score = super.score(before, after);
    const lines = after.lastCombo();
    if (lines.isNone()) return score;
    return score.add(lines.comboBonus(after.currentStreak().comboFactor(lines)));
```

Liskov substitution, the fields of the engine that take any variant:

```ts
    private readonly rules: IGameRules<TMove, TState>,
    private readonly scoring: IScoringPolicy<TState>,
```

Interface segregation, the redo apart from the undo:

```ts
export interface IRedoable {
  canRedo(): boolean;
  redo(): void;
}
```

Dependency inversion, the constructor of `ApplyMove`:

```ts
  constructor(
    private readonly games: GameRepository<TCell, TCoord, TMove, TState>,
    private readonly events: GameEventPublisher,
    private readonly offer: ContinueOffer<SnapshotOf<TState>> = NEVER_DUE,
    private readonly savedGame?: SavedGameKeeper,
  ) {}
```

</details>

## AOP

The aspects are decorators over the generic `UseCase` port, with no AOP library. An aspect implements the same port as the use case that it wraps, so one class covers the four variants and the use case holds no line of it.

<img src="docs/architecture/overview/aspects.png" width="830" alt="LoggingAspect wraps SessionAspect, which wraps GetGlobalLeaderboard. A call with no session stops at SessionAspect, and the log keeps both calls">

| Aspect                                                        | Concern                                                                                   | Applies to                                                                    |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [`UseCaseAspect`](src/application/aspects/use-case-aspect.ts) | Exceptions: it turns each one into a failed `Result`, so none reaches the screen          | The base of the other two                                                     |
| [`LoggingAspect`](src/application/aspects/logging-aspect.ts)  | Logging: the name, the outcome and the duration of each call                              | Every use case                                                                |
| [`SessionAspect`](src/application/aspects/session-aspect.ts)  | Security: it rejects a call with no session and clears a session that the backend refuses | `GetGlobalLeaderboard` and `GetLevelLeaderboard`; optional for `SyncProgress` |

The [composition root](src/infrastructure/composition-root.ts) builds the chain in one place. The log goes outside, so it also records the calls that `SessionAspect` rejects.

<!-- prettier-ignore -->
```ts
    return wrapInAspects(useCase, [
      (inner) => new LoggingAspect(inner, this.logger, name, this.clock),
      ...aspects,
    ]);
```

## Getting Started

You need Node 26.13.1, pnpm 11 and a phone with Expo Go.

```bash
git clone https://github.com/Hexablock-Suite/hexablock-app.git
cd hexablock-app
npm install -g pnpm@11
pnpm install
pnpm start            # scan the QR code with Expo Go
```

`pnpm android` opens the app on an Android emulator, and `pnpm web` opens it in the browser. To sign in from a phone, start the app with the address of the published API:

```bash
EXPO_PUBLIC_API_URL=https://hexablock-api-qb26.onrender.com pnpm start
```

To install the app on Android with no tools, download the APK from the [release v1.0.0](https://github.com/Hexablock-Suite/hexablock-app/releases/tag/v1.0.0). Its page has the install steps.

[DEVELOPMENT.md](docs/DEVELOPMENT.md) covers the build variable, the API types, the level files, the web build and the release.

## Running Tests

```bash
pnpm test             # every test
pnpm test:behavior    # only the rules, the use cases and the adapters
pnpm verify           # lint, format, types, tests, layer rules and diagrams, as in CI
```

| Kind        | Folder                                                                             | What it checks                                                        |
| ----------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Unit        | [`test/domain/`](test/domain/)                                                     | The engine and the rules of each variant                              |
| Use case    | [`test/application/`](test/application/)                                           | Each rule of the app through its use case, with doubles for the ports |
| Integration | [`test/infrastructure/`](test/infrastructure/), [`test/adapters/`](test/adapters/) | The composition root with the real adapters                           |
| Contract    | [`test/contract/`](test/contract/)                                                 | The HTTP client against the Pact contract that hexablock-api verifies |
| Gates       | [`test/gates/`](test/gates/), [`test/docs/`](test/docs/)                           | The rules of the code and of these documents                          |

[TESTING.md](docs/TESTING.md) explains the test doubles, the naming rule and the contract checks.

## AI Usage Documentation

The team worked with Claude Code, OpenCode and Pi, under the rules of [AGENTS.md](AGENTS.md). [AI_USAGE.md](AI_USAGE.md) gives the role of each tool and one entry per significant use: the prompt, the lessons, where the output was wrong and what the team changed. [docs/ai-usage-log.md](docs/ai-usage-log.md) has one row per task.

## Contributing

- **Commits** follow [Conventional Commits](https://www.conventionalcommits.org/) in English. A git hook and CI check each message.
- **Branches** start from `main`. A pull request to `main` uses the template, names its issue and needs the CI checks `verify` and `contract`.
- **Before a pull request,** run `pnpm verify`.
- **Rules** of the repository are in [AGENTS.md](AGENTS.md), and the requirements in [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md).

## License

MIT. See [LICENSE](LICENSE).
