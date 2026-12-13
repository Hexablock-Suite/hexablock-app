<!-- The banner comes from brand/tools/profile-assets/gen.py --repo hexablock-app in Hexablock-Suite/.github. Regenerate it there; do not edit the SVG files by hand. -->
<img src="docs/assets/banner-light.svg" alt="HexaBlock App. Mobile client: the four games on one generic engine." width="100%">

The [docs of the suite](https://hexablock-suite.github.io/.github/docs/), the [docs of this repository](https://hexablock-suite.github.io/.github/docs/hexablock-app/) and the [class diagram explorer](https://hexablock-suite.github.io/.github/diagram/) are on the [HexaBlock Suite site](https://hexablock-suite.github.io/.github/).

# HexaBlock Suite — Mobile App

## Project Title & Badges

[![hexablock-app CI](https://img.shields.io/github/actions/workflow/status/Hexablock-Suite/hexablock-app/ci.yml?branch=main&style=flat-square&label=CI&logo=githubactions&logoColor=white&labelColor=262830)](https://github.com/Hexablock-Suite/hexablock-app/actions/workflows/ci.yml)
[![tests: unit, integration, contract](https://img.shields.io/badge/tests-unit%20%7C%20integration%20%7C%20contract-blue?style=flat-square&labelColor=262830)](#running-tests)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square&labelColor=262830)](LICENSE)

Mobile client: the four games on one generic engine.

## Description

HexaBlock Suite is one mobile app with four puzzle games on hexagonal boards: Hexa Lines, Hexa Fit, Hexa Sort and Hexa Merge. The four games run on one generic engine. Each game is a variant that gives the engine its cell type, its move, its state, its rules and its scoring policy. The engine never knows which game it runs. The app is built with Expo SDK 58, Expo Router and TypeScript, and it talks to the [hexablock-api](https://github.com/Hexablock-Suite/hexablock-api) backend for accounts, progress sync, leaderboards and levels.

| Variant    | Move                                                          | Resolution                                       | Progress                           | Undo                 |
| ---------- | ------------------------------------------------------------- | ------------------------------------------------ | ---------------------------------- | -------------------- |
| Hexa Lines | Place a piece from a tray of 3                                | Clear full lines on the 3 axes; combos           | High score                         | No                   |
| Hexa Fit   | Place, remove or rotate a piece                               | None; check that the figure is covered           | Levels with stars (moves and time) | Unlimited, with redo |
| Hexa Sort  | Choose a stack of the tray of 3 and place it on an empty cell | Same-color tiles move between stacks, in cascade | Levels with stars (moves)          | No                   |
| Hexa Merge | Slide all tiles in one of 6 directions                        | Two equal tiles that collide merge               | High score                         | One move             |

The full product table and every requirement are in [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md). The sprint plan is in [docs/ROADMAP.md](docs/ROADMAP.md). The engine and the four variants exist in `src/domain/`, and the use cases exist in `src/application/` ([its README](src/application/README.md) names them). The composition root in `src/infrastructure/composition-root.ts` wires them with the first adapters, `InMemoryGameRepository`, `GameEventBus` and `ConsoleLogger`, and the first drivers, `SystemClock`, `SeededRandomSource` and `SequentialMatchIds`. Its game registry maps each game to its variant factory and to the screen parts of the game: a state mapper, a cell renderer, the move controls and the layout of its figure. `DeviceKeyValueStore` in `src/infrastructure/` keeps text values on the device over AsyncStorage, for the local repositories such as `LocalProgressRepository` (#164). `BoardView` in `src/infrastructure/board/` draws every space of a board on any figure, with the screen layout of that figure from `src/adapters/board/`. `app/` holds the root layout, which only calls the root, the home screen and the game selector map, which `HomePresenter` presents (#169), and the game screen, which `GamePresenter` presents (#170). The game screen starts a game and shows every space of its board, the score and the outcome. `GamePresenter` calls `StartGame`, `ApplyMove`, `UndoMove` and `RedoMove` through `UseCase` (#178). The achievements screen, `app/achievements.tsx`, shows each achievement of #188 as in progress or completed: `ListAchievements` reads them from the saved progress, and `AchievementsPresenter` presents them. A button on the home screen opens it. The level selector, `app/levels/[gameId].tsx`, shows the levels of Fit and Sort on the chosen figure as completed, open or locked: `ListLevels` reads them, and `LevelSelectorPresenter` presents them (#173). The map opens it for Fit and Sort, and a press on a level that is not locked starts that level. Since #174 to #177 each variant has its own state mapper, cell renderer and move controls, and the registry has no default parts. The sections below describe the design that the code follows.

## Demo / Screenshots

The pictures come from the web build (`pnpm web:build`, [#287](https://github.com/Hexablock-Suite/hexablock-app/issues/287)), which lets the team open every screen in a browser. Each screen was captured at a phone viewport of 430 × 932 and at a desktop viewport of 1280 × 800; these are web captures, not phone screenshots. The web build is a tool for the team and not a deliverable. A person later reported partial checks on an Android phone with the `v0.4.0` APK ([#555](https://github.com/Hexablock-Suite/hexablock-app/issues/555)); they do not establish complete validation. [docs/web/prototype-differences.md](docs/web/prototype-differences.md) compares the screens with the team prototype. [How the screenshots were taken](docs/web/README.md#the-screenshots).

**Game selector map**

![Game selector map on a phone viewport of 430 by 932: the world of each game on the hexagon figure](docs/web/screenshots/map-phone.png)

![Game selector map on a desktop viewport of 1280 by 800](docs/web/screenshots/map-desktop.png)

**Home**

![Home screen on a phone viewport of 430 by 932: the four games, the figure selector and the achievements button](docs/web/screenshots/home-phone.png)

![Home screen on a desktop viewport of 1280 by 800](docs/web/screenshots/home-desktop.png)

**Achievements**

![Achievements screen on a phone viewport of 430 by 932: each achievement as in progress or completed](docs/web/screenshots/achievements-phone.png)

![Achievements screen on a desktop viewport of 1280 by 800](docs/web/screenshots/achievements-desktop.png)

**Account**

![Account screen on a phone viewport of 430 by 932: the title «Cuenta» and the notice that the web build has no accounts](docs/web/screenshots/account-phone.png)

![Account screen on a desktop viewport of 1280 by 800](docs/web/screenshots/account-desktop.png)

**Leaderboard**

![Global leaderboard screen of Hexa Lines on a phone viewport of 430 by 932: the title «Clasificación global» and the notice that the web build has no accounts](docs/web/screenshots/leaderboard-phone.png)

![Global leaderboard screen of Hexa Lines on a desktop viewport of 1280 by 800](docs/web/screenshots/leaderboard-desktop.png)

The web build has no account ([#466](https://github.com/Hexablock-Suite/hexablock-app/issues/466)), so these two screens show only a notice on the web ([what does not work yet](docs/web/README.md#what-does-not-work-yet)). On a phone, the account screen signs the player up and in, and the leaderboard screen shows the board.

**Hexa Lines**

![Hexa Lines game screen on a phone viewport of 430 by 932: the hexagonal board and the score](docs/web/screenshots/game-hexa-lines-phone.png)

![Hexa Lines game screen on a desktop viewport of 1280 by 800](docs/web/screenshots/game-hexa-lines-desktop.png)

**Hexa Fit**

![Hexa Fit game screen on a phone viewport of 430 by 932: the figure of the level, the two pieces to fit, the time and the move count](docs/web/screenshots/game-hexa-fit-phone.png)

![Hexa Fit game screen on a desktop viewport of 1280 by 800](docs/web/screenshots/game-hexa-fit-desktop.png)

**Hexa Sort**

![Hexa Sort game screen on a phone viewport of 430 by 932: the board, the tray of three stacks and the goals](docs/web/screenshots/game-hexa-sort-phone.png)

![Hexa Sort game screen on a desktop viewport of 1280 by 800](docs/web/screenshots/game-hexa-sort-desktop.png)

**Hexa Merge**

![Hexa Merge game screen on a phone viewport of 430 by 932: the board of tiles, the score and the undo icon](docs/web/screenshots/game-hexa-merge-phone.png)

![Hexa Merge game screen on a desktop viewport of 1280 by 800](docs/web/screenshots/game-hexa-merge-desktop.png)

## Architecture

The client follows Clean Architecture with four layers (statement §3.4). Every dependency points inward, toward layer 1.

| Layer                     | Folder                                                                                                                           | What lives there                                                                                                                                             | May depend on                                                                                                                                                                                    |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Entities               | `src/domain/engine/`, `src/domain/shared/`, `src/domain/progress/`, `src/domain/achievements/`, `src/domain/variants/<variant>/` | The generic engine, its shared leaves, the progress and levels, the achievements and the four variants: board, rules, pieces, scoring, the variant factories | Only `src/domain/`. The engine never imports a variant, and a variant never imports another variant. The shared leaves, the progress and the achievements form no cycle (rule R-domain-folders). |
| 2. Use cases              | `src/application/`                                                                                                               | The generic use cases, their ports, the request and response models, `Result` and the aspect decorators                                                      | Only `src/domain/` and `src/application/`                                                                                                                                                        |
| 3. Interface adapters     | `src/adapters/`                                                                                                                  | MVP presenters and view models, state mappers, `GameEventBus`, the local repositories, `InMemoryGameRepository`                                              | Layers 1 and 2 and its own folder                                                                                                                                                                |
| 4. Frameworks and drivers | `src/infrastructure/`, `app/`                                                                                                    | The composition root, its registry, the HTTP client and repositories, storage, session, audio (#50), drivers; `app/` routes                                  | Every inner layer and any package                                                                                                                                                                |

![Clean layer diagram: four concentric rings, layer 4 outside and layer 1 in the center; the input port UseCase and the output ports GameRepository, GameFactories, LevelRepository, GameEventPublisher, ProgressRepository, AchievementCounterRepository, SessionStore, AccountGateway, ProgressGateway, LeaderboardGateway and Logger sit on the edge of layer 2, with PlayedCopies, SavedGame, ContinuableSavedGame, PendingScores, ContinueOffer, SettingsStore and SoundSwitch; the aspects use Logger, and the use cases use the other output ports; LocalGameRepository and LocalPendingScores keep the saved games through KeyValueStore, and ApiLevelRepository implements LevelRepository; the presenters of layer 3 call UseCase, LocalAchievementCounterRepository implements AchievementCounterRepository, AchievementCounterListener implements GameEventListener and calls UseCase, and CountMoveEvent uses AchievementCounterRepository (#557), the adapters of layer 3 implement the output ports, the drivers of layer 4 implement the interfaces of the inner layers, the use cases use the engine, and every arrow points inward](docs/architecture/layers/views/layers-1-clean.png)

**Layer diagram.** The image draws the four layers as concentric rings, as statement §4.2 asks: layer 4 outside and layer 1 in the center. The ports sit on the edge of layer 2. The presenters of layer 3 call the input port `UseCase`, and the adapters of layer 3 implement the output ports. A few parts of layer 4 implement a port too, and [the rule of layers 3 and 4](docs/architecture/layers.md#the-rule-of-layers-3-and-4) names them. The drivers of layer 4 implement the interfaces of the inner layers. Every arrow points inward or stays inside one layer. [docs/architecture/layers.md](docs/architecture/layers.md) explains the diagram and says where each piece lives, and its editable source is [`docs/architecture/layers/views/layers-1-clean.html`](docs/architecture/layers/views/layers-1-clean.html).

**Class diagram.** The image of the whole class model and the class views are in [Class diagram](#class-diagram).

**The gate.** `pnpm arch` runs [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) over `src/` and `app/` with the rules in `.dependency-cruiser.cjs`, and CI runs it inside `pnpm verify`. The rules are `domain-imports-only-domain`, `domain-no-framework`, `engine-no-variants`, `variants-isolated`, `application-imports-only-domain`, `application-no-variants`, `adapters-imports-only-inner-layers`, `app-no-application`, `only-provider-imports-root` and `no-orphans`. Since #514 `pnpm arch` also runs one rule per row of the folder READMEs: `engine-row-<subfolder>` for the eight rows of [src/domain/engine/](src/domain/engine/README.md) and `application-row-<folder>` for the ten rows of [src/application/](src/application/README.md), the root rows `engine-row-root` and `application-row-root` included, so each folder imports only what its row names. Rule `no-orphans` fails on a module of `src/` or `app/` that no route of `app/` reaches, so a module that only a test imports fails the gate (#433). Layer 4 keeps two import rules only: no route of `app/` imports a use case of layer 2, so it goes through a presenter hook (#327), and only the provider of the composition root imports the root, so a hook or a route sees the closed interface `ScreenServices` (#411). Otherwise the role of a class decides its layer ([the rule of layers 3 and 4](docs/architecture/layers.md#the-rule-of-layers-3-and-4)). A lint rule keeps `Math.random`, `Date.now` and `new Date()` out of the domain and the application layers, so time and randomness come by injection (rule R-domain-determinism).

**Presentation.** The screens follow Model-View-Presenter. The view is a route in layer 4, for example `GameScreen` with `BoardView`. The presenter (`GamePresenter`) and the view model (`GameViewModel`) live in layer 3. The presenter calls a use case through `UseCase` and maps the plain response to the view model. `GamePresenter` exists (#170): it calls `StartGame`, `ApplyMove`, `UndoMove` and `RedoMove` (#178), turns each space and the payload of the response into the view model with the `StateMapper` of the game, and names no variant. `HomePresenter` exists: it gives the view models of the home screen and of the game selector map, and it reads the game ids of the registry, so a fifth variant appears on the map with no change of the presenter. Since #519 it calls `LoadProgress` when the map opens and shows the high score of each game. `AchievementsPresenter` exists (#188): it calls `ListAchievements` and gives the view model of the achievements screen. `LevelSelectorPresenter` exists (#173): it calls `ListLevels` and gives the view model of the level selector. A screen shows each text through a key of the typed text catalog in `src/adapters/texts/`, which holds one Spanish and one English entry for each key (APP-FR-11). `pnpm typecheck` fails on a key that one language lacks, and `test/gates/jsx-text-gate.test.ts` fails on a literal text in the JSX of `app/` and `src/infrastructure/`, between two tags or in a text prop such as `label` (rule R-text-catalog, #320). The player chooses the language on the home screen: `HomePresenter` calls `UpdateSettings`, and the composition root gives the texts of that language to each presenter that it creates (#163).

**Use case flows.** [docs/architecture/flows.md](docs/architecture/flows.md) follows five use cases through the four layers, each with a class view and a sequence diagram: `ApplyMove` stays inside the app, `SaveProgress` saves a result on the device (its diagrams also draw the path to `hexablock-api`, which D27 gives to `SyncProgress`), `StartGame` wires a variant from its factory, `UndoMove` runs the Command history, and `Login` signs in against the backend and keeps the session. A table there names the path of every other use case.

The HTTP repositories follow statement §3.4 too (Q7, option A3, #404). The HTTP repositories and their DTO mapper live in layer 3, `src/adapters/api/`, next to the DTO types that `pnpm api:generate` writes there, and they reach the backend through one transport interface per resource. `ApiClient` in layer 4, `src/infrastructure/api/`, is the driver: it implements those interfaces with `openapi-fetch`. Since #45 `ApiAccountGateway` and `ApiDtoMapper` sign the player up and in through the transport interface `AccountApi`, and `SessionManager` keeps the session in the secure storage of the device through the driver interface `SecretStore`, which `DeviceSecretStore` of layer 4 implements with `expo-secure-store`. Every class that implements an output port of layer 2 lives in layer 3, `AudioManager` excepted, and layer 4 keeps only the frameworks and the glue code. The HTTP code needs no exception, and [the rule of layers 3 and 4](docs/architecture/layers.md#the-rule-of-layers-3-and-4) names each part of layer 4 that implements a port. See Q7 in [docs/architecture/layers.md](docs/architecture/layers.md) and decision 22 in [docs/architecture/classes.md](docs/architecture/classes.md).

The team closed two placements on 2026-12-11. The composition root lives in `src/infrastructure/composition-root.ts`, and `app/_layout.tsx` only calls it (S3-06 in #151, Q9). The cell renderers and the board components live in `src/infrastructure/board/`, and the game registry of the root chooses the renderer of each game (S3-07 in #151, Q8). Both are in [docs/architecture/layers.md](docs/architecture/layers.md) with their options and reasons.

### Primitive types

The professor asked that no primitive type stay in the domain model, except a `boolean` (APP-NFR-25, class of 2026-11-09). A written reason does not allow a primitive (design decision of 2026-11-15). `test/docs/primitive-types.test.ts` lists every `number` and `string` in the public signatures of every `.ts` file under `src/domain/`. When a member has no written type, such as `count = 0`, the gate reads the type that the TypeScript checker infers. The gate allows a private member, a parameter of a private or protected constructor, the parameters of a static factory method, the parameters of the coordinate builders `hex()`, `square()`, `triangle()` and `createCoord()`, and `deliverTo(receiver)`. It fails on any other primitive that has no entry in its baseline list, `test/docs/domain-baseline.ts`. Each entry names the issue that removes it, and the gate also fails on an entry that the code no longer has, so the list only shrinks (#231). A row of this table allows nothing: it explains a place. The gate fails when a row names a place that the code lacks. A place is `Type.member`, `Type<TParam>` for a bound, or the name of a type or a function. The domain redesign empties most of this table. The numbers of the score left it with #203: `Score` replaces them, and only its factory and its delivery to a receiver keep a row (classes.md decision 41). The numbers and the text of the counters left it with #204: `Moves`, `ElapsedTime`, `Stars` and `LevelId` replace them, and only the factory and the delivery to a receiver of each one keep a row (decision 42). The value of `Score` and of each counter is private since #228: `deliverTo(receiver)` gives it to a `ValueReceiver<T>` of an adapter, and no operation returns it. The numbers of the coordinates left it with #206, and their text left it with #237: a coordinate gives its `CoordKey` to its topology (decision 44). The branded text of `CoordKey` left it with #246: a branded text counts as a primitive (decision of 2026-11-16), so `CoordKey` is a class of its own, and only its factory and its delivery to a receiver keep a row. Since #165 a coordinate delivers its two values with `deliverTo(receiver)`, for the screen layouts of layer 3, and that delivery has its own row. The closed unions left it with #207: `Outcome`, `TopologyId` and the axis and direction classes of the three topologies replace the texts, the bound `string` of `TAxis` and `TDirection` is gone, and only the two factories and the delivery of the text of each class keep a row (decision 45). Since #416 the direction classes are private to the files of their topologies and hold no text, so their delivery row is gone (decision 16). Since #237 no class has `toString()`: each closed set delivers its text with `deliverTo(receiver)`. The gate reads no closed union of texts as a primitive, so it never listed `Outcome` or `TopologyId`: the design decision of 2026-11-09 counts such a union as a primitive, and the classes replace them. The numbers of the seed left it with #210: `Seed` replaces them, and only its factory keeps a row (decision 48). The texts of the internal ids left it with #236: `BoardId.of()`, `GameStateId.of()` and `LevelTimerId.of()` take the `MatchId` of the match, because an internal id is local and the factory builds it from the id of the root (decisions 7 and 52). The numbers of the variants left it with #232. `Streak`, `LineCount`, `CellCount` and `TrayPosition` of Hexa Lines, `TileCount` of Hexa Sort and `Draw` of Hexa Merge replace them, and each one checks its value in its factory method. `Score.times()` is gone with its factor: each count of the game gives its own points as a `Score`, as `MergeTile.points()` does. The constants of the variants stay private to their files, and `FIT_POINTS_PER_TURN` is a `Score`. The last engine primitives with a row left it with #243: `RandomDraw`, `GeneratorState`, `Area`, `Distance` and `UndoLimit` replace the draw of a random source, the first state of a generator, the area of a shape, the distance of two cells with the operations of `Radius` and `RegionSize`, and the limit of `MoveHistory` (decisions 3, 44 and 48). Each one keeps its number private, and only its factory method takes a number. `RandomDraw` also replaces the `Draw` of Hexa Merge from #232, so one type holds a draw of a random source (decision 54).

| Primitive | Where                                                                                                                                      | Reason                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `number`  | `Radius.of`, `RegionSize.of`, `Turns.of`, `Seed.of`                                                                                        | The class wraps the number, and `of()` checks it. The rest of the engine takes the class.                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `number`  | `Score.of`, `Score.deliverTo`                                                                                                              | `Score` is the score of a game and the points of one turn (#203, classes.md decision 41). `of()` takes a safe integer of 0 or more, the rule of the backend `Score` (hexablock-api#87), and `-0` counts as 0. The value is private (#228): `deliverTo()` gives the number to a `ValueReceiver<number>`, and no operation returns it. Only an adapter of the edge calls `deliverTo()` (rule R-no-delivery-call), and the domain and the use cases call `add()`, `times()`, `equals()` and `isHigherThan()`. |
| `number`  | `Moves.of`, `Moves.deliverTo`                                                                                                              | `Moves` is the move count of one play (#204, classes.md decision 42). `of()` takes a safe integer of 0 or more, the rule of the backend `Moves` (hexablock-api#88), and `-0` counts as 0. The value is private (#228): `deliverTo()` gives the number to a `ValueReceiver<number>`, as `Score.deliverTo()` does, because the screen and the sync request need the number. Only an adapter of the edge calls it, and the domain and the use cases call `plusOne()`, `isFewerThan()` and `equals()`.         |
| `number`  | `ElapsedTime.ofMs`, `ElapsedTime.deliverTo`                                                                                                | `ElapsedTime` is the time of play of one game, in milliseconds (#204, classes.md decision 42). `ofMs()` takes a safe integer of 0 or more, the rule of the backend `ElapsedTime` (hexablock-api#88), and `-0` counts as 0. The value is private, and `deliverTo()` gives the number to a receiver for the same reason as `Moves.deliverTo()`: the screen and the sync request need the number. The domain and the use cases call `isShorterThan()` and `equals()`.                                         |
| `number`  | `ClockReading.of`, `ClockReading.deliverTo`                                                                                                | `ClockReading` is one reading of the engine `Clock` (#238, classes.md decision 25). `of()` takes a finite number of milliseconds from an origin that layer 4 chooses. One reading alone means nothing: the domain calls `elapsedSince()`, which gives the `ElapsedTime` between two readings, and `equals()`. `deliverTo()` gives the number only to layer 4, where the id generator and the random driver take a reading as a start value.                                                                |
| `number`  | `Stars.of`, `Stars.deliverTo`                                                                                                              | `Stars` is the star count of one won level (#204, classes.md decision 42). `of()` takes a safe integer of 0 or more, the rule of the backend `Stars` (hexablock-api#88), and `-0` counts as 0. The value is private, and `deliverTo()` gives the number to a receiver for the same reason as `Moves.deliverTo()`. The domain and the use cases call `equals()`.                                                                                                                                            |
| `number`  | `HexCoord.of`, `hex`, `SquareCoord.of`, `square`, `TriangleCoord.of`, `triangle`, `GeometryFactory.createCoord`, `HexGeometry.createCoord` | The factory methods of the coordinates (#206, classes.md decision 44). A coordinate keeps its values private. `of()` checks each value once, and `hex()`, `square()` and `triangle()` are its short names. `createCoord()` takes the values of a level file as a list, because a level file has no types.                                                                                                                                                                                                  |
| `number`  | `HexCoord.deliverTo`, `SquareCoord.deliverTo`, `TriangleCoord.deliverTo`                                                                   | The two values of a coordinate, `[q, r]` or `[col, row]` (#165, classes.md decision 44). `deliverTo()` gives them to a `ValueReceiver<readonly [number, number]>` of an adapter of the edge and returns nothing. Only the screen layouts of `src/adapters/board/` call it, to place each cell. The domain and the use cases compare with `equals()` and key with `GridTopology.key()`.                                                                                                                     |
| `number`  | `SquareGeometry.createCoord`, `TriangleGeometry.createCoord`                                                                               | `createCoord()` takes the values of a level file as a list, as `HexGeometry.createCoord()` does.                                                                                                                                                                                                                                                                                                                                                                                                           |
| `string`  | `Outcome.of`, `TopologyId.of`                                                                                                              | The factory methods of two closed sets (#207, classes.md decision 45). A JSON body keeps the text of an outcome, and a level file keeps the text of a topology. `of()` turns the text into the shared instance of the class, and an unknown text throws a `RangeError`. No other domain code reads a text to know an outcome or a topology.                                                                                                                                                                |
| `string`  | `Outcome.deliverTo`, `TopologyId.deliverTo`, `SlideSense.deliverTo`, `PieceId.deliverTo`                                                   | The text of an outcome, a topology id, a slide sense or a piece id, such as `game-over`, `hex`, `forward` or `a` (#237, classes.md decisions 45 and 49). `deliverTo()` gives it to a `ValueReceiver<string>` of an adapter of the edge, such as a screen or a JSON body, and no operation returns it. An error that names one of them carries the object as its `cause`. The domain and the use cases call `equals()` and `Outcome.endsTheGame()`.                                                         |
| `string`  | `HexAxis.deliverTo`, `SquareAxis.deliverTo`, `TriangleAxis.deliverTo`                                                                      | The name of an axis, such as `q`, `col` or `down-right` (#237, classes.md decision 45). `deliverTo()` gives it to a `ValueReceiver<string>` of an adapter of the edge, and no operation returns it. The error of an axis of another topology carries the axis as its `cause`. The domain compares two axes with `equals()`, and it steps with `forward()` and `backward()`.                                                                                                                                |
| `string`  | `CoordKey.of`, `CoordKey.deliverTo`                                                                                                        | The text of a coordinate key, such as `1,-2`. Each topology owns the format of its keys, so `of()` takes the text that a coordinate builds, and only an adapter of the edge receives it (#246, classes.md decision 44).                                                                                                                                                                                                                                                                                    |
| `string`  | `GameId.of`                                                                                                                                | An open id: a new variant brings its own id and changes no engine file (decision 30). The id keeps its value private, and `equals()` compares two ids. `of()` rejects an empty id and any id that is not a lowercase kebab-case slug, such as `hexa-lines`.                                                                                                                                                                                                                                                |
| `string`  | `MatchId.of`                                                                                                                               | The id of one match is a text that the `MatchIdGenerator` of layer 4 makes. The id keeps its value private, and `equals()` compares two ids. `of()` rejects an empty or blank id (decision 30).                                                                                                                                                                                                                                                                                                            |
| `string`  | `Color.of`                                                                                                                                 | A color is a name, such as `red`, that a level or a test writes. The color keeps its name private. `of()` rejects an empty or blank name, and `equals()` compares two colors by name (issue #129).                                                                                                                                                                                                                                                                                                         |
| `string`  | `LevelId.of`, `LevelId.deliverTo`                                                                                                          | `LevelId` is the id of one level, such as `fit-01` (#204, classes.md decision 42). The level file gives the text, and `of()` rejects an empty or blank id, the rule of the backend `LevelId` (hexablock-api#88). The value is private, and `deliverTo()` gives the text to a `ValueReceiver<string>` for the same reason as `Moves.deliverTo()`: the sync request needs the text. The domain and the use cases call `equals()`.                                                                            |
| `number`  | `LevelDefinition.deliverTo`                                                                                                                | The order and the version of one copy of a level (#531, SAV-12), together with its level id, its topology and its section, an `ILevelSection` (#525). `deliverTo()` gives the parts that `of()` takes to an adapter of the edge, which saves the copy that the player played.                                                                                                                                                                                                                              |

### Class diagram

The class diagram of statement §4.1 is two kinds of image: one image of the whole class model, and partial class views for what that image does not show. The team has no confirmation from the professor that partial views meet §4 (APP-NFR-19). Each image is large: select it, then view it at full size, because this page shrinks it.

The editable source is [`docs/architecture/classes.drawio`](docs/architecture/classes.drawio). Its page 1, `All classes`, is the whole model, and each next page holds one part. The editable sources of the views are the HTML files in [`docs/architecture/classes/views/`](docs/architecture/classes/views/). [docs/architecture/classes.md](docs/architecture/classes.md) holds every view and the design decisions. The extensibility diagram is in [Adding a fifth variant](#adding-a-fifth-variant).

| Item of §4.1                                                          | Whole model image                                                                                                                                                             | Partial views below                                                                                                                                                                    |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Main classes: entities, use cases, repositories, services, presenters | Every class, interface and type of the model, once, with its members                                                                                                          | Only the classes that the table of views names, and their neighbors                                                                                                                    |
| Generic types in UML template notation                                | The dashed box at the top right of a generic class                                                                                                                            | The same box, for example on `GameEngine` in view 1                                                                                                                                    |
| How each variant binds the generic types                              | `«bind»` lines, which name no type argument                                                                                                                                   | The four variant views: each lollipop names an engine interface with its type arguments. The table [How each variant binds the engine](#how-each-variant-binds-the-engine) says it too |
| Inheritance and implementation                                        | A solid line and a dashed line with a hollow triangle                                                                                                                         | The same lines                                                                                                                                                                         |
| Association                                                           | A solid line with an open arrowhead, labeled with the attribute name and its multiplicity. The legend calls it `use`. A dependency has the same solid line with another label | The same lines                                                                                                                                                                         |
| Aggregation and composition                                           | A hollow diamond for a decorator, a filled diamond for a part that lives only inside its whole                                                                                | View 7 and view 1                                                                                                                                                                      |
| Clean Architecture layer of each class                                | One colored band for each layer, with its name                                                                                                                                | One colored zone for each layer                                                                                                                                                        |
| Design patterns                                                       | None. The image names no pattern: its plates carry the names of views                                                                                                         | The plates with the word `PATTERN` and the notes of the views                                                                                                                          |

**Whole model.** Page 1 of the draw.io file. The title of the image names the commit of the code that it shows: `ccef80b` of 2026-12-12. The image holds the classes of that commit, with the use cases `PauseGame`, `ResumeGame`, `ReadPlayTime` and `PreviewMove` and the move events `PiecePlaced` and `TilesSlid`, and it does not show a type that the code gains after that commit. [classes.md](docs/architecture/classes.md) describes later types in words. Use it to find a class, its members and its layer. Its lines cross, so follow one relation in a view, or open the draw.io file and hide the layer `use lines`.

[![The class model of commit ccef80b, 2026-12-12: the classes, interfaces and types of that commit with their members, in one band for each of the four Clean layers, with type parameter boxes and the relations between the classes](docs/architecture/classes/all-classes.png)](docs/architecture/classes/all-classes.png)

**The views.** Together with the whole model image, they show the items of the table above.

| View                  | Patterns that it shows                                                                            | Main classes that it shows                                                                                                                            |
| --------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1, the turn           | Strategy, State, Command and Observer plates. A note names `GameEngine` the Facade: no plate does | `GameEngine`, `IGameRules`, `IScoringPolicy`, `GamePhase`, `IUndoable`, `GameEvent`, `BoardState`, `BoardSnapshot`                                    |
| 2, board and pieces   | Iterator, Prototype, Strategy and Composite                                                       | `Board`, `GridTopology`, `Piece`, `ShapeNode`, `CellNode`, `ShapeGroup`                                                                               |
| 3, undo and redo      | Command and Memento                                                                               | `MoveCommand`, `UndoableCommand`, `ReversibleGame`, `MoveHistory`, `RedoableHistory`, `LevelTimer`                                                    |
| 5, wiring a variant   | Abstract Factory, Builder and Observer                                                            | `IVariantFactory`, `ILevelBuilder`, `GameFactory`, `GameEnded`                                                                                        |
| 7, the rules template | Strategy, Iterator, Template Method and Decorator                                                 | `IGameRules`, `BaseGameRules`, `TimedRulesDecorator`                                                                                                  |
| 4.2, repositories     | Adapter                                                                                           | The local repositories, `CombinedLevelRepository`, `ApiLevelRepository`, `ApiProgressGateway`, `ApiClient`                                            |
| 4.4, wiring           | The plate «Single scope»: the injection that §3.3 allows in place of a Singleton                  | `CompositionRoot`, `SessionManager`, `GameEventBus`, `InMemoryGameRepository`, `ResultPresenter`, `AccountPresenter`, `AudioManager` (APP-FR-10, #50) |
| `ApplyMove` flow      | Strategy, in a note. It shows the four layers                                                     | `GameScreen`, `GamePresenter`, `ApplyMove`, `GameRepository`, `GameEngine`                                                                            |
| The four variants     | Abstract Factory and Strategy. Decorator in Lines, Builder in Fit and Sort                        | The state, rules, scoring and factory of each variant. The Sort and Fit levels and builders, and the bounded generic of Merge                         |

**What no view below shows.** The whole model image has these classes with their members, but it names no pattern for them:

- the use cases other than `ApplyMove`. View 4.4 shows `SyncProgress` as a reference box only;
- the presenters other than `GamePresenter`, `ResultPresenter` and `AccountPresenter`;
- the geometry family, and the classes of the piece sources and of the progress of the engine;
- the cell renderers and move mappers of layer 3, and the listener of the game events. No view below has a plate for the Strategy of `StateMapper`.

[classes.md](docs/architecture/classes.md) draws them in its other views. No image draws an association with a line style of its own: only the label tells it from a dependency. No box carries a role label of a pattern, and no view writes the word Singleton as a plate title. In every view, a filled diamond goes only from a whole to a part with identity that lives only inside it, a hollow diamond joins a decorator to the type that it wraps with the label `decorate 1`, and any other attribute is a use with its name and its multiplicity (decision 23 of classes.md). The class view of the `ApplyMove` flow crosses the four layers: each class sits in the band of its layer, and each relation between two layers is a use or a realization that points inward.

**View 1, the turn.**

[![View 1 of the class diagram, the turn: the generic GameEngine‹TCell, TCoord, TMove, TState› with the bound of TState in its corner box, in the zone of layer 1; GameEngine, the Facade of a game, joins its part BoardState with a filled diamond and receives its timer, an ITimed, with a use named timer 0..1; the plates of the Strategy, State, Command and Observer patterns hold IGameRules and IScoringPolicy, GamePhase, IUndoable and GameEvent, and the root reaches each one with a use that names the attribute and its multiplicity](docs/architecture/classes/views/engine-1-turn.png)](docs/architecture/classes/views/engine-1-turn.png)

**View 2, board and pieces.**

[![View 2: Board in the Iterator and Prototype plate, GridTopology in the Strategy plate, and ShapeNode, CellNode and ShapeGroup in the Composite plate](docs/architecture/classes/views/engine-2-board.png)](docs/architecture/classes/views/engine-2-board.png)

**View 3, undo and redo.**

[![View 3: in the Command and Memento plate, MoveCommand implements UndoableCommand and calls its receiver ReversibleGame, and MoveHistory and RedoableHistory keep UndoableCommand objects; below, the undo, redo and timer capabilities](docs/architecture/classes/views/engine-3-history.png)](docs/architecture/classes/views/engine-3-history.png)

**View 5, wiring a variant.**

[![View 5: IVariantFactory in the Abstract Factory plate, ILevelBuilder in the Builder plate, GameEvent and GameEnded in the Observer plate, and GameFactory with the match ids](docs/architecture/classes/views/engine-5-factory.png)](docs/architecture/classes/views/engine-5-factory.png)

**View 7, the rules template.**

[![View 7: BaseGameRules implements IGameRules in the Template Method plate, and TimedRulesDecorator wraps IGameRules in the Decorator plate with an aggregation](docs/architecture/classes/views/engine-7-rules.png)](docs/architecture/classes/views/engine-7-rules.png)

**View 4.2, repositories.**

[![View 4.2: the repositories and gateways of layer 3 in the Adapter plate, over the driver interfaces that layer 4 implements and the ports of layer 2 that they implement](docs/architecture/classes/views/ad-2-repositories.png)](docs/architecture/classes/views/ad-2-repositories.png)

**View 4.4, wiring.**

[![View 4.4: CompositionRoot in the single scope plate creates the drivers and the adapters, across layers 4, 3 and 2](docs/architecture/classes/views/ad-4-wiring.png)](docs/architecture/classes/views/ad-4-wiring.png)

**The `ApplyMove` flow, across the four layers.**

[![Class view of the ApplyMove flow: GameScreen in layer 4; GamePresenter, StateMapper, MoveMapper, GameView, GameViewModel and InMemoryGameRepository in layer 3; UseCase, ApplyMove, ApplyMoveRequest, MoveResult and the GameRepository and GameEventPublisher ports in layer 2; GameEngine, IGameRules and Board in layer 1; every relation between two layers points inward](docs/architecture/classes/views/flow-1-apply-move.png)](docs/architecture/classes/views/flow-1-apply-move.png)

**Hexa Lines.**

[![Hexa Lines view: LinesRules, LinesScoring and LinesFactory with the type arguments of each engine interface, and ComboMultiplierDecorator that binds ScoringDecorator](docs/architecture/classes/views/variant-1-lines.png)](docs/architecture/classes/views/variant-1-lines.png)

**Hexa Fit.**

[![Hexa Fit view: FitRules, FitScoring and FitFactory with the type arguments of each engine interface, and FitLevelBuilder that builds FitLevel](docs/architecture/classes/views/variant-2-fit.png)](docs/architecture/classes/views/variant-2-fit.png)

**Hexa Sort.**

[![Hexa Sort view: SortRules, SortScoring and SortFactory with the type arguments of each engine interface, and SortLevelBuilder that builds SortLevel](docs/architecture/classes/views/variant-3-sort.png)](docs/architecture/classes/views/variant-3-sort.png)

**Hexa Merge.**

[![Hexa Merge view: MergeRules, MergeScoring and MergeFactory with the type arguments of each engine interface, and the bounded generic over IMergeable](docs/architecture/classes/views/variant-4-merge.png)](docs/architecture/classes/views/variant-4-merge.png)

## Generic Engine

> **Engine code.** `src/domain/engine/` holds the generic engine: the board, the topology, the pieces, the rules contract, the turn cycle, the phases, the piece sources, the strategy interfaces, the geometry family and `BoardBuilder`. It also holds the undo history: `MoveHistory` and, for Hexa Fit, `RedoableHistory`. The progress of the player and the level catalog live in the sibling folder `src/domain/progress/`, and the achievements in `src/domain/achievements/`. The leaf values that every folder names, such as `GameId`, `Score` and `TopologyId`, live in `src/domain/shared/` (decision 64). The full design is in [docs/architecture/classes.md](docs/architecture/classes.md).

The engine lives in `src/domain/engine/`. It is written once and runs the four games. It knows no variant and no UI framework, and its generic types name no geometry (APP-NFR-03). A geometry family comes in by composition. The class diagram is in [docs/architecture/classes.md](docs/architecture/classes.md).

Two topics that are not engine types live in other sections. The rule on the primitive types of the domain model is a rule of the domain layer, so it is in [Primitive types](#primitive-types) under Architecture. The points of each variant come from its scoring Strategy, so they are in [Scoring](#scoring) under Design Patterns.

![Map of the generic engine: the classes by name in groups, each group with the view that shows its members](docs/architecture/classes/views/overview-engine.png)

The four core types:

- **[`GameEngine<TCell, TCoord, TMove, TState>`](src/domain/engine/turn/game-engine.ts)** is the one entry of a game, a Facade (statement §3.3, decision 26). Its `MatchId` is its identity, and `equals()` compares two games by it. It runs each turn through `IGameRules`, scores it with `IScoringPolicy`, holds the `GamePhase`, and records `GameEnded` when a turn ends the game. It tells nobody: `ApplyMove` takes the event after the turn and delivers it to the `GameEventPublisher` port (#233). Nine public methods change a game (decision 26 of [classes.md](docs/architecture/classes.md#decisions-to-check-with-the-team)). `start()` runs in any phase, with a first state of the same match: it puts the game in the playing phase and clears its history. `tryPlay()` runs on a started game in the playing phase. `undo()` and `redo()` run in the playing phase, when the history has a move to take back or to play again. `replay()` runs on a game with no accepted action and plays saved actions again (#530). `goOnFrom()` runs on a started game and sets the time of a timed game (#531). `pause()` runs on a started game and pauses a playing one. `resume()` and `takeEvents()` run at any time: `resume()` ends a pause, and `takeEvents()` empties the recorded events. The root is the only door to its parts: `undo()`, `redo()`, `canUndo()`, `canRedo()`, `offersUndo()` and `elapsedTime()` answer for its history and its timer, and no method returns either part (#234). `pause()` and `resume()` also pause and resume its timer, so a paused span does not count in `elapsedTime()` (decision 19, #428). `start()` clones the first state, and `snapshot()` returns the immutable photo of the state, a `BoardSnapshot` (decisions 26 and 34). The optional history is an `IUndoable`, which `MoveHistory` implements (decision 27).
- **[`IGameRules<TMove, TState>`](src/domain/engine/turn/rules.ts)** is the rules contract of §3.1. It declares only the members that a caller needs, `validMoves()`, `playTurn()` and the two questions of the preview of a drag, which play no turn: `accepts()` since #291 and `spacesClearedBy()` since #825 (ISP, decision 21). The abstract `BaseGameRules` holds the turn skeleton in its template method `playTurn()` over the protected steps `isValid()`, `apply()`, `resolve()` and `evaluate()`, and each variant extends it (decision 21). `GameEngine` depends only on the interface. `validMoves()` is a lazy generator, and `BaseGameRules.noValidMove()` stops at the first move, for the «no valid move» end of Lines, Sort and Merge (decision 33).
- **[`Board<TCell, TCoord, TAxis>`](src/domain/engine/board/board.ts)** is the `HexBoard<TCell>` of §3.1, with no geometry in its name. It stores the cells (`occupy()`, `vacate()`, `occupantAt()` and `occupiedCells()`) and names its free spaces (`freeSpaces()`, #170), walks the board with `line()`, `ring()` and `neighborhood()`, and clones itself for the copy of each turn and for each photo. Only the state that owns the board copies it: the `ReadonlyBoard` of a photo has no `clone()` (#234). A cell is a value: `clone()` shares the cell objects, so a caller sets a new cell and never changes one in place. A shape holds at least one coordinate, and two coordinates with the same topology key are a `RangeError`. `line()` through a coordinate outside the shape yields nothing. The constructor throws a `RangeError` for an initial entry outside the shape and for an entry whose key differs from `topology.key()` of its coordinate. It copies each entry, so the caller and the board share no tuple. The shape and the topology of a board are private (decision 49): a reader asks `coordinates()`, `isFull()`, `key()`, `axes()`, `fullTurn()`, `turned(piece, turns)` and `moved(piece, offset)`, and the photo of a state holds the board as a `ReadonlyBoard`, which shows no field. `BoardShape`, `Piece` and the Fit `PieceId` keep their fields private too.
- **[`GridTopology<TCoord, TAxis>`](src/domain/engine/geometry/grid-topology.ts)** answers every coordinate question of the engine: `key()`, `neighbors()`, `axes()`, `fullTurn()`, `rotate()`, `translate()`, `line()`, `ring()` and `region()`. A coordinate is an immutable class with private values, `equals()` and the operations on its own values, such as `plus()`, `opposite()` and `turned()` (classes.md decision 44). The topology does what belongs to the grid, and the generic engine reads no coordinate: `TCoord` has no bound, so it compares two coordinates through `key()`. Each topology declares its axes as a class with a closed set of instances, such as `HexAxis.q` and `SquareAxis.row` (classes.md decision 45). An axis is a class with `equals()`, and it steps along itself from a cell with `forward()` and `backward()`. So `line()` with a text, or with an axis of another topology, does not compile. A cast passes the compiler, so each topology also checks the class at runtime and throws a `RangeError`. The topology names no direction (#416): a slide is an axis and a sense, and each topology keeps its direction class private to its file for `neighbors()` (classes.md decision 16). `ring()` takes a `Radius`, `region()` a `RegionSize` and `rotate()` a `Turns`: each class checks its number once, in `of()`. `of()` accepts only a safe integer and stores `-0` as `0`. `key()` returns a `CoordKey`, a typed key with a private text: the engine compares two keys with `equals()` and keys a value with `CoordKeyMap`, which compares by value, so a free string cannot stand in for a key (#246). [`HexTopology`](src/domain/engine/geometry/hex-topology.ts), [`SquareTopology`](src/domain/engine/geometry/square-topology.ts) and [`TriangleTopology`](src/domain/engine/geometry/triangle-topology.ts) are the real topologies. `region(size)` is a different figure on each one: a hexagon of distance less than `size`, a square of `size` × `size` cells, or a rhombus of `size` × `size` lattice cells of two triangles each. Tests play the engine on test topologies other than the hexagon (D4), and a test plays `GameEngine` with a cell type that exists only in the tests (APP-NFR-13). The region of the triangle board walks its cells with `translated()` too, so code that adds two triangle coordinates one component at a time gives two cells of the region one key. The board then refuses its shape, `StartGame` cannot start a game on the triangle, and the use case test of the Lines pieces fails. `StartGame` itself translates no piece (decision 16).

[`GeometryFactory<TCoord>`](src/domain/engine/geometry/geometry-factory.ts) is the Abstract Factory that creates the coordinate, the topology and the piece shapes of one geometry (decision 17, D11). Each family keeps its `TopologyId` private and answers `isOfFamily(id)` (#234): `TopologyId.hex`, `TopologyId.square` or `TopologyId.triangle`. It is a class with a closed set of instances (classes.md decision 45). A level file holds the text of the id in `topology`, and `TopologyId.of()` turns the text into the id and refuses an unknown text. [`HexGeometry`](src/domain/engine/geometry/hex-geometry.ts), [`SquareGeometry`](src/domain/engine/geometry/square-geometry.ts) and [`TriangleGeometry`](src/domain/engine/geometry/triangle-geometry.ts) are the real families. Each one holds its piece shapes as one data list, with 1 to 5 cells per piece. [`BoardBuilder<TCoord>`](src/domain/engine/board/board-builder.ts) builds a `Board` from a geometry, with `withRegion()` or `withFigure()`. Each step returns the builder, and only `build()` returns the board. `build()` calls the `Board` constructor, so the checks of the board apply (decision 15, D9).

### Type parameters

The Status column says whether a bound is in the code today (`code`) or only in the design (`design`). `test/docs/generic-bounds.test.ts` reads the engine with the TypeScript parser. It checks that every bounded type parameter of `src/domain/engine/` and of its sibling folders `shared/`, `progress/` and `achievements/`, whatever its name, has a `code` row, and that every `code` row exists in the code.

| Parameter | What it is                                 | Bound                                                     | Where                                                          | Status | Reason                                                                                                                                                                                                                                             |
| --------- | ------------------------------------------ | --------------------------------------------------------- | -------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TCoord`  | The coordinate type of one geometry        | None                                                      |                                                                |        |                                                                                                                                                                                                                                                    |
| `TMove`   | The move a player makes                    | None                                                      |                                                                |        |                                                                                                                                                                                                                                                    |
| `TState`  | The full state of a game, board included   | `BoardState<TCell, TCoord> & Cloneable<TState>`           | `GameEngine`, `IVariantFactory`, `LevelVariant`                | code   | The engine clones the state for each turn, reads its photo and restores it for the undo (decisions 26 and 34).                                                                                                                                     |
| `TState`  | The state that the engine copies           | `Cloneable<TState>`                                       | `copy()` in `game-engine.ts`, private                          | code   | The helper calls `clone()` and returns the same type, with no cast.                                                                                                                                                                                |
| `TState`  | The state that the engine photographs      | `BoardState<TCell, TCoord>`                               | `photoOf()` in `game-engine.ts`, private                       | code   | The helper calls `snapshot()` and gives the photo the type of its variant, `SnapshotOf<TState>`, with one cast.                                                                                                                                    |
| `TInner`  | The policy that a scoring decorator wraps  | `IScoringPolicy<TState>`                                  | `ScoringDecorator`                                             | code   | A bonus that reads a member of its base policy binds it to that policy. `inner` is private (#231), so that bonus keeps its own private reference of that type (issue #146). `ComboMultiplierDecorator` reads none and keeps the default (#427).    |
| `TPiece`  | What a piece source gives (`IPieceSource`) | None                                                      |                                                                |        |                                                                                                                                                                                                                                                    |
| `TAxis`   | The axis class of one topology             | [`GridAxis`](src/domain/engine/geometry/grid-topology.ts) | `GridTopology`, `Board`, `ReadonlyBoard`, `checkOwnSnapshot()` | code   | Each topology binds it to its own axis class, a closed set of instances, so the compiler rejects a text and an axis of another topology (issues #86 and #207). On `GridTopology`, `Board` and `ReadonlyBoard` the default is `GridAxis`, any axis. |

`IGameRules` and `BaseGameRules` take two type parameters, `TMove` and `TState`, because none of their members names a cell or a coordinate (decision 16). `GameEngine`, `IGameRules` and `BoardState` name no axis: only the topology and the board do (issue #86).

### Variant bounds

A variant may bound a type parameter of its own classes and functions. `test/docs/generic-bounds.test.ts` reads every file of `src/domain/variants/` with the TypeScript parser. It checks that every bounded type parameter has a `code` row that names its place in the Where column, and that every place a `code` row names has that bound in the code. A place is a class, a function, or `Class.method` for a method. Private functions count too. Every place below is in `src/domain/variants/hexa-merge/`.

| Parameter | What it is                     | Bound                                                              | Where                                                                                                                              | Status | Reason                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --------- | ------------------------------ | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TCell`   | The content of one cell (§1.5) | [`IMergeable<TCell>`](src/domain/variants/hexa-merge/mergeable.ts) | `MergeRules`, `MergeState`, `MergeSnapshot`, `NewTile`, `NewTile.of()`, `TileMerged`, `isSameCell()` (private), `pack()` (private) | code   | The Merge rules need a cell that is equal to another cell, that merges with a cell it can merge with, and that gives its own achievement count (decision 8, #524). `MergeState.slide()` packs the tiles of each line with `pack()`, which asks `canMergeWith()`, and compares two cells with `isSameCell()`, which asks `equals()`. `NewTile.equals()` compares the tiles of two draws with `equals()` (decision 48). `TileMerged` asks its tile for `asAchievementCount()`, so it names no cell class. |
| `TAxis`   | The axis class of the topology | [`GridAxis`](src/domain/engine/geometry/grid-topology.ts)          | `MergeRules`, `linesOf()` (private), `MergeState`, `MergeSnapshot`, `MergeScoring`                                                 | code   | Each one passes `TAxis` on to the engine `Board` or `GridTopology`, which bound it to `GridAxis`. A type argument must meet the bound of the parameter it fills, so the bound repeats here (issues #86 and #207).                                                                                                                                                                                                                                                                                       |
| `TAxis`   | The axis that a slide follows  | [`GridAxis`](src/domain/engine/geometry/grid-topology.ts)          | `Slide`, `Slide.of()`                                                                                                              | code   | A slide holds one axis of the topology and compares it with `GridAxis.equals()`. The topology binds `TAxis` to its own axis class, so a slide on a text, or on an axis of another topology, does not compile (issues #86 and #207).                                                                                                                                                                                                                                                                     |

### Why each bound exists

Statement §3.1 asks the README to explain each bound (APP-NFR-05). The engine has the state bound, written in two places, the axis bound of the topology and the board, and the inner bound of the scoring decorator. The Merge variant adds the mergeable bound and repeats the axis bound.

- **`TState extends BoardState<TCell, TCoord> & Cloneable<TState>` on `GameEngine` (code).** `BoardState` gives `addPoints()`, `belongsTo()`, `equals()`, `clone()`, `snapshot()` and `restore()`. The engine needs all but `equals()` for every variant. `snapshot()` gives the photo of the state, a `BoardSnapshot` that keeps a copy of the board, the score and the `view()` of the screen in private fields and answers queries with business names, and `restore()` takes a photo back (decisions 7 and 34, #245). The fields of a state are private, so the photo is the only way to read a state. `start()` refuses a first state that does not belong to the match of the game, because the state is a part of the game (decision 26). The state has its own `GameStateId`, and `equals()` compares two states by it. It also keeps the `MatchId` of its game, and `belongsTo()` reads it. Its `Board` has identity too, with its own `BoardId`, and `Board.equals()` compares two boards by it (decision 7). The engine plays each turn on a clone of the state, so a turn that throws changes nothing. The scoring policy reads the photo before the move and the photo after it, and the undo history keeps the photo before the move (decision 34). `start()` clones the first state, and `snapshot()` gives a photo, so that no caller changes the board (decision 26). It adds the points of each turn through `addPoints()`, so it writes no field of the state. Without the bound, the engine could not clone or score a state it does not know. `BoardState.clone()` promises only a `BoardState`, so `Cloneable<TState>` makes `clone()` return the variant state itself: a copy keeps the type of the state, with no cast. The private helper `copy()` in the same file needs only `Cloneable<TState>`, because it only calls `clone()`.
- **`TAxis extends GridAxis` on `GridTopology` and `Board` (code).** An axis is a class with a closed set of instances (classes.md decision 45, issue #207). Each topology binds the parameter to its own class, for example `SquareAxis` with `SquareAxis.col` and `SquareAxis.row` for the square topology. So `line('nort', …)` does not compile, and `line(HexAxis.q, …)` does not compile on the square topology. [`GridAxis`](src/domain/engine/geometry/grid-topology.ts) holds only `equals()`, the one operation that code with no geometry needs: `Slide` compares two axes with it. The step along an axis belongs to the axis class of each topology, which knows its coordinate. The parameter defaults to its bound. So `GridTopology<TCoord>` is a topology with any axis, and `Board<TCell, TCoord>` is a board with any axis. `BoardState` holds a board with any axis, so `GameEngine`, `IGameRules` and `BoardState` need no axis parameter. A variant state narrows its `board` to the board of its own topology. Before #207 the bound was `string`, and each topology bound the parameter to a closed union of texts. Until #416 `GridTopology` also took `TDirection extends GridDirection` for `neighbor()` and `directions()`. No production code called them, and a direction cannot model a slide: the triangle grid has 3 directions and 6 slide ways. So the parameter, its bound and the two members are gone (classes.md decision 16).
- **`TInner extends IScoringPolicy<TState>` on [`ScoringDecorator`](src/domain/engine/turn/scoring-decorator.ts) (code).** The abstract Decorator of the scoring keeps the policy it wraps in the private field `inner` (#231), and its `score()` returns the inner score unchanged. A bonus extends it and changes that score. The bound makes every inner object a scoring policy of the same state. A bonus binds `TInner` to its own base policy. A bonus that reads a member of that policy keeps its own private reference of the same type and passes it to `super()`, so it reads the member with no cast. No bonus binds it today. `ComboMultiplierDecorator` reads no member of `LinesScoring`: `super.score()` gives the base score, the `Streak` of the photo builds the `ComboFactor`, and the `LineCount` of the photo applies it (#232, #427). So since #427 it keeps the default `IScoringPolicy<TState>` and names only the state. The engine still names no variant (issue #146).
- **`TCell extends IMergeable<TCell>` on [`MergeRules`](src/domain/variants/hexa-merge/merge-rules.ts) (code).** The Merge rules merge two equal tiles into one of double value. The bound states the capabilities that the Merge classes need from a cell, and nothing more (decision 8): since #524 a cell answers `equals()`, `canMergeWith()` and `mergeWith()`, and gives its own achievement count with `asAchievementCount()`. `MergeState` carries the same bound, because its `slide()` merges the tiles. [`MergeTile`](src/domain/variants/hexa-merge/merge-tile.ts) is an immutable class that wraps an integer and implements the bound, because a primitive integer cannot implement an interface (A1). The Merge factory binds `TCell` to it.
- **`TAxis extends GridAxis` on the Merge classes and functions (code).** `MergeRules`, `MergeState`, `MergeScoring` and `linesOf()` hand `TAxis` to the engine `Board` or `GridTopology`. TypeScript asks a type argument to meet the bound of the parameter it fills, so each one repeats `extends GridAxis`. `Slide` and `Slide.of()` hold the axis that a slide follows, so the axis class of the topology also limits the slides. A slide needs the bound for itself too: `isAlong()` and `equals()` compare two axes with `GridAxis.equals()`. The sense of a slide is a `SlideSense`, a class with the two instances `forward` and `backward` (classes.md decision 45).

### How each variant binds the engine

| Variant    | `TCell`                      | `TMove`                                    | `TState`                | Undo                        | Piece source                           | Progress                   |
| ---------- | ---------------------------- | ------------------------------------------ | ----------------------- | --------------------------- | -------------------------------------- | -------------------------- |
| Hexa Lines | `Color`                      | `PlacePiece`                               | `LinesState`            | none                        | `SeededPieceSource`                    | `HighScoreProgress`        |
| Hexa Fit   | `PieceId`                    | `FitMove`: place, remove or rotate a piece | `FitState`              | `RedoableHistory`, no limit | `FixedListPieceSource`                 | `LevelProgress` with stars |
| Hexa Sort  | `ColorStack`                 | `PlaceStack`                               | `SortState`             | none                        | seeded or fixed, chosen per level (A4) | `LevelProgress` with stars |
| Hexa Merge | `MergeTile`, an `IMergeable` | `Slide`                                    | `MergeState<MergeTile>` | `MoveHistory`, limit 1      | `SeededPieceSource`, tiles of 2 or 4   | `HighScoreProgress`        |

Each variant has its state, rules, scoring and factory in its folder under [`src/domain/variants/`](src/domain/variants/), and each rules class extends `BaseGameRules`. Each factory implements [`IVariantFactory`](src/domain/engine/factory/variant-factory.ts). Each factory receives a `GeometryFactory<TCoord>` and builds its board with `BoardBuilder` (APP-FR-16, D11), so the figure of a game changes with that one argument. `MergeFactory` binds `TAxis` to `string`, because the family contract names its axes as `string`. A Fit level is a [`FitLevel`](src/domain/variants/hexa-fit/fit-level.ts) immutable class that checks itself in `FitLevel.of()` (classes.md decision 46). It names its family in its topology, `FitFactory` asks it with `runsOn(geometry)` and throws a `RangeError` for any other family (S3-08 in #151, confirmed on 2026-12-12). The suite `test/domain/variants/one-path-for-every-variant.test.ts` plays each variant on the three figures through one code path that reads only `IVariantFactory`.

The use cases `StartGame`, `ApplyMove`, `UndoMove` and `RedoMove` in [`src/application/`](src/application/) run a game of any variant through the same factory. `StartGame` lists the levels once, takes the copy of the level that its request names, asks its [`GameFactories`](src/application/ports/game-factories.ts) port for the [`GameFactory`](src/domain/engine/factory/game-factory.ts) of that copy, asks that factory for the started `GameEngine` and keeps it behind the `GameRepository` port with the played copy (#172, #523). [`LevelGameFactories`](src/adapters/level-game-factories.ts) implements the port: it builds the copy that it gets with the level builder of the variant. A game with no levels starts with no level id. `StartGame` also takes the draw of the new game from the engine [`RandomSource`](src/domain/engine/random/random-source.ts) and gives it to `GameFactory.createGame(draw)` (#530). `GameFactory` takes the `GameId` of the game, the `IVariantFactory` that answers `isFor()` for that id, and a `MatchIdGenerator` (#234). It gives each game its own [`MatchId`](src/domain/engine/match-id.ts): `GameId` says which game it is, and `MatchId` says which match of that game (decisions 30 and 40). Only the root has global identity, so the ids of the parts inside the game are local: `GameFactory` builds the [`GameStateId`](src/domain/engine/board/game-state-id.ts) of the first state and the [`BoardId`](src/domain/engine/board/board-id.ts) of its board from the `MatchId`, and no generator gives them (decision 52). `GameEngine.equals()` compares two games by that id, and `GameEnded` carries both ids. The timer of a Hexa Fit game is a part with identity inside the same game: `IVariantFactory.createTimer()` takes the `MatchId`, `FitFactory` builds the [`LevelTimerId`](src/domain/engine/turn/level-timer-id.ts) of each new `LevelTimer` from it, `GameFactory` gives the same timer to the root and to `TimedRulesDecorator`, and `LevelTimer.equals()` compares two timers by that id (decisions 19, 26 and 50). `ApplyMove` plays one move with `GameEngine.tryPlay()`, which returns the `Resolution` of the turn. The engine records `GameEnded` when it saves the last turn, and it calls no publisher. `ApplyMove` takes the event with `GameEngine.takeEvents()` and delivers it to the `GameEventPublisher` port that it takes in its constructor (#233). A publisher failure is no concept of the game (decision 48): when the publisher throws, `ApplyMove` answers success with the saved turn, and `MoveResult.failedDeliveries` carries each failed delivery with the code `publish-failed` (#132, #342). Both implement `UseCase`, return a `Result` and never throw, and their response `MoveResult` holds copies of the cells, the score, the outcome and the undo and redo flags, the `hasUndo` flag and the `payload` that the `view()` of the photo returns, never the `Board` or the engine (decisions 9, 28 and 29). The payload is the plain data of the variant, and each variant state builds it (#158). `IVariantFactory.createHistory()` gives the undo history of the variant, and `UndoMove` calls only the root, `GameEngine.offersUndo()`, `canUndo()` and `undo()`, and returns a failed `Result` when the variant has no history (#159, #234). The undo gives back the photo of the state before the move with its piece source, so the same random tiles come back. Hexa Fit also redoes (#178): its factory gives a `RedoableHistory`, which keeps each undone move, and `RedoMove` calls only the root, `GameEngine.canRedo()` and `redo()`, which gives back the photo of the state after the move. The suite `test/application/game-use-cases.test.ts` runs the four variants through them. Each game also keeps a saved game on the device, apart from `GameProgress`: how the game was played, with its draw and its accepted actions. A game with no levels adds its pending score, so a new high score survives a closed app, and a level adds the copy of the level and its time of play (#529, #530, #531). When the player opens the game again, the screen asks: [`ContinueSavedGame`](src/application/game/continue-saved-game.ts) plays the saved actions again on a new game of the saved draw and of the saved level copy, or a new game starts and `EndSavedGame` ends the saved one. `SaveProgress` records a `GameResult` in the `GameProgress` of its game with the progress model of the played copy, which it takes from the running game through the `PlayedCopies` port, so the stars are counted with the copy of the level that the player played. It saves the progress through the `ProgressRepository` port. `LocalProgressRepository` in [`src/adapters/`](src/adapters/) keeps that progress as plain JSON in a `KeyValueStore` and reads each domain value with `deliverTo()` (#164, decision 57 of [classes.md](docs/architecture/classes.md)). The composition root builds one `SaveProgress` per game and figure, and `FinishGame` calls it for `ResultPresenter` (#180, #518, #523).

The variant classes stay generic over `TCoord`, so a variant runs on any geometry. The player chooses the board figure on the home screen, and the composition root gives the family of that figure to each variant factory (#171), so a running game binds `TCoord` to the coordinate of that family (decisions 16, 17 and 18). Each variant writes one factory that implements `IVariantFactory`. The factory creates the rules, the piece source, the scoring policy and the board, and picks the engine classes for progress and undo (decision 31).

### Adding a fifth variant

A new variant adds classes and data. It changes no engine file, no other variant, no use case and no presenter (APP-NFR-06). [docs/EXTENSIBILITY.md](docs/EXTENSIBILITY.md) lists the files it adds and the files it does not touch, with Hexa Fill as the example. The [extensibility diagram](docs/architecture/extensibility.md) shows the extension points:

![Extension points: GameEngine in the center of layer 1; around it the interfaces that a fifth variant implements, and the four variants plus the declared Hexa Fill implementing them](docs/architecture/extensibility/views/ext-1-extension-points.png)

## Design Patterns

The fourteen patterns of statement §3.3 all appear in the design (D14). Each row names the requirement behind the pattern and the quality it protects: what breaks if the pattern is missing. The code starts in sprint 1 of [docs/ROADMAP.md](docs/ROADMAP.md). Each link points to the design view in [docs/architecture/classes.md](docs/architecture/classes.md#patterns), and each row links its source file after `code:`, or says `none yet` until the code lands. [Code fragments](#code-fragments) shows one fragment for each row.

| Pattern          | Classes                                                                                                                              | Reason                                                                                                                                                                                                                                                                                                                                                                                 | Quality protected          | Design                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Strategy         | `IGameRules`, `IScoringPolicy`, `IPieceSource`, `IProgressModel`, `GridTopology<TCoord, TAxis>`; `StateMapper`, `CellRenderer`       | Mandatory (§3.3). The variation dimensions of §1.5 (D1, D4).                                                                                                                                                                                                                                                                                                                           | Extensibility              | [View 1](docs/architecture/classes.md#view-1-the-turn); code: [`IGameRules`](src/domain/engine/turn/rules.ts), [`IScoringPolicy`](src/domain/engine/turn/scoring-policy.ts), [`IPieceSource`](src/domain/engine/random/piece-source.ts), [`IProgressModel`](src/domain/progress/progress-model.ts), [`GridTopology`](src/domain/engine/geometry/grid-topology.ts)                                                                                                                                                                                                                                                                                                                                                                                        |
| Abstract Factory | `IVariantFactory` and one factory per variant; `GeometryFactory<TCoord>` with `HexGeometry`, `SquareGeometry` and `TriangleGeometry` | Mandatory (§3.3). One coherent family per variant; the geometry family absorbs the square, triangle and 3D rows (D4, D11).                                                                                                                                                                                                                                                             | Extensibility, correctness | [View 5](docs/architecture/classes.md#view-5-wiring-a-variant), [view 6](docs/architecture/classes.md#view-6-geometry-and-board); code: [`IVariantFactory`](src/domain/engine/factory/variant-factory.ts), [`LinesFactory`](src/domain/variants/hexa-lines/lines-factory.ts), [`FitFactory`](src/domain/variants/hexa-fit/fit-factory.ts), [`SortFactory`](src/domain/variants/hexa-sort/sort-factory.ts), [`MergeFactory`](src/domain/variants/hexa-merge/merge-factory.ts), [`GeometryFactory`](src/domain/engine/geometry/geometry-factory.ts), [`HexGeometry`](src/domain/engine/geometry/hex-geometry.ts), [`SquareGeometry`](src/domain/engine/geometry/square-geometry.ts), [`TriangleGeometry`](src/domain/engine/geometry/triangle-geometry.ts) |
| Template Method  | `BaseGameRules.playTurn()`                                                                                                           | The turn skeleton of §3.1, in an abstract base class as §3.3 describes it (D13).                                                                                                                                                                                                                                                                                                       | Correctness                | [View 7](docs/architecture/classes.md#view-7-the-rules-template); code: [`BaseGameRules.playTurn()`](src/domain/engine/turn/rules.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| State            | `GamePhase` and its five phases                                                                                                      | The game lifecycle (§3.3, D2). The menu is navigation in the presentation layer, so no `MenuState` exists (D14).                                                                                                                                                                                                                                                                       | Correctness                | [View 1](docs/architecture/classes.md#view-1-the-turn); code: [`GamePhase`](src/domain/engine/turn/game-phase.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Command          | `MoveCommand`, `UndoableCommand`, `ReversibleGame`, `MoveHistory`, `RedoableHistory`                                                 | Each move is an object: `execute()` plays it, and `undo()` and `redo()` give its photos back (§3.3, §5.1.8). Undo is unlimited with redo in Fit and one move in Merge. Lines and Sort keep no command.                                                                                                                                                                                 | Correctness                | [View 3](docs/architecture/classes.md#view-3-undo-and-redo); code: [`MoveCommand`](src/domain/engine/turn/move-command.ts), [`MoveHistory`](src/domain/engine/history/move-history.ts), [`RedoableHistory`](src/domain/engine/history/redoable-history.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Memento          | `MoveCommand.photos`, `BoardSnapshot`                                                                                                | A merge loses data, so undo keeps the whole previous state. `GameEngine` is the originator, the photo of the state the memento, `MoveHistory` the caretaker (D18).                                                                                                                                                                                                                     | Correctness                | [View 3](docs/architecture/classes.md#view-3-undo-and-redo); code: [`MoveCommand`](src/domain/engine/turn/move-command.ts), [`BoardSnapshot`](src/domain/engine/board/board-state.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Prototype        | `Cloneable`: `Board`, `BoardState`, `RandomSource`                                                                                   | The engine plays each turn on a clone of the state and its board, and each photo holds a clone of the board (§3.3). Pieces never change: states and photos share them, with no clones. A piece source is immutable: `SeededPieceSource` clones only its `RandomSource` (decision 51).                                                                                                  | Safety                     | [View 2](docs/architecture/classes.md#view-2-board-and-pieces), [view 4](docs/architecture/classes.md#view-4-piece-sources-scoring-and-progress); code: [`Cloneable`](src/domain/engine/cloneable.ts), [`Board`](src/domain/engine/board/board.ts), [`BoardState`](src/domain/engine/board/board-state.ts), [`RandomSource`](src/domain/engine/random/random-source.ts)                                                                                                                                                                                                                                                                                                                                                                                  |
| Composite        | `ShapeNode`, `CellNode`, `ShapeGroup`                                                                                                | Pieces made of cells. The tree has one level today: each piece and each Fit figure is a flat group of cells (decision 36 of the class diagram), and no region type exists (piece shape row of §8). Only the shapes: Fit stars are data (D20).                                                                                                                                          | Extensibility              | [View 2](docs/architecture/classes.md#view-2-board-and-pieces); code: [`ShapeNode`](src/domain/engine/geometry/shape-node.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Iterator         | `Board.line()`, `ring()`, `neighborhood()`; `IPieceSource`; `IGameRules.validMoves()`                                                | Traversal by axis, ring and neighbors (§3.1). The rules use `line()` and `neighborhood()`; no code of `src/` calls `Board.ring()` today. The piece sequence, finite or endless (D16). The lazy list of valid moves (D17).                                                                                                                                                              | Extensibility, correctness | [View 2](docs/architecture/classes.md#view-2-board-and-pieces), [view 4](docs/architecture/classes.md#view-4-piece-sources-scoring-and-progress), [view 7](docs/architecture/classes.md#view-7-the-rules-template); code: [`IPieceSource`](src/domain/engine/random/piece-source.ts), [`IGameRules.validMoves()`](src/domain/engine/turn/rules.ts)                                                                                                                                                                                                                                                                                                                                                                                                       |
| Decorator        | `ScoringDecorator`, `ComboMultiplierDecorator`; `TimedRulesDecorator`; `UseCaseAspect` and its two aspects                           | The Lines combo and streak (§1.1) and the scoring row of §8. Fit stars use time (§1.2, D14). The aspects of §3.5 (A2).                                                                                                                                                                                                                                                                 | Extensibility              | [View 4](docs/architecture/classes.md#view-4-piece-sources-scoring-and-progress), [view 3.1](docs/architecture/classes.md#view-31-the-use-case-contract-and-its-aspects); code: [`ScoringDecorator`](src/domain/engine/turn/scoring-decorator.ts), [`ComboMultiplierDecorator`](src/domain/variants/hexa-lines/combo-multiplier-decorator.ts), [`TimedRulesDecorator`](src/domain/engine/turn/timed-rules-decorator.ts), [`UseCaseAspect`](src/application/aspects/use-case-aspect.ts), [`LoggingAspect`](src/application/aspects/logging-aspect.ts), [`SessionAspect`](src/application/aspects/session-aspect.ts)                                                                                                                                       |
| Builder          | `ILevelBuilder`, `FitLevelBuilder`, `SortLevelBuilder`; `BoardBuilder`                                                               | Levels of parts from configuration files, built step by step (§3.3, §5.1.5), with the Fit check of A5. Two construction paths for the board (D9).                                                                                                                                                                                                                                      | Correctness                | [View 5](docs/architecture/classes.md#view-5-wiring-a-variant), [view 6](docs/architecture/classes.md#view-6-geometry-and-board); code: [`ILevelBuilder`](src/domain/progress/level-builder.ts), [`FitLevelBuilder`](src/domain/variants/hexa-fit/fit-level-builder.ts), [`SortLevelBuilder`](src/domain/variants/hexa-sort/sort-level-builder.ts), [`BoardBuilder`](src/domain/engine/board/board-builder.ts)                                                                                                                                                                                                                                                                                                                                           |
| Observer         | `GameEventPublisher`, a port of layer 2, and the `GameEvent` classes; `GameEventBus` in layer 3                                      | The parts that react to a game stay apart from the engine (§3.3). Two listeners are live: `AchievementCounterListener` counts the events of a move and drops `GameEnded`, and `AudioManager` plays the sound of `GameEnded`, and the sounds of a move come from the cues of its animation steps (#50, #699). The score comes from `IScoringPolicy`, and the screens read `MoveResult`. | Extensibility              | [View 4.3](docs/architecture/classes.md#view-43-game-events-and-sound); code: [`GameEventPublisher`](src/application/ports/game-event-publisher.ts), [`GameEvent`](src/domain/engine/events/game-events.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Adapter          | `LocalProgressRepository` and the other local repositories; the HTTP repositories and gateways; the drivers                          | A new database or backend means a new adapter, and the use cases do not change (§3.3, §3.4).                                                                                                                                                                                                                                                                                           | Tests                      | [View 4.2](docs/architecture/classes.md#view-42-repositories); code: [`LocalProgressRepository`](src/adapters/local-progress-repository.ts), [`BundledLevelRepository`](src/adapters/bundled-level-repository.ts), [`DeviceKeyValueStore`](src/infrastructure/device-key-value-store.ts), [`ApiLevelRepository`](src/adapters/api/api-level-repository.ts), [`ApiProgressGateway`](src/adapters/api/api-progress-gateway.ts)                                                                                                                                                                                                                                                                                                                             |
| Facade           | `GameEngine`, the one entry of a game; `AudioManager` (#50)                                                                          | Code outside a game changes it only through `start()`, `tryPlay()`, `undo()`, `redo()`, `replay()`, `goOnFrom()`, `pause()`, `resume()` and `takeEvents()` (§3.3; decision 26 says when each runs). `AudioManager` puts effects and music behind one mute (§3.3, §5.1.10).                                                                                                             | Simplicity                 | [View 1](docs/architecture/classes.md#view-1-the-turn), [View 4.3](docs/architecture/classes.md#view-43-game-events-and-sound); code: [`GameEngine`](src/domain/engine/turn/game-engine.ts); [`AudioManager`](src/infrastructure/sound/audio-manager.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Singleton        | `SessionManager`, created once by `CompositionRoot`; `AudioManager` (#50) the same way                                               | §3.3 allows single-scope dependency injection in place of a classic Singleton. No class has a static `instance()` (D12).                                                                                                                                                                                                                                                               | Tests                      | [View 4.4](docs/architecture/classes.md#view-44-wiring); code: [`SessionManager`](src/adapters/session-manager.ts), [`CompositionRoot`](src/infrastructure/composition-root.ts); [`AudioManager`](src/infrastructure/sound/audio-manager.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

Notes on the decided design:

- **Iterator in two more places.** `IPieceSource<TPiece>` is a Strategy and an Iterator: it has `hasNext()`, `nextPiece()`, `afterDraw()` and `[Symbol.iterator]()`, so a caller reads pieces with `for...of`. `SeededPieceSource` never ends, and `FixedListPieceSource` ends after its last piece (decision 32). A source is immutable: `nextPiece()` gives the next piece, `afterDraw()` gives the source after that piece, and no operation changes the source, so a second `for...of` gives the same pieces (decision 51). A variant state holds its source and keeps the source of `afterDraw()` in its place after a draw. The state, its photo and its copy share the source with no `clone()`, so the rollback of a turn covers the source ([decision 31](docs/architecture/classes.md#decisions-to-check-with-the-team)). `IGameRules.validMoves(state): Iterable<TMove>` yields one valid move at a time (decision 33).
- **Memento inside Command.** Memento is not one of the fourteen patterns of §3.3, so the class diagram names it inside the Command row (decision 34). `MoveHistory` keeps the commands and never reads the state inside them.

### Scoring

The scoring is one Strategy of the table above. Each variant gives the engine one `IScoringPolicy` (APP-FR-06). After each accepted turn, the engine adds the points of the policy to the game score. The points and the score are [`Score`](src/domain/shared/score.ts) values: a safe integer of 0 or more, as in the backend. A policy that gives any other number throws a `RangeError`, and the turn is not saved. Each policy reads only the facts of the turn in the new state, so it keeps no game data (decision 26). Each constant below is a named constant of its file, so a new value is a one-line change. A count of the game keeps its points per unit private to its own file and gives its points as a `Score` (#232).

> **Accepted on 2026-11-06 (D22).** Every value and formula in this section is the accepted rule of [#59](https://github.com/Hexablock-Suite/hexablock-app/issues/59). The team accepted the proposal of that issue as it stands for Lines, Merge and Fit, and added stars by moves to Sort. The Fit move count of [#60](https://github.com/Hexablock-Suite/hexablock-app/issues/60) is decided too: see «Hexa Fit» below. The team closed DS-4 on 2026-11-06 ([hexablock-api#24](https://github.com/Hexablock-Suite/hexablock-api/issues/24)): the best result of a level has more stars, then fewer moves, then less time, and a full tie keeps the stored result. The backend keeps that best result per level, and the same order ranks the per-level leaderboard of Fit and Sort.

#### Hexa Lines

A placement scores its placed cells and a bonus for each line that it clears. The bonus grows with the combo and the streak (statement §1.1).

- Base: [`LinesScoring`](src/domain/variants/hexa-lines/lines-scoring.ts) adds the points of the placed cells and the line bonus. [`CellCount`](src/domain/variants/hexa-lines/cell-count.ts) gives `POINTS_PER_CELL` = 1 per placed cell, and [`LineCount`](src/domain/variants/hexa-lines/line-count.ts) gives `POINTS_PER_LINE` = 10 per cleared line.
- Multiplier: [`ComboMultiplierDecorator`](src/domain/variants/hexa-lines/combo-multiplier-decorator.ts) wraps the base and multiplies the line bonus by the [`ComboFactor`](src/domain/variants/hexa-lines/combo-factor.ts) `lines + streak - 1`: [`Streak.comboFactor()`](src/domain/variants/hexa-lines/streak.ts) builds the factor from the lines, and `LineCount.comboBonus()` adds the line bonus `factor - 1` more times (#427). The cell points keep factor 1.
- Formula: `cells × 1 + lines × 10 × (lines + streak - 1)`. The streak counts the current placement, so the first clearing placement has streak 1. A placement that clears no line has no bonus.
- Examples from [`lines-business-rules.test.ts`](test/application/lines-business-rules.test.ts): one cell that clears one line with streak 1 gives `1 + 10 × 1 × 1` = 11. One cell that clears two lines in one placement gives `1 + 10 × 2 × 2` = 41. A second clearing placement in a row (streak 2, one line) gives `1 + 10 × 1 × 2` = 21.

#### Hexa Merge

A slide scores the sum of the values that its merges make (statement §1.4).

- Policy: [`MergeScoring`](src/domain/variants/hexa-merge/merge-scoring.ts) adds the values of the tiles that `mergedTiles()` of the photo after the turn gives (`MergeSnapshot`). The policy has no constant.
- The new tile of the turn adds nothing, and a slide that merges no tile gives 0.
- Example from [`merge-business-rules.test.ts`](test/application/merge-business-rules.test.ts): one slide makes a 16 from two tiles of 8 and a 4 from two tiles of 2, so it gives `16 + 4` = 20.

#### Hexa Sort

A turn scores each tile of every stack that it clears. Statement §1.3 defines no points. A won level also gets stars by moves.

- Policy: [`SortScoring`](src/domain/variants/hexa-sort/sort-scoring.ts) adds the points of each cleared stack. Its [`TileCount`](src/domain/variants/hexa-sort/tile-count.ts) gives `SORT_POINTS_PER_TILE` = 10 per tile.
- Formula: `cleared tiles × 10`. A turn that clears no stack gives 0.
- Example from [`sort-points.test.ts`](test/domain/variants/hexa-sort/sort-points.test.ts): a turn clears one stack of 11 tiles (one blue below ten reds), so it gives `11 × 10` = 110.
- Stars: [`starsOf(play, thresholds)`](src/domain/progress/star-count.ts) counts the stars of a won level, for Sort and for Fit (#424). A Sort star needs `moves <= maxMoves`. The level file holds one `maxMoves` threshold per star. [`SortLevelBuilder`](src/domain/variants/hexa-sort/sort-level-builder.ts) gives them to the [`SortLevel`](src/domain/variants/hexa-sort/sort-level.ts), which counts the stars of a play with `starsFor(moves)` ([#167](https://github.com/Hexablock-Suite/hexablock-app/issues/167)), and the caller counts the moves. A Sort star counts no time, so `starsFor()` takes none, although a Sort game has a `LevelTimer` and its saved result keeps the time (#46). The stars are cumulative: star N needs star N-1, so the count stops at the first threshold that the play misses. The play is a [`SortPlay`](src/domain/variants/hexa-sort/sort-stars.ts), each threshold is a `SortStarThreshold` whose `isMetBy(play)` tells whether the play meets it, and the result is a [`Stars`](src/domain/progress/stars.ts) value (decision 42). The moves are a [`Moves`](src/domain/shared/moves.ts) value: a move count that is not a whole number of 0 or more throws a `RangeError`.
- Example: with a first star of 10 moves and a second star of 20 moves, a play of 15 moves gets no star, because it misses the first star.

#### Hexa Fit

Fit grades a won level with stars by moves and time, not with points (statement §1.2).

- Policy: [`FitScoring`](src/domain/variants/hexa-fit/fit-scoring.ts) gives `FIT_POINTS_PER_TURN` = 0 on every turn, a `Score` (#232).
- Stars: `starsOf(play, thresholds)` counts the stars of a won level by moves and time, with the play and the thresholds of [`fit-stars.ts`](src/domain/variants/hexa-fit/fit-stars.ts) (#424): a star needs both `moves <= maxMoves` and `elapsedMs <= maxElapsedMs`. The level file holds the thresholds, and each [`FitLevel`](src/domain/variants/hexa-fit/fit-level.ts) keeps them and counts the stars of a play with `starsFor(moves, elapsedMs)` ([#166](https://github.com/Hexablock-Suite/hexablock-app/issues/166)). The stars are cumulative: star N needs star N-1, so the count stops at the first threshold that the play misses. The play is a `FitPlay`, each threshold is a `FitStarThreshold` whose `isMetBy(play)` tells whether the play meets it, and the result is a `Stars` value (decision 42). The moves are a `Moves` value and the time is an [`ElapsedTime`](src/domain/shared/elapsed-time.ts) value: a move count or a time in milliseconds that is not a whole number of 0 or more throws a `RangeError`.
- Moves ([#60](https://github.com/Hexablock-Suite/hexablock-app/issues/60)): every accepted place, rotate and remove counts one move, and a rejected move counts nothing. [`FitState.moves`](src/domain/variants/hexa-fit/fit-state.ts) holds the count as a `Moves` value, so undo restores the count before the move. The `RedoableHistory` of Hexa Fit undoes each move and redoes it (#178).
- Example: with one star of 10 moves and 60 000 ms, a play of 10 moves and 60 000 ms gets the star. A play of 10 moves and 60 001 ms gets no star, because only the moves meet the threshold.

### Code fragments

One fragment for each row of the table, as statement §3.3 asks. Each fragment is a run of whole lines of one file of `src/`, so a comment inside it can name more than the lines show, and a fragment that starts a class can stop before the class ends. `test/docs/pattern-fragments.test.ts` fails when a fragment differs from its file, or when a row has no fragment.

#### Strategy

`GameEngine` depends only on `IGameRules`. Each variant factory gives its own rules through `createRules()`. From [`rules.ts`](src/domain/engine/turn/rules.ts):

```ts
export interface IGameRules<TMove, TState> {
  // The valid moves, one at a time, as a lazy sequence (classes.md decision 33).
  validMoves(state: TState): Iterable<TMove>;
  playTurn(state: TState, move: TMove): Resolution;
  // Whether `playTurn()` would accept `move` on `state`. It changes neither the state nor a clock.
  accepts(state: TState, move: TMove): boolean;
  // The spaces that `playTurn()` would clear for `move` on `state`, each one once. It is empty for
  // a move that the rules reject, and for a variant that marks no cleared space in its preview.
  // It changes no clock. It can change `state`, so the caller gives a copy.
  spacesClearedBy(state: TState, move: TMove): readonly SpaceOf<TState>[];
}
```

#### Abstract Factory

One interface creates the whole family of a game. `LinesFactory`, `FitFactory`, `SortFactory` and `MergeFactory` implement it. From [`variant-factory.ts`](src/domain/engine/factory/variant-factory.ts):

```ts
export interface IVariantFactory<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
  TPiece = Piece<TCell, TCoord>,
> {
  isFor(gameId: GameId): boolean;
  createRules(): IGameRules<TMove, TState>;
  createTimer(matchId: MatchId): LevelTimer | undefined;
  createScoring(): IScoringPolicy<TState>;
  createPieceSource(draw: RandomDraw): IPieceSource<TPiece> | undefined;
  createBoard(boardId: BoardId): Board<TCell, TCoord>;
  createInitialState(
    matchId: MatchId,
    stateId: GameStateId,
    boardId: BoardId,
    draw: RandomDraw,
  ): TState;
  createHistory(): IUndoable | undefined;
  createProgressModel(): IProgressModel;
}
```

#### Template Method

`playTurn()` fixes the order of the turn: validate, apply, resolve and evaluate. Each variant rules class writes those four steps. From [`rules.ts`](src/domain/engine/turn/rules.ts):

```ts
export abstract class BaseGameRules<TMove, TState> implements IGameRules<TMove, TState> {
  playTurn(state: TState, move: TMove): Resolution {
    if (!this.isValid(state, move)) return Resolution.rejected();
    const next = this.apply(state, move);
    const resolution = this.resolve(next);
    // A move that `resolve()` rejects ends no game, so `evaluate()` does not run.
    if (!resolution.wasAccepted()) return resolution;
    return resolution.evaluated(this.evaluate(next));
  }
```

#### State

Each phase is a class. A paused game refuses every move and undo through the methods that it inherits from `RefusingPhase`, and `resume()` leads back to the playing phase. From [`game-phase.ts`](src/domain/engine/turn/game-phase.ts):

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

#### Command

Each move of the four games is one command. `execute()` plays the move, and the command keeps the photos of the state before and after it. The five roles of the pattern:

- **Command:** `UndoableCommand`, the interface that the history knows, with `undo()` and `redo()`.
- **Concrete command:** `MoveCommand`, which also has `execute()`.
- **Receiver:** `GameEngine`, through a private object of the interface `ReversibleGame`.
- **Invoker:** `GameEngine.tryPlay()` for `execute()`, and `MoveHistory` or `RedoableHistory` for `undo()` and `redo()`.
- **Client:** `GameEngine.tryPlay()`, which creates the command before the turn.

The class differs from the plain card of the pattern in two points. A redo restores the photo after the move and does not execute the move again: a second execution would record the events of the move again, so an achievement could count twice, and it would add a second `PlayedMove` to the saved actions. The interface has no `execute()`, because the engine executes a command before the history gets it. From [`move-command.ts`](src/domain/engine/turn/move-command.ts):

```ts
export class MoveCommand<TMove, TMemento> implements UndoableCommand {
  private photos: { before: TMemento; after: TMemento } | undefined;

  constructor(
    private readonly move: TMove,
    private readonly game: ReversibleGame<TMove, TMemento>,
  ) {}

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

  // A command has no photos before `execute()`, after a rejected move and after a turn that throws.
  private keptPhotos(): { before: TMemento; after: TMemento } {
    if (this.photos === undefined) {
      throw new RangeError('The command has played no move, so it has no photo to give back.');
    }
    return this.photos;
  }
}
```

#### Memento

The photo keeps its fields private. A state asks `isPhotoOf()` before it takes a photo back. From [`board-state.ts`](src/domain/engine/board/board-state.ts):

```ts
export abstract class BoardSnapshot<TCell, TCoord, TAxis extends GridAxis = GridAxis> {
  protected constructor(
    private readonly stateId: GameStateId,
    private readonly matchId: MatchId,
    private readonly board: ReadonlyBoard<TCell, TCoord, TAxis>,
    private readonly score: Score,
  ) {}

  // True when this is a photo of the state `state`. A state asks it before it takes a photo back.
  isPhotoOf(state: GameStateId): boolean {
    return this.stateId.equals(state);
  }
```

#### Prototype

`Board.clone()` builds a new board and clones each space, so a change to the copy leaves the original as it was. The two boards share the cell values. From [`board.ts`](src/domain/engine/board/board.ts):

```ts
  clone(): Board<TCell, TCoord, TAxis> {
    const copy = new Board<TCell, TCoord, TAxis>(this.identity, this.shape, this.topology);
    for (const [key, space] of this.content.entries()) copy.content.set(key, space.clone());
    return copy;
  }
```

#### Composite

A `ShapeGroup` is a `ShapeNode` that holds `ShapeNode` children. It answers `cells()` through its children, as every operation of the group does. From [`shape-node.ts`](src/domain/engine/geometry/shape-node.ts):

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

  // The sum of the areas of the children. A group holds at least one child.
  area(): Area {
    return this.children.map((child) => child.area()).reduce((sum, area) => sum.plus(area));
  }
```

#### Iterator

A caller walks a line, a ring or the neighbors of a cell. The board gives only coordinates inside its shape and shows no field. From [`board.ts`](src/domain/engine/board/board.ts):

```ts
  // A line through a coordinate outside the shape is empty.
  *line(axis: TAxis, through: TCoord): Iterable<TCoord> {
    if (!this.contains(through)) return;
    yield* this.topology.line(axis, through, (c) => this.contains(c));
  }

  *ring(center: TCoord, radius: Radius): Iterable<TCoord> {
    for (const c of this.topology.ring(center, radius)) {
      if (this.contains(c)) yield c;
    }
  }

  *neighborhood(c: TCoord): Iterable<TCoord> {
    for (const n of this.topology.neighbors(c)) {
      if (this.contains(n)) yield n;
    }
  }
```

#### Decorator

`TimedRulesDecorator` implements `IGameRules`, wraps another `IGameRules` and times the game around its turns. From [`timed-rules-decorator.ts`](src/domain/engine/turn/timed-rules-decorator.ts):

```ts
export class TimedRulesDecorator<TMove, TState> implements IGameRules<TMove, TState> {
  constructor(
    private readonly inner: IGameRules<TMove, TState>,
    private readonly timer: LevelTimer,
  ) {}

  validMoves(state: TState): Iterable<TMove> {
    return this.inner.validMoves(state);
  }

  accepts(state: TState, move: TMove): boolean {
    return this.inner.accepts(state, move);
  }

  spacesClearedBy(state: TState, move: TMove): readonly SpaceOf<TState>[] {
    return this.inner.spacesClearedBy(state, move);
  }

  playTurn(state: TState, move: TMove): Resolution {
    const resolution = this.inner.playTurn(state, move);
    if (!resolution.wasAccepted()) return resolution;
    this.timer.start();
    if (resolution.endsTheGame()) this.timer.stop();
    return resolution;
  }
}
```

#### Builder

Each step returns the builder, and only `build()` returns the level. `FitLevelBuilder` and `SortLevelBuilder` implement it, and each one adds a typed step for each part of its level, such as `withFigure()` (#525). From [`level-builder.ts`](src/domain/progress/level-builder.ts):

```ts
export interface ILevelBuilder<TLevel> {
  withTopology(topology: TopologyId): ILevelBuilder<TLevel>;
  build(): TLevel;
}
```

#### Observer

`GameEventBus` gives each event to every subscribed listener. A listener that throws does not stop the others. From [`game-event-bus.ts`](src/adapters/game-event-bus.ts):

```ts
  publish(event: GameEvent): void {
    const listeners = [...this.listeners];
    const failures: unknown[] = [];
    for (const listener of listeners) {
      try {
        listener.onEvent(event);
      } catch (failure) {
        failures.push(failure);
      }
    }
    if (failures.length > 0) {
      throw new Error(`${failures.length} of ${listeners.length} listeners refused the event.`, {
        cause: failures,
      });
    }
  }
```

#### Adapter

`ApiProgressGateway` puts the `ProgressGateway` port of the use cases over the `ProgressApi` transport, and `ApiDtoMapper` turns one shape into the other. From [`api-progress-gateway.ts`](src/adapters/api/api-progress-gateway.ts):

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

#### Facade

One call on `GameEngine` changes the phase and the timer, and the caller sees neither part. `AudioManager` (#50) is the other Facade: one `setMuted()` silences the effects and the music. From [`game-engine.ts`](src/domain/engine/turn/game-engine.ts):

```ts
  // A pause stops the clock of a timed game (classes.md decision 19, issue #428).
  // The timer ignores a pause before the first turn and after the end.
  pause(): void {
    this.started();
    this.current = this.current.pause();
    this.timer?.pause();
  }

  // A resume starts the clock again. The timer ignores it when the game has no pause.
  resume(): void {
    this.current = this.current.resume();
    this.timer?.resume();
  }
```

#### Singleton

The composition root creates one `SessionManager` and injects it, here into `LocalProgressRepository`. This is the single-scope injection that §3.3 allows in place of a classic Singleton. From [`composition-root.ts`](src/infrastructure/composition-root.ts):

<!-- prettier-ignore -->
```ts
    const sessions =
      drivers.secrets === undefined ? undefined : new SessionManager(drivers.secrets);
    const local =
      drivers.store === undefined
        ? undefined
        : new LocalProgressRepository(drivers.store, sessions, drivers.logger);
```

### Considered and not used

- **Visitor.** D3 allows a Visitor only inside the shape Composite, where the node types are closed and the operations grow. `ShapeNode` declares each operation, and no class implements a Visitor. A Visitor over the variants would make every new variant edit every visitor, which breaks the extensibility test of APP-NFR-06 (decision 35).
- **Mediator.** `GameEventBus` is an Observer: it implements `GameEventPublisher` and sends each event to its listeners. It does not coordinate classes that call each other, so the design does not claim Mediator (decision 35).
- **An Entity Component System.** An Entity Component System splits each game object into components of plain data and systems that run over them. It serves games with many objects that need speed (Sander Mertens, «Entity Component System FAQ», `SanderMertens/ecs-faq` on GitHub). A board of a few dozen cells needs neither. Components of plain data also break rule R-domain-private-fields of [AGENTS.md](AGENTS.md): every attribute of a class of `src/domain/` is private (decision 70).
- **The boardgame.io framework.** boardgame.io is «an engine for creating turn-based games using JavaScript». It keeps the game state and runs the turns and the phases, and it brings its own server, lobby and storage. The engine of layer 1 would then depend on a package, which APP-NFR-10 and rule R-domain-imports forbid, and the backend is `hexablock-api`. The app keeps its own engine, with the turn-based patterns of [Game architecture](docs/architecture/layers.md#game-architecture) (decision 70).
- **Composites for end conditions and star rules.** No source declares a variation there. Fit stars are data: two thresholds per star, a move count and a time, in each level file (decision 36). Sort stars are data too: one move count per star (D22).

## SOLID Principles

Each principle has one example from the code, with a link to its source file. The design decisions behind them are in [classes.md](docs/architecture/classes.md#decisions-to-check-with-the-team). Each principle shows one fragment, a run of whole lines of its linked file.

- **Single responsibility.** `LoggingAspect` only logs each call of a use case through the `Logger` port, so `StartGame` and `ApplyMove` hold no code that logs a call ([logging-aspect.ts](src/application/aspects/logging-aspect.ts)). `LoggingAspect` is the only writer of the log for a use case: `ApplyMove` takes no `Logger`, and it returns a publisher failure in its result, which the aspect writes in its one entry (#342). A failed save of the counters reaches the log through the `LoggingAspect` of `CountMoveEvent`, so no listener writes the log (#384, #557).

From [`logging-aspect.ts`](src/application/aspects/logging-aspect.ts):

```ts
  protected override async around(request: TRequest): Promise<Result<TResponse>> {
    const started = this.clock?.now();
    const result = await super.around(request);
    try {
      const elapsedMs = started === undefined ? undefined : this.clock?.now().elapsedSince(started);
      this.logger.log(logEntryOf(this.name, result, elapsedMs));
    } catch {
      // The use case already ran. A failed log entry does not rewrite its result.
    }
    return result;
  }
```

- **Open/closed.** A new variant adds a class that implements `IVariantFactory` and declares its own open `GameId`, and no engine file changes ([variant-factory.ts](src/domain/engine/factory/variant-factory.ts)). `ComboMultiplierDecorator` adds the combo bonus around `LinesScoring` and does not change it.

From [`variant-factory.ts`](src/domain/engine/factory/variant-factory.ts):

```ts
  isFor(gameId: GameId): boolean;
  createRules(): IGameRules<TMove, TState>;
  createTimer(matchId: MatchId): LevelTimer | undefined;
  createScoring(): IScoringPolicy<TState>;
  createPieceSource(draw: RandomDraw): IPieceSource<TPiece> | undefined;
  createBoard(boardId: BoardId): Board<TCell, TCoord>;
  createInitialState(
    matchId: MatchId,
    stateId: GameStateId,
    boardId: BoardId,
    draw: RandomDraw,
  ): TState;
  createHistory(): IUndoable | undefined;
  createProgressModel(): IProgressModel;
```

- **Liskov substitution.** `GameEngine` takes any `IGameRules`, and `LinesRules`, `FitRules`, `SortRules` and `MergeRules` all extend `BaseGameRules`, which fixes the order of the turn ([rules.ts](src/domain/engine/turn/rules.ts)). The engine never branches on the game id: no `if`, `switch`, ternary, `&&`, `||`, `??` or table lookup reads it, and the gate `test/gates/engine-game-id-gate.test.ts` checks it (rule R-engine-no-game-id in `AGENTS.md`, APP-NFR-08).

From [`rules.ts`](src/domain/engine/turn/rules.ts):

```ts
export abstract class BaseGameRules<TMove, TState> implements IGameRules<TMove, TState> {
  playTurn(state: TState, move: TMove): Resolution {
    if (!this.isValid(state, move)) return Resolution.rejected();
    const next = this.apply(state, move);
    const resolution = this.resolve(next);
    // A move that `resolve()` rejects ends no game, so `evaluate()` does not run.
    if (!resolution.wasAccepted()) return resolution;
    return resolution.evaluated(this.evaluate(next));
  }
```

- **Interface segregation.** `IRandomSeeded` is separate from `IPieceSource`: `SeededPieceSource` implements both, and the finite `FixedListPieceSource` of Hexa Fit implements only `IPieceSource`, so it declares no seed ([piece-source.ts](src/domain/engine/random/piece-source.ts)). `IUndoable` and `IRedoable` stay apart too: Hexa Merge undoes and never redoes, and `GameEngine` depends on `IUndoable`, not on `MoveHistory` ([undo-capabilities.ts](src/domain/engine/history/undo-capabilities.ts)).

From [`piece-source.ts`](src/domain/engine/random/piece-source.ts):

```ts
export interface IPieceSource<TPiece> extends Iterable<TPiece> {
  hasNext(): boolean;
  nextPiece(): TPiece;
  afterDraw(): IPieceSource<TPiece>;
  [Symbol.iterator](): Iterator<TPiece>;
}
```

- **Dependency inversion.** `StartGame` depends on the `GameFactories` and `GameRepository` ports and never names a variant ([start-game.ts](src/application/game/start-game.ts)). `LevelGameFactories` of layer 3 implements `GameFactories` and names no variant ([level-game-factories.ts](src/adapters/level-game-factories.ts)): the level function of each variant lives in its variant folder, such as [fit-level-variant.ts](src/domain/variants/hexa-fit/fit-level-variant.ts) (#407). `GameFactory` depends on the interfaces `IVariantFactory` and `MatchIdGenerator`, and the composition root injects the factory of the chosen game ([game-factory.ts](src/domain/engine/factory/game-factory.ts)). `ApplyMove` depends on the ports `GameRepository` and `GameEventPublisher` ([apply-move.ts](src/application/game/apply-move.ts)). `FitFactory` depends on the interface `Clock` for the time of its timer, and it builds the id of the timer from the `MatchId` ([fit-factory.ts](src/domain/variants/hexa-fit/fit-factory.ts)).

From [`start-game.ts`](src/application/game/start-game.ts):

```ts
  constructor(
    private readonly factories: GameFactories<TCell, TCoord, TMove, TState>,
    private readonly games: GameRepository<TCell, TCoord, TMove, TState>,
    private readonly levels: LevelRepository,
    private readonly progress: ProgressRepository | undefined,
    private readonly gameId: GameId,
    private readonly figure: TopologyId,
  ) {}
```

## AOP

The cross-cutting concerns of §3.5 are our own decorators over the generic use case, not a library interceptor (A2). They live in layer 2, `src/application/`.

- Every use case implements one generic input port, `UseCase<TRequest, TResponse>`, whose `execute(request)` returns `Promise<Result<TResponse>>` (decisions 9 and 28).
- The abstract `UseCaseAspect` implements `UseCase` and keeps the inner `UseCase` it wraps. Each aspect extends it and puts its concern in `around()`. `execute()` turns every exception, from the inner use case or from the aspect itself, into a failed `Result` with the code `unexpected-failure`, so no aspect throws to the presenter (#132):
  - `LoggingAspect` logs each call through the `Logger` port. It passes one `UseCaseLogEntry` with the use case name, the outcome, the duration of the call, the `UseCaseError` of a failure and the failed deliveries of a success, and formats no message (decision 37, #342). It reads the engine `Clock` before and after the inner call, and the entry carries the time between the two readings as an `ElapsedTime` (#343). There is no separate timing aspect. The adapter of layer 3 writes the text. An empty or blank name throws a `RangeError`. A logger that throws after the call does not change the result: the aspect drops that failure and returns the `Result` of the inner use case (decision 28).
  - `SessionAspect` requires a session and clears a session that the backend refuses (#481, decision 69). The app does not authorize: the backend checks the token. Before `GetGlobalLeaderboard` and `GetLevelLeaderboard` it requires a session, so a call with no session gives `sign-in-required` and calls no backend. For both boards and for `SyncProgress`, a `session-expired` result clears the session through the `SessionStore` port and keeps the owner of the progress. Each of these use cases still reads the session for its token, because its gateway needs it. `SyncProgress` with no session succeeds and sends nothing. `SaveProgress` and `ListLevels` need no session (D27 in `docs/REQUIREMENTS.md`).
- The composition root gives each use case its aspects in one place, `decorate(useCase, name)` (#323). `wrapInAspects()` builds the chain from the outside in, so the first aspect sees the call first and the result last. The aspect chain of each use case, from the outside in (decision 69, #344):
  - `GetGlobalLeaderboard` and `GetLevelLeaderboard`: `LoggingAspect` → `SessionAspect` with `required` → the use case. The global board reads `new LoggingAspect(new SessionAspect(getGlobalLeaderboard, sessions, 'required'), logger, 'GetGlobalLeaderboard', clock)`.
  - `SyncProgress`: `LoggingAspect` → `SessionAspect` with `optional` → the use case.
  - Every other use case: `LoggingAspect` → the use case.
- Why this order: the log sits outside the session check, so a call that the session rejects leaves one `failure` entry with the code `sign-in-required` and its duration (APP-NFR-11, decision of the product owner of 2026-11-23). With the session check outside, a rejected call would never reach the log. `SessionAspect` wraps the use case itself: it stops a call with no session before the use case and its backend run, and it sees the result of the use case first, so it clears a refused session before `LoggingAspect` writes the `session-expired` entry.

The use cases are generic, so one aspect covers the four variants, and the use case it wraps holds no line of the aspect's code (APP-NFR-11). An aspect never calls `Date.now`: it reads the time through `Clock` (rule R-domain-determinism). A new aspect extends `UseCaseAspect`. `UseCaseAspect`, `LoggingAspect` and `SessionAspect` are in [`src/application/aspects/`](src/application/aspects/), and the suite `test/application/logging-aspect.test.ts` wraps the use cases of the four variants with one `LoggingAspect`. `test/application/session-aspect.test.ts` covers `SessionAspect`. See [view 3.1](docs/architecture/classes.md#view-31-the-use-case-contract-and-its-aspects).

## Getting Started

Requirements: Node 26.13.1 (see `.node-version`), pnpm 11 (pinned in `package.json`), and Expo Go on a phone. The team uses [fnm](https://github.com/Schniz/fnm) to pick the Node version.

```bash
fnm use               # reads .node-version and switches to Node 26.13.1
corepack enable pnpm
pnpm install          # also installs the git hooks (prepare script)
pnpm start            # Expo dev server; scan the QR code with Expo Go
pnpm android          # open on an Android emulator or device
pnpm web              # open in the browser (dev server)
pnpm web:build        # export the web build to dist/ (one static page per route)
npx expo serve        # serve dist/ on a local address to open the export in a browser
```

The web build is a tool for the team, not a deliverable (#287): it shows the layout, the texts and the flow between the screens on any machine. It does not prove the phone. `app.json` sets `web.output` to `static`, so `pnpm web:build` writes one HTML page for each route at build time, and the browser hydrates it. Since #163 the provider of the root renders no route before it loaded the saved settings, so a page holds no screen: the browser draws the screen after the load. The Expo 58 docs offer `single`, `static` and `server`. `server` renders each page on a request and needs a server to host, and the team hosts none. `single` writes one page for the whole app. With `static` each route keeps its own page. Since #163 neither the export nor the dev server of `pnpm web` renders a screen before the browser does, so neither one shows a hydration defect of a screen such as #318. The game route lists its pages with `generateStaticParams()`, so a reload of a game screen finds its page. `dist/` is git-ignored. The web build has no account ([#466](https://github.com/Hexablock-Suite/hexablock-app/issues/466), decision 65 of [classes.md](docs/architecture/classes.md)): the browser has no secure storage for a session, and a token in `localStorage` is open to the scripts of the page. `CompositionRootProvider` gives the root no secure store on the web, so the account screen and the leaderboard screen show one text that says why, with no form and no sign-in button, and a game there still saves in the anonymous space. [docs/web/README.md](docs/web/README.md) holds the screenshots of each screen at a phone width and at a desktop width, what works on the web and what does not.

When `fnm use` does not take effect in the shell, run a command through `fnm exec --using=26.13.1`, for example `fnm exec --using=26.13.1 pnpm verify`.

The API client in `src/infrastructure/api/` uses types generated from the backend OpenAPI document. With [hexablock-api](https://github.com/Hexablock-Suite/hexablock-api) running, refresh them and commit the result:

```bash
pnpm api:generate     # reads $BACKEND_URL/docs-json (default http://localhost:3000)
```

The app signs up and signs in against the backend at the address of the build variable `EXPO_PUBLIC_API_URL` (#45). With no value it uses `http://localhost:3000`, and a value that is not an http or https URL makes the app fail when it starts, with an error that names the variable (#465). Expo writes the value into the bundle when it builds the app, so a phone needs an address that it can reach, such as the address of the computer in the local network:

```bash
EXPO_PUBLIC_API_URL=http://192.168.1.20:3000 pnpm start
```

To build the installable Android APK, push a version tag. The `Release APK` workflow runs `npx expo prebuild --platform android` and `./gradlew assembleRelease` on JDK 17, then attaches the APK to a GitHub Release. A manual run (Actions tab, `workflow_dispatch`) keeps the APK as a workflow artifact only. The APK is signed with the React Native debug keystore, so Android asks to allow installs from unknown sources. The notes of each release start with the install steps of [`.github/release-notes/install-apk.md`](.github/release-notes/install-apk.md), and the notes that GitHub generates follow them (#556).

The workflow sets `EXPO_PUBLIC_API_URL` to the published API, `https://hexablock-api-qb26.onrender.com`, as a literal value, and a step fails the build when the value is empty or does not start with `https://` (#550). The APK uses HTTPS only: it enables no clear text traffic and sets no network security config. The API runs on the free plan of Render, which puts a web service to sleep after 15 idle minutes, so the first request after that takes about one minute ([Render, free services](https://render.com/docs/free)); the client waits up to 90 s for each answer (#465). A few minutes before a demo, the team opens `https://hexablock-api-qb26.onrender.com/v1/health` and signs in once.

```bash
git tag v0.1.0 && git push origin v0.1.0
```

Each sprint of [docs/ROADMAP.md](docs/ROADMAP.md) closes with a `v0.N.0` tag, and the final delivery is `v1.0.0` (rule R-sprint-release). hexablock-api carries the same tags up to `v0.2.0` and has no `v0.4.0`; the section «Releases» of that file links the decision.

Check the git hooks with `pnpm exec vp hooks status`. When a global `core.hooksPath` blocks the install, run `GIT_CONFIG_GLOBAL=/dev/null pnpm exec vp hooks enable`.

## Running Tests

```bash
pnpm test             # Jest 30 with jest-expo: every project below
pnpm test:behavior    # project behavior: domain, application, adapters, infrastructure
pnpm test:gates       # project gates: the static checks and the document tests
pnpm lint             # Oxlint through Vite+
pnpm format:check     # Oxfmt through Vite+
pnpm typecheck        # tsc --noEmit
pnpm arch             # dependency-cruiser layer rules
pnpm pact:check       # fails when pnpm test rewrote a pact file that is not committed
pnpm verify           # lint, format:check, typecheck, test, pact:check, arch; the CI job verify adds pnpm exec expo export --platform android
```

`jest.config.js` splits the tests into three Jest projects by folder ([#493](https://github.com/Hexablock-Suite/hexablock-app/issues/493)). Each `test:*` script selects one project, and `pnpm test` runs all of them.

| Project    | Folders                                                                                                                                                                           | Files | Tests | Script               |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ----- | -------------------- |
| `behavior` | `test/domain/`, `test/application/`, `test/adapters/`, the files directly in `test/infrastructure/`                                                                               | 103   | 1530  | `pnpm test:behavior` |
| `gates`    | `test/gates/`, `test/docs/`                                                                                                                                                       | 17    | 118   | `pnpm test:gates`    |
| `contract` | `test/contract/` (plain Node, no script of its own; it runs with the other projects inside `pnpm test`, and the CI job `contract` runs the delivery checks below, not Jest tests) | 1     | 16    | none                 |

The counts of 2026-12-03 were from the tree of #582 with #583: 87 files and 817 tests of `behavior`, 9 files and 91 tests of `gates`, and 2 files and 17 tests of `contract`. The tree of `main` moved since then, and #528 deleted the live sync test of `contract`. Re-measured on 2026-12-09 on the tree of #528: each `test:*` script prints the count of its project, and `pnpm test` prints 1212 tests, none skipped (the deleted test was the one that skipped without a real backend). The two app projects hold 119 files and 1196 tests. #580 deleted the gate and document tests that no rule level asks for, #496 deleted the domain and application tests of inner parts, #581 deleted the adapter, driver and presenter tests that no rule level asks for, #582 deleted every interface test, and #583 deleted the retained tests of the rules that moved to a use case. Update the table when a change adds or deletes tests. Re-measured on 2026-12-10 on the tree of #568: `test:behavior` holds 108 files and 1112 tests; `test:gates` holds 13 files and 119 tests; `test/contract` holds 1 file and 16 tests; `pnpm test` passes 1247 tests with none skipped. Re-measured on 2026-12-11 on the tree of `main` at `2019590b` (#813): `test:behavior` holds 108 files and 1145 tests; `test:gates` holds 13 files and 119 tests; `test/contract` holds 1 file and 16 tests; `pnpm test` passes 1280 tests with none skipped. Re-measured on 2026-12-11 on the #637 Phase B worktree before S-002: `test:behavior` held 108 files and 1171 tests; `test:gates` held 13 files and 119 tests; `test/contract` held 1 file and 16 tests; `pnpm test` passed 1306 tests. After S-002 restored the combined two-failure case, `pnpm test` passed 1305 tests with none skipped; a subsequent `test:behavior` run measured 108 files and 1170 tests. Re-measured on 2026-12-11 on the tree of #566 merged with `main` after #821, #823, #824, #826 and #827: `test:behavior` holds 109 files and 1177 tests; `test:gates` holds 14 files and 120 tests; `test/contract` holds 1 file and 16 tests; `pnpm test` passes 1313 tests with none skipped. Re-measured on 2026-12-11 on the tree of #570: `test:behavior` holds 108 files and 1156 tests; `test:gates` holds 13 files and 119 tests; `test/contract` holds 1 file and 16 tests; `pnpm test` passes 1291 tests with none skipped. Re-measured on 2026-12-11 on the tree of #570 merged with `main` after #820, #822, #823, #824, #826 and #827: `test:behavior` holds 109 files and 1188 tests; `test:gates` holds 14 files and 120 tests; `test/contract` holds 1 file and 16 tests; `pnpm test` passes 1324 tests with none skipped. Re-measured on 2026-12-11 on the tree of #572 merged with `main` after #820, #821, #822, #823, #824, #826, #827 and #828: `test:behavior` holds 109 files and 1190 tests; `test:gates` holds 14 files and 120 tests; `test/contract` holds 1 file and 16 tests; `pnpm test` passes 1326 tests with none skipped. Re-measured on 2026-12-11 on the tree of #577 merged with `main` after #820, #821, #822, #823, #824, #826, #827, #828 and #829: `test:behavior` holds 109 files and 1191 tests; `test:gates` holds 14 files and 120 tests; `test/contract` holds 1 file and 16 tests; `pnpm test` passes 1327 tests with none skipped. Re-measured on 2026-12-11 on the tree of #639 merged with `main` after #829 and #830: `test:behavior` holds 109 files and 1191 tests; `test:gates` holds 14 files and 120 tests; `test/contract` holds 1 file and 16 tests; `pnpm test` passes 1327 tests with none skipped. Re-measured on 2026-12-11 on the tree of #811 merged with `main` after #820, #821, #822, #823, #824, #826, #827, #828, #829, #830 and #831: `test:behavior` holds 109 files and 1191 tests; `test:gates` holds 14 files and 120 tests; `test/contract` holds 1 file and 16 tests; `pnpm test` passes 1327 tests with none skipped. Re-measured on 2026-12-11 on the tree of #374 merged with `main` after #820, #821, #822, #823, #824, #826, #827, #828, #829, #830, #831 and #832: `test:behavior` holds 109 files and 1218 tests; `test:gates` holds 14 files and 120 tests; `test/contract` holds 1 file and 16 tests; `pnpm test` passes 1354 tests with none skipped. Re-measured on 2026-12-11 on the tree of #810 merged with the tree of #374: `test:behavior` holds 109 files and 1218 tests; `test:gates` holds 14 files and 120 tests; `test/contract` holds 1 file and 16 tests; `pnpm test` passes 1354 tests with none skipped. Re-measured on 2026-12-11 on the tree of #825 merged with the tree of #810: `test:behavior` holds 109 files and 1224 tests; `test:gates` holds 14 files and 120 tests; `test/contract` holds 1 file and 16 tests; `pnpm test` passes 1360 tests with none skipped. Re-measured on 2026-12-11 on the tree of #813 merged with the tree of #825: `test:behavior` holds 109 files and 1224 tests; `test:gates` holds 14 files and 120 tests; `test/contract` holds 1 file and 16 tests; `pnpm test` passes 1360 tests with none skipped. Re-measured on 2026-12-11 on the tree of #812: `test:behavior` holds 108 files and 1145 tests; `test:gates` holds 14 files and 121 tests; `test/contract` holds 1 file and 16 tests; `pnpm test` passes 1282 tests with none skipped. Re-measured on 2026-12-11 on the tree of #808: `test:behavior` holds 108 files and 1147 tests, with the first 2 of the 3 new cases of #808; `test:gates` holds 13 files and 119 tests; `pnpm test` passes 1282 tests with none skipped. Re-measured on 2026-12-11 on the tree of #808 with #812 merged: `test:behavior` holds 108 files and 1148 tests, the 3 new cases of #808 included; `test:gates` holds 14 files and 121 tests, `test/docs/planned-marks.test.ts` of #812 included; `test/contract` holds 1 file and 16 tests; `pnpm test` passes 1285 tests with none skipped. Re-measured on 2026-12-11 on the tree of #812 merged with the tree of #813: `test:behavior` holds 109 files and 1224 tests; `test:gates` holds 15 files and 122 tests; `test/contract` holds 1 file and 16 tests; `pnpm test` passes 1362 tests with none skipped. Re-measured on 2026-12-12 on the tree of #808 merged with the tree of #812: `test:behavior` holds 109 files and 1227 tests, the 3 new cases of #808 included; `test:gates` holds 15 files and 122 tests; `test/contract` holds 1 file and 16 tests; `pnpm test` passes 1365 tests with none skipped.

A dated coverage measurement of 2026-12-08 (#516): `pnpm exec jest --coverage --collectCoverageFrom='{src,app}/**/*.{ts,tsx}' --coverageReporters=json-summary --coverageReporters=text` read **78.63 % statement coverage, 3913 of 4976 statements** from `coverage/coverage-summary.json`. The denominator is the statements of the modules the tests load, across the three Jest projects; it is **not** all statements of `src/` and `app/`. The routes and views of `app/` are never loaded by any test, so they are not counted, and the same is true of the modules of `src/` that no test imports. The repository sets no coverage floor, and no gate fails on the number.

The repository has no interface test: no test renders a screen or a component, and none walks the navigation. Statement §3.6 lists that category. The repository owner decided on 2026-12-03 that the class of 2026-11-27 (no interface tests) takes priority over it (APP-NFR-16).

Contract tests ([Pact](https://docs.pact.io/)) run inside `pnpm test`. The consumer tests call the real API client against a Pact mock server and write `pacts/hexablock-app-hexablock-api.json`, which is committed. The backend CI verifies that file from this repository's `main`. The interactions of the account (#45) declare provider states, so `pnpm contract:verify` sets up each state through the state-change endpoint of hexablock-api #151. Only the provider composition of the API mounts that endpoint: start it in hexablock-api with `PORT=3001 node --env-file=.env.example scripts/contract/start-provider.js`. Against a running backend:

```bash
BACKEND_URL=http://localhost:3001 pnpm contract:verify  # the provider composition honors the committed pact
BACKEND_URL=http://localhost:3000 pnpm api:check        # schema.d.ts and dto.d.ts match the backend OpenAPI document
```

The bundled level files of `src/adapters/levels/fit/` and `src/adapters/levels/sort/` must also be stored in the backend: since hexablock-api #146 the board of a level that the backend does not hold answers 404, and a sync with a result of that level answers 400. Two commands keep the backend in step with the files (hexablock-api [#158](https://github.com/Hexablock-Suite/hexablock-api/issues/158)):

```bash
export BACKEND_URL=http://localhost:3000
export LEVEL_EDITOR_TOKEN=<accessToken>  # from POST /v1/auth/login of an account in LEVEL_EDITOR_IDS
pnpm levels:load      # sends every bundled level file to PUT /v1/levels as it is
pnpm levels:check     # fails when a bundled file differs from its copy in GET /v1/levels
```

`pnpm levels:load` sends the files in one batch. The backend saves no level of a batch that holds a broken level, so the command fails and prints each problem. A repeated load of unchanged files is safe: an equal version that repeats the stored content replaces the stored copy. A bundled file that changed while keeping its version makes `pnpm levels:load` fail (400 with the level problem `changed-content`); the author raises the `version` of the file to load it. When the backend keeps a higher version of a level (rule S3-10), it saves the other levels, and the command names that level and passes. `pnpm levels:check` fails when the backend holds no copy of a bundled level, holds a copy that breaks a rule, or holds a copy with the same or a lower version that differs from the file. A stored copy with a higher version is no drift. A level that only the backend holds is no drift either (APP-FR-15). The decision of 2026-11-27 on hexablock-api #158 had whoever deploys the API run `pnpm levels:load` against it before it takes traffic, then `pnpm levels:check`, with no workflow that deploys the API. hexablock-api #312 replaces it: `render.yaml` of hexablock-api declares a Render Blueprint that publishes a commit of its `main` after green CI, and no deploy runs these commands. A person runs both, in that order, on the first publication, and when a release of the app changes a bundled level file, before players get that release. Render does not wait for the levels. The service is published at `https://hexablock-api-qb26.onrender.com`, and [docs/DEPLOY.md](https://github.com/Hexablock-Suite/hexablock-api/blob/main/docs/DEPLOY.md) of hexablock-api gives the steps of a publication.

The app reads `GET /v1/levels` too, when its composition root has the HTTP client (#48, decision 68 of [classes.md](docs/architecture/classes.md)). `ApiLevelRepository` keeps the last good answer in memory and answers from it at once, so no screen waits for the network: a new backend level shows on the next open of a screen. A backend copy of a level with a higher `version` replaces the bundled copy, and a level that only the backend has adds a level (DS-11). With the network off, every bundled level opens. A stored level that breaks a rule shows as «No disponible» at the end of the level selector and does not start, unless the app bundles a copy of it (#307). A row that this build cannot read is left out and logged, and the other backend levels still load (#484).

The CI job `contract` starts a Postgres service, migrates the database, then builds and starts hexablock-api `main`. It runs delivery checks against that backend, not Jest tests: it starts the provider composition of the same revision on its own port in the job (23001; the local example above uses 3001), runs `pnpm contract:verify` against it, and runs `pnpm api:check` against the API. Then it signs up a level editor, starts the API again with the id of that account in `LEVEL_EDITOR_IDS`, and runs `pnpm levels:load` and `pnpm levels:check`. Until #528 the job also ran a live sync test of the contract project as its last step: the test loaded the bundled levels a second time, signed up a new player, synced a result of `fit-01` and read it back from `GET /v1/progress/hexa-fit`. #528 removed that test, so the job runs no test of this repository; the removal is recorded in APP-FR-13 of [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) and in the changelog.

The CI job `secrets` scans the history for secrets with [gitleaks](https://github.com/gitleaks/gitleaks) on every pull request and every push to `main` ([#771](https://github.com/Hexablock-Suite/hexablock-app/issues/771)). It downloads the pinned release 8.30.1, checks its SHA-256 and scans every commit of the checked-out history: `main` on a push, and `main` with the commits of the pull request on a pull request. The log of the job shows the commit, the file, the line and the fingerprint of each finding, and hides the secret. `.gitleaksignore` lists the fingerprint of each false positive, with its reason above it. On a finding, rotate the secret first, then remove it. On a pull request, take the commit out of the branch, so the secret never reaches `main`. A secret that already reached `main` stays in its history, because the ruleset blocks force pushes: after the rotation, add its fingerprint to `.gitleaksignore` with the reason and the date of the rotation. A false positive also goes into `.gitleaksignore`, with its fingerprint from the log and its reason.

Test titles follow `should_<expected_result>_when_<condition>`. The linter rejects other `it` and `test` titles. A rule test enters through a use case, an application service, an aspect or a domain service; the public behavior of an entry object (`GameEngine`, `GameProgress` or `AchievementCounters`) also counts. No test checks an immutable class or an inner entity alone, and no test file mirrors a class. Test doubles replace only the boundaries: the layer 2 ports, such as `GameEventPublisher`, the engine interfaces `Clock` and `RandomSource`, and the scoring: a test of the rules of Lines, Sort or Merge may pass an `IScoringPolicy` double that gives no points (APP-NFR-12). Each test follows Arrange-Act-Assert, written as Given / When / Then (APP-NFR-14).

The review demo shows that the tests survive a refactor and catch a change of behavior ([#498](https://github.com/Hexablock-Suite/hexablock-app/issues/498)). [docs/REVIEW-DEMO.md](docs/REVIEW-DEMO.md) gives its steps and its observed results.

### How the tests use doubles

The use case tests of `test/application/` have three layers ([#495](https://github.com/Hexablock-Suite/hexablock-app/issues/495)). The test case reads Given / When / Then and names no double. A Testing API of `test/support/testing-api/` builds the use case, keeps its doubles in private fields, runs it and asserts; its `wiring/` folder holds the one place of `test/` that constructs each use case. An Object Mother of `test/support/mothers/` builds domain data and knows no double. `pnpm lint` rejects an import of `src/domain/` in a use case test; `vite.config.ts` lists the files that still import one, each with its reason ([#811](https://github.com/Hexablock-Suite/hexablock-app/issues/811)). The shared doubles are in `test/support/doubles/`, such as the one `SessionStore` double, and in the folders that the list below names.

Statement §3.6 asks for mocks or stubs in place of the repositories, the network services and the random source with a fixed seed. The doubles live in `test/support/`, and each one replaces a boundary of the app:

- **Repositories and key-value store.** `InMemoryKeyValueStore` (`test/support/adapters/in-memory-key-value-store.ts`) replaces the storage of the device, so the real local repositories run over it. `MemoryGameRepository` (`test/support/application/game-use-cases.ts`) is the real `InMemoryGameRepository` that a test can ask for the running game (#523). A Testing API may also hold a double of `ProgressRepository` with fixed answers.
- **Backend transport.** `AnsweringLevelsApi`, `UnreachableLevelsApi` and `DeferredLevelsApi` (`test/support/adapters/levels-api-double.ts`) answer `GET /v1/levels` with no network. `fakeFetch()` (`test/support/fake-fetch.ts`) replaces `fetch` and answers the fixed routes that a test gives with the types of `test/support/fake-backend.ts`.
- **Clock.** `ManualClock` (`test/support/engine/manual-clock.ts`) moves only when the test moves it.
- **Random source.** `StepRandom` and `seededRandom(seed)` (`test/support/engine/step-random.ts`) give fixed draws to `StartGame`, so a game starts the same way in every run.
- **Logger and event publisher.** `RecordingLogger` and `RecordingPublisher` (`test/support/application/`) keep each entry and each event that they receive.

The domain and the use cases stay real: no test mocks a module of `src/`. `jest.mock` replaces only native modules, such as the async storage and the secure store of the device. The contract suite `test/support/contracts/game-event-publisher-contract.ts` runs the same cases on the double `RecordingPublisher` and on the real `GameEventBus`, so the double keeps the behavior of the port. Since #581 the other adapters and drivers run no suite of their own: the use case tests check them through their ports.

Two kept tests show the doubles:

- **Stub of a repository and of the network.** `test/application/backend-levels.test.ts`, case `should_open_the_backend_level_only_when_the_level_before_it_is_won`. `AnsweringLevelsApi` answers the backend level `fit-16` with no network. The real `ApiLevelRepository`, `CombinedLevelRepository` and `LocalProgressRepository` run over it and over `InMemoryKeyValueStore`, and the real use case `ListLevels` opens the level after `fit-15` is won.
- **Random source with a fixed seed.** `test/application/start-game-level.test.ts`, case `should_start_lines_and_merge_when_the_request_names_no_level`. `StartGame` takes each draw from `seededRandom(1)`, and a Merge game places its first tiles from that draw, so the use case starts Merge with the same board as a factory that its Testing API starts with the same draw.

## AI Usage Documentation

[AI_USAGE.md](AI_USAGE.md) groups the AI use into one entry per significant use, and [docs/ai-usage-log.md](docs/ai-usage-log.md) logs every task that an AI tool did, one row per pull request, newest first, with the date, the task, the tool, the prompt, the lessons and what the team changed (APP-NFR-22). Claude Code holds most of the rows: the main Claude Code sessions run on Claude Fable 5.2 and write through Claude Opus 5.5 as a helper agent; OpenCode with GLM-5.3-Flash and Pi appear in their own rows. «Tools Used» says how the team wrote the issues and the decisions, how an agent implemented queues of issues under written rules, and how the team reviewed the result. The log also names the auxiliary tools outside the repository, and its Critical Evaluation section records where the output helped, where it was wrong and how the team verified it.

## Contributing

Read [AGENTS.md](AGENTS.md) for the repository rules and [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) before you change behavior.

- **Commits.** Messages follow [Conventional Commits](https://www.conventionalcommits.org/) in English. The `commit-msg` hook runs commitlint, and the verify job checks the whole range of a pull request (#514).
- **Hooks.** `pnpm install` installs them. The `pre-commit` hook lints and formats the staged files. The `pre-push` hook runs `pnpm lint`, `pnpm typecheck` and `pnpm arch`. Never bypass a hook with `--no-verify`.
- **Before a pull request.** Run `pnpm verify`. When a requirement, an assumption or a professor answer changes, update `docs/REQUIREMENTS.md` in the same pull request. Log AI use: add a row at the top of [docs/ai-usage-log.md](docs/ai-usage-log.md) and add it to its entry of [AI_USAGE.md](AI_USAGE.md).
- **Bugs.** Report a bug with the `Bug report` issue form in `.github/ISSUE_TEMPLATE/bug-report.yml`.
- **Pull requests.** Branch from `main` and open a pull request to `main` with the template in `.github/pull_request_template.md`. The `main` ruleset requires a pull request, the CI checks `verify` and `contract`, and a branch that is up to date with `main`. It allows merge commits only and blocks force pushes and deletion of `main`.

## License

MIT. See [LICENSE](LICENSE).
