# Class diagram

Status: updated on 2026-12-12. First written for review with the professor on 2026-10-30. Updated on 2026-10-31 with the team decisions that follow the class and the consultation of 2026-10-30 (decisions 15 to 24), with the design review proposals of decisions 25 to 31, and with the pattern decisions 32 to 36 of 2026-11-01. Updated on 2026-11-02 with the corrections of that class: uses between layers (decision 23), an `execute()` in every use case, and a `Logger` port that takes a log entry (decision 37). Parts 1 and 2 cover layer 1: the generic engine and the four variants. Parts 3 and 4 cover layers 2 to 4: the use cases, the adapters, the presenters and the drivers.

This page answers statement §4.1 for the client. It shows the generic types in UML template notation, how each variant instantiates them, the layers each class lives in, and the design patterns. Each part opens with a map that names every class, grouped by pattern, with no members. Small views then show the members. Seven classes is the target for a small view, and the table [Views above seven classes](#views-above-seven-classes) names each view above it, with its count and the reason. IDs such as A1, D1 and Q8 refer to [`docs/REQUIREMENTS.md`](../REQUIREMENTS.md). The layers themselves are in [layers.md](layers.md). The extensibility diagram, with the engine in the center and the extension points around it, is in [extensibility.md](extensibility.md). The use case flows, each with a class view and a sequence diagram, are in [flows.md](flows.md). The notes of each view are in [view-notes.md](view-notes.md).

## Views above seven classes

Seven classes is a target, not a limit: a view that needs more boxes to show one idea keeps them, and no view is split for the count (decision of 2026-11-10 on #212). The count is the number of class boxes of the view, and it includes the reference boxes, the classes that another view details. Twenty-two of the twenty-four small views of parts 1 to 4 are above the target. A new view above seven classes enters this table with its count and its reason.

| View                                                             | Classes | Reason                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| View 5, wiring a variant (`engine-5-factory`)                    | 17      | `MatchIdGenerator` and its `MatchId` stand with the three local ids built from it: five boxes (decisions 7, 26, 30, 50 and 52). `GameFactory`, `IVariantFactory` and the engine interfaces that the wiring injects take the rest, and `LevelDefinition` (decision 24). `Score` stands next to `GameEnded`, which carries it (decision 41). Two notes say why `GameFactory` has no line to the Observer plate, `Clock` and `RandomSource`: `GameEngine` records `GameEnded`, and the composition root injects `Clock` into the variant factories and `RandomSource` into `StartGame` (#422, #530). `ChooseLevelCopies`, the service of layer 1 that chooses the copy of each level, stands next to `LevelDefinition`, which it uses (decisions 52 and 68, #564). `ILevelReader` and `ILevelSection` stand below the factory of the game, because `LevelDefinition` keeps its section and gives it to its reader (decision 24, #525).                                                                                                                                                                                                                   |
| View 1, the turn (`engine-1-turn`)                               | 13      | One turn touches `GameEngine`, the Facade of a game, its two Strategies, its phase, its history and the event that it records, the state with its photo and the photo type `SnapshotOf`, the `Resolution`, the `Outcome` and the `Score` of the turn, and the reference box of `ITimed`, the type of the timer (#21, #373).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| View 4, piece sources, scoring and progress (`engine-4-sources`) | 20      | Three Strategies stand side by side with their concrete classes and immutable classes. `Moves`, `ElapsedTime`, `Stars` and `LevelId` stand below `GameResult` and `ProgressRecord`, which hold them (decision 42). `Seed` stands by `SeededPieceSource` (decision 48). The progress models stand by the star rules `IStarsByMoves` and `IStarsByMovesAndTime`, by `IStarThreshold` with `starsOf()`, and by `GameProgress` (#156, #424). A note of [view-notes.md](view-notes.md#engine-4-sources) says why one `IProgressModel` serves both models (decision 31, #635).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Hexa Fit (`variant-2-fit`)                                       | 15      | A variant view shows the whole family of one variant. Fit adds the level, its builder, five immutable classes: `PieceId`, `Placement`, `FitPlay`, `FitStarThreshold` (decision 42) and `PieceRegister` (decision 49), and the three moves `PlaceFitPiece`, `RemoveFitPiece` and `RotateFitPiece` (decision 43).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| View 2, board and pieces (`engine-2-board`)                      | 8       | The board comes with its shape, its space and its topology, next to the three classes of the shape Composite.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Hexa Sort (`variant-3-sort`)                                     | 15      | The whole family of Sort, with its cell `ColorStack`, its move `PlaceStack` with the `TraySlot` that the move names (#353), its level, its builder, `GoalCount`, `ClearedStacks`, `SortPlay` and `SortStarThreshold` (decision 42), `TileCount` (decision 54) and `GoalRun` (#524).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Hexa Merge (`variant-4-merge`)                                   | 12      | The whole family of Merge, with the bound `IMergeable`, the move `Slide` and its `SlideSense`, and three immutable classes: `MergeSettings`, `Chance` and `NewTile` (decision 48), and the engine `RandomDraw` that `NewTile` and `Chance` take (decisions 48 and 54).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Hexa Lines (`variant-1-lines`)                                   | 14      | The whole family of Lines, with the engine `ScoringDecorator`, the move `PlacePiece` and the immutable class `LinesSettings` (decision 48). The three counts of a placement and the `TrayPosition` of a move stand in one row below them (decision 54). The reference box of `Board` ends the use `board 1` of `LinesState`. `ComboFactor`, the combo multiplier of `Streak` and `LineCount`, stands with them (#427).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| View 3.4, account and settings (`uc-4-account`)                  | 13      | `Register`, `Login`, `LoadAccount`, `SignOut` (#462), `UpdateSettings` and `LoadSettings` (#163) stand with their ports `AccountGateway`, `SessionStore`, `SettingsStore` and `SoundSwitch` (#50), and with `Session` and `AccountFailure`, the value and the error of `AccountGateway` (#45). View 3.9 gives the two settings use cases their own view (#503).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| View 3.2, playing a game (`uc-2-game`)                           | 41      | The four engine use cases share the `GameRepository` port, and `StartGame` also keeps the `GameFactories` port that gives the factory of the chosen level (#172) and the level and progress ports that refuse a locked level (#397). Since #529 the saved game of a game with no levels stands above them: `SavedGame`, `SavedGameTurn`, `SavedGameScore`, `SavedGameNotes` and `EndSavedGame`. Since #530 `FindSavedGame`, `ContinueSavedGame`, their port `ContinuableSavedGame` and its `SavedPlay` stand below them. Since #531 `SavedGameKeeper`, its `SavedLevelGame` and `KeepSavedGame` join them. Since #627 a zone below them holds `OpenGame`, `ContinueOrStartGame`, `StartNewGame` and the answer `OpenedGame`, and the port gives a `StoredRecord` with its `RecordedLevel`. A last zone holds the four use cases of the pause sign, the play time and the preview of a drop: `PauseGame` and `ResumeGame` (#295), `ReadPlayTime` and its `ElapsedTime` (#685), and `PreviewMove` with its request and its answer `MovePreview` (#291, #715).                                                                                           |
| View 3.3, progress and levels (`uc-3-progress`)                  | 25      | The use cases and their ports stand above `GameProgress`, the object of one game that `ProgressRepository` loads and saves (S3-04): the high score and the best result of each level (#156). `LoadProgress` builds the `ProgressSummary` of the game (#181, #519). `ListLevels`, `LevelList` and `LevelSummary` stand as reference boxes of view 3.8 (#503). `LevelStatus` lives in layer 1 since #326 (#168). `AchievementCounterRepository` loads and saves `AchievementCounters`, a unit of its own, with its two `AchievementCount` values (#363). `SaveProgress` also takes the port `PlayedCopies` with its value `PlayedCopy`, the copy of the level that the player plays (#523). `SyncProgress` joins with its ports `AnonymousProgress` and `ProgressGateway`, the `SyncFailure` that the gateway throws and the reference box of `SessionStore` (#46), and `ProgressOwner`, the owner that the progress ports take (decision 66). `LoadProgress` also keeps `PendingScores` (#529). `AnonymousAdoption` keeps `ProgressRepository` and `AnonymousProgress` and merges the anonymous progress when a session opens and at app start (#565). |
| View 4.4, wiring (`ad-4-wiring`)                                 | 29      | The root creates each driver once, `AudioManager` among them (#50), and it receives `ApiClient`. It keeps `GameRegistry` and `BoardFigure`, creates adapters of layer 3, keeps one `LocalProgressRepository`, and gives one `LocalAchievementCounterRepository` to `CountMoveEvent`, which the counter listener calls (decision 18, #172, #188, #323, #363, #557). For the sync it creates `ApiDtoMapper` and `ApiProgressGateway`, builds `SyncProgress` through `decorate()` and gives it to `FinishGame`, `Register` and `Login` (#46, #518). With the transport, its one `LevelRepository` is a `CombinedLevelRepository` over the bundled levels and the backend levels (#48). `AnonymousAdoption` stands as a reference box of view 3.3 and the root reads `WorldLook` with `gameTone()` (#565, #720). Since #707 four boxes draw the builders that the root calls: `game-use-cases`, `account-use-cases`, `leaderboard-use-cases` and `decorate`. Since #808 `RegisteredGame` stands next to `GameRegistry`, with its `GameKind`, which `LevelGameKind` and `EndlessGameKind` implement. Since #809 `game-use-cases` has one builder.          |
| View 4.2, repositories (`ad-2-repositories`)                     | 25      | The two local repositories share the `KeyValueStore` driver interface and its driver, and each one implements its own port: `ProgressRepository` and `AchievementCounterRepository` (#164, #363). `LocalProgressRepository` also implements `AnonymousProgress`, keeps `SessionStore` for the owner of the progress and keeps one queue per key. `ApiProgressGateway`, its mapper and its transport interface `ProgressApi` stand in layer 3 and implement `ProgressGateway`, and `ApiClient`, their driver, in layer 4 (decisions 22 and 66). `CombinedLevelRepository` joins both sources, `BundledLevelRepository` and `ApiLevelRepository`, which reads `GET /v1/levels` through `LevelsApi`. The three implement `LevelRepository`, and `ApiClient` implements `LevelsApi` (#48, #307, decision 68). The reference boxes of the six ports stand in layer 2. Since #529 `LocalGameRepository` and `LocalPendingScores` stand below them, with the reference boxes of `InMemoryGameRepository`, `SavedGame` and `PendingScores`. Since #530 the reference boxes of `ContinuableSavedGame` and `MoveCodec` stand with them.                         |
| View 3, undo and redo (`engine-3-history`)                       | 16      | The Command history with its redo (#178), the command `MoveCommand` with its interface `UndoableCommand` and its receiver `ReversibleGame` (#838), the three capability interfaces of §3.2 that the history and the timer implement, and `LevelTimer` with the `ClockReading` of its start and its stop (#238). Since #530 a second Command plate holds the replay of a game: `PlayedAction`, its three actions `PlayedMove`, `PlayedUndo` and `PlayedRedo`, and their interfaces `ActionReceiver` and `Playable`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| View 6, geometry and board (`engine-6-geometry`)                 | 19      | The three geometry families stand with their coordinates and their topologies (#422), `TopologyId`, the axis classes of the three topologies (decision 45) and their internal direction classes (decision 16), next to `BoardBuilder` and the reference box of `Board`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| View 7, the rules template (`engine-7-rules`)                    | 8       | The rules contract with its template and its decorator and the `Resolution` of a turn take four boxes. The reference boxes of `GameEngine`, `LinesRules`, `FitRules` and `LevelTimer` show who calls, extends and times the rules (#21).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| View 3.6, achievements (`uc-6-achievements`)                     | 20      | The achievements cross four layers: the screen, its presenter with two view models, the `UseCase` port, `ListAchievements` with its summary and its `Achievement` values, `CountMoveEvent`, which loads and saves the counters of one event of a move (#557), the three repository ports, and in layer 1 the goal interface with four goals, the `LevelStatus` that two of them count with, and the reference boxes of `GameProgress` and `AchievementCounters` (#188, #326, #364).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| View 3.7, leaderboards (`uc-7-leaderboard`)                      | 8       | One input port per board (hexablock-api#218) gives two use cases over one gateway port and the reference box of `SessionStore`. The port throws its own error, and its answer takes three boxes: the board, its row and the union of the three records of a row (#47, decision 67).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| View 3.8, levels (`uc-8-levels`)                                 | 13      | `ListLevels` and `CountStars` (#712) stand with their requests, `ListLevelsRequest` and `CountStarsRequest`, and their answers: `LevelList` with its `LevelSummary` values, and `StarTotal`. `LevelRepository`, `ProgressRepository` and `UseCase` stand as reference boxes of the ports, and `LevelStatus`, `AchievementCount` and `Stars` as reference boxes of layer 1. View 3.3 draws `ListLevels`, `LevelList` and `LevelSummary` as reference boxes (#503).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| View 3.9, settings (`uc-9-settings`)                             | 8       | `LoadSettings` and `UpdateSettings` stand with `UpdateSettingsRequest`, the class `Settings` that both answer, its `Language` enumeration and its `SettingsReceiver`, and with the two ports that they keep, `SettingsStore` and `SoundSwitch` (#163, #50, #645, #503).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| View 4.1, presenting a game (`ad-1-presenter`)                   | 21      | One game screen joins the board with its cell renderer and the three figure layouts (#165), the move controls of each game (#175, #177), and the presenter with its view model and the state mappers (#170). `GameEndListener` and `ResultPresenter` take the response of the move that ends a game (#180), and the reference box of `UseCase` stands for the input port of view 3.1. `PauseUseCases` and `BoardMotion` stand with the presenter and the board (#295, #293), and since #707 `absent-collaborators` stands for the null objects of the parts that a root may lack. Since #809 `GamePresenter` takes its collaborators as one `GamePresenterCollaborators` object, with a name for each.                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| View 4.3, game events and sound (`ad-3-events`)                  | 9       | The Observer plate holds the bus, the listener interface and `AchievementCounterListener`, the first listener (#362), next to the publisher port, the event and the audio Facade with `SoundSwitch`, `SoundPlayer` and `DeviceSoundPlayer` (#50).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| View 4.5, move mappers (`ad-5-moves`)                            | 22      | The interface `MoveMapper` stands with its four mappers, one per variant, and the reference box of `GamePresenter`, which keeps the mapper of its game. The reference boxes of the four moves of layer 1 show what each mapper builds (#405). Since #530 the `MoveCodec` strategy of the saved game stands below them, with `LinesMoveCodec` and `MergeMoveCodec`. Since #531 `FitMoveCodec` and `SortMoveCodec` join them. Since #525 `LevelFileSection` and the two section readers stand at the bottom, with the reference boxes of the two layer 1 contracts and of the two level builders (decision 24).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

The five class views of the use case flows draw 14 to 24 classes, because a flow crosses the four layers. [flows.md](flows.md) holds them and sets no target.

## Whole model in draw.io

[`classes.drawio`](classes.drawio) holds the whole class model in one draw.io file, with 6 pages. Open it in draw.io or diagrams.net.

- Page 1, `All classes`, holds every class, interface and type of the model once, as of the commit in its title, by layer: layer 4 at the top and layer 1 at the bottom, so every dependency points down.
- Pages 2 to 6, `Engine`, `Variants`, `Use cases`, `Adapters` and `Infrastructure`, hold one part each. A part page shows the types of its part in full. A stone-colored box with the name only is a type of another part that one of its lines touches, and its eyebrow names the page that details it.
- A solid box is a type that the code has at the commit of the last generation. The title of each page names that commit. A class view draws only what the code has, so no box, no member and no line of the model is `planned` (decision 74). The gate `test/docs/planned-marks.test.ts` reads the generated text of [`classes/text/`](classes/text/) and fails on any planned mark.
- A function component is code too (#392, option A). The generator reads `app/` and `src/`: the default export of each route of `app/`, such as `GameScreen`, and each exported function component of a `.tsx` file of `src/`, such as `BoardView`, is a code type of kind `component`. [`classes.config.json`](classes.config.json) places `app/` in layer 4, part `Adapters`, next to `src/infrastructure/`. A component box carries `«component»`, its name and its props as attributes. The generator follows a use into a top-level function of the same file, such as `wonCountOf()` for `LevelsWon` → `LevelStatus`.
- The generator does not read every relation of the code. It takes no use from a function or component of another file, and it gives no code type to a module of plain functions.
  The key `confirmed` of [`classes.config.json`](classes.config.json) lists each box and each line that a view draws, that the code has and that the generator does not read. Each entry gives its reason, and the drawing shows the box or the line like any other of the code.
  The tool fails on an entry with no reason, with a file that does not exist, with a copy in the list, or with no box or line of a view that needs it.
- A box with `«module»`, such as `gameUseCases`, is a file of plain functions (#707). It shows the functions and the constants of its file, such as `buildGameUseCases()` and `NO_ACCOUNT`. A type of the same file, such as `GameUseCases` or `Decorate`, has its own box.
- `classes.drawio` draws no use line from a class to an interface that the class also implements: one pair of classes gets the line of the realization only. So seven attributes of four classes have no line there, and the box of each class shows them: `saveProgress`, `listLevels` and `syncProgress` of `FinishGame` (`UseCase`), `bundled` and `backend` of `CombinedLevelRepository` (`LevelRepository`), `children` of `ShapeGroup` (`ShapeNode`) and `generator` of `SeededRandomSource` (`RandomSource`). The views `flow-2-save-progress`, `ad-2-repositories` and `engine-2-board` draw the lines of the first three classes. View `ad-4-wiring` has no box of `RandomSource`, so it draws none for the fourth. A decorator keeps its line: an aggregation stays next to a realization, so the wrapped `inner` of `UseCaseAspect` and of `TimedRulesDecorator` keeps its hollow diamond `decorate 1`.
- A box with no operation says why. `«dataType»` marks a class in the code with no operation: it only carries data. No class of the app needs it today, so no legend lists it. An interface with no operation carries `«interface»`, next to the other stereotypes of its views, such as `«response»`, and never `«dataType»` on top. Since 2026-12-08 no box of the views carries `«value object»` (decision 73). A union of literals, such as `Language`, carries `«enumeration»` and one literal per line. A type alias, such as `FitMove` or `ApiClient`, carries no kind word: its box shows its name and the aliased type or its members. **The change of 2026-11-24:** until that day the generator put `«dataType»` on every type in the code with no operation, interfaces included, and printed `«union»` and `«type»` as stereotypes. The views `variant-2-fit`, `flow-2-save-progress` and `flow-5-login` drew `«type»` on `FitMove` and `ApiClient` until then.
- A line of structure (extends, implements, composition) is thick. A `use` line is thin and light, and it lives in the draw.io layer `use lines`. Hide that layer in Edit > Layers to read the structure alone.
- Inside a group of 12 boxes or more, a plate holds the boxes of one view of this page. The title of the plate is the file name of the view in [`classes/views/`](classes/views/), for example `view engine-1-turn` for `engine-1-turn.png`.
- The pages follow the reading rules of the next section, and each page has a legend.

The file is generated from the code at that commit plus the views of this page, by the tool [`drawio-clases`](https://github.com/Hexablock-Suite/.github/tree/main/tools/drawio-clases) of the organization repository. The README of the tool gives the commands. [`classes.config.json`](classes.config.json) maps the folders and the views to layers and parts. [`classes.layout.json`](classes.layout.json) fixes the order of the groups of each band and of the boxes of each group.

A hand edit of that order survives. Move the boxes in draw.io, run `pin.mjs` of the tool to write the order into `classes.layout.json`, and generate the file again. Commit `classes.drawio` and `classes.layout.json` together. Any other hand edit is lost at the next generation: a pixel position, a line route, a text or a style.

[`classes/all-classes.png`](classes/all-classes.png) is page 1 as one image, and the README shows it (#534). The title of the image names the commit of the code that it shows, `ccef80b` of 2026-12-12, generated with the tool at `ac77ce9` (Hexablock-Suite/.github#40 and #41), and the image lacks the types that the code gains after that commit. Export it again after each generation that changes page 1, with the commands of [Render the images](#render-the-images).

## Whole model as text

[`classes/text/`](classes/text/README.md) holds the whole class model as Mermaid class diagrams in Markdown files. People and agents read them as text, and GitHub draws each diagram. One file draws each class view. One file for each part draws every type of the part once, with its members.

[`classes/d2/`](classes/d2/README.md) holds each class view as one D2 file. GitHub shows a D2 file as text and does not draw it. The program `d2` draws it. The workflow `class-diagram-site` of `Hexablock-Suite/.github` draws each file and publishes the drawings under [`d2/` of the class diagram site](https://hexablock-suite.github.io/.github/d2/).

The files of both folders come from the same class model as `classes.drawio`. `pnpm diagrams:export` writes them with the tool [`drawio-clases`](https://github.com/Hexablock-Suite/.github/tree/main/tools/drawio-clases), and `pnpm diagrams:check` fails when a file does not match the code (rule R-class-text-drift in [`AGENTS.md`](../../AGENTS.md)). Do not edit a file of those folders.

## How to read it

- The colored zone is the Clean layer, with the colors of [layers.md](layers.md). Parts 1 and 2 are layer 1, entities, so their zones are yellow.
- In parts 3 and 4, one view can show several layers. The zones are bands, with the outer layer at the top and the inner layer at the bottom, so every dependency points down.
- A plate, a soft background with no border, groups the classes of one design pattern, one design principle or one group. In a view, the label of a design pattern starts with `PATTERN` and the name of the pattern, for example `PATTERN · STRATEGY`, and a plate of another group has no such word, for example `CAPABILITIES · ISP`. In a map, a plate is a subject of the code, so its label names the subject first and then its patterns, for example `TURN · STRATEGY · TEMPLATE METHOD`. No dashed frame groups classes: that is how the course draws an aggregate, and the app has none (decision 74). No frame marks the game boundary: in view 1 the filled diamond of `GameEngine` shows it and a note names `GameEngine` the Facade of a game, and the map of Part 1 gives `GameEngine` and its parts a group of their own (decisions 23, 26 and 52).
- The title of a plate names its pattern, or a note of [view-notes.md](view-notes.md) names it. No box carries a role label of a pattern, such as `«Strategy»` or `«Decorator»`: the interface of a pattern carries only `«interface»`, and a concrete piece of a pattern carries no role label (decision 23). Zone, plate and stereotype never carry the same information.
  `«aspect»` marks an aspect class: `UseCaseAspect` and each class that extends it, such as `LoggingAspect` and `SessionAspect`, all in `src/application/aspects/`.
  The class of 2026-11-23 draws each aspect with it.
  It marks a cross-cutting concern of §3.5 (APP-NFR-11), not the role of the class in the Decorator pattern, so the rule against role labels does not apply to it.
  That rule stays for the other patterns (decision of the product owner of 2026-11-23, decision 23, #345).
  Each solid box of an aspect class carries `«aspect»`, and a new aspect class carries it from its first view.
  `UseCaseAspect` carries `«abstract» «aspect»` on one line, as a port carries `«interface» «port»`.
  A chip of a map writes its stereotype without guillemets, as it writes `interface`: `aspect`, and `abstract · aspect` on `UseCaseAspect`.
  A list box of aspects, in view 4 of [extensibility.md](extensibility.md) and in the layer diagram, carries `«aspect»` in its eyebrow, as a list box of ports carries `«interface» «port»`.
  An extension box, such as the declared `CachingAspect` of view 4 of [extensibility.md](extensibility.md), shows its eyebrow and its name only.
- The dashed box at the top right of a class holds its type parameters. This is the UML template notation that §4.1 asks for. A class declares there every parameter that its members name, for example `TCoord`. A bound on a parameter goes in the same box, for example `TState extends BoardState‹TCell, TCoord› & Cloneable‹TState›` on `GameEngine`. No line draws a bound, because a bound is not a parameter, a return value or a local variable.
- Every operation shows the type of each parameter and its return type. One operation has the same signature in every view. Every use case box shows `execute()` with the request and response types of its `UseCase` binding. In the class of 2026-11-02 the professor said that a class with no operations, or with operations that leave out their parameters, is wrong.
- A box of a view shows no operation at all only in these cases (#544). The class has no public operation in the code, such as a data type or a function component. Or a box of the same class in another view shows its operations, as `ResultPresenter` in view 4.4. Or each operation comes from an interface or a base class of the class, and a view shows it in the box of that type, as `ConsoleLogger` gets `log()` from `Logger`. A reference box and a chip of a map show a name only. A box that shows operations can show only the operations of its view, so some operations are in no view, such as `translationOffset()` of the topologies or `attach()` and `detach()` of `ResultPresenter`. [`classes.drawio`](classes.drawio) shows the operations of every class of the code.
- A hand-drawn view may leave out a type that page 1 of [`classes.drawio`](classes.drawio) holds, when the type only carries data to a reader and the point of the view does not need it (#757). The generator reads the code, so page 1 holds every exported type. These kinds may stay on page 1 only: the receiver interfaces that a value or an event delivers to with `deliverTo(receiver)`; the view models of the presenters and the views of a cell or a payload, such as the view models of the home, leaderboard and level-selector presenters, `AccountFormLabels`, `SignedInPlayerView` and the `*CellView` types; the DTOs of the leaderboard and the progress; the plain data of an animation or a sound, such as `StepCue`, `SlideMove`, `BoardAnimation`, `TravelingRun`, `CascadeStep`, `PlaceStep`, `TransferStep`, `ClearStep` and `SlideRecord`; and the type aliases that name another type or a part of it, such as `ViewOf` and `BestScoreSource`. A view that draws one of these types draws it by the other rules of this page.
- The red class is the focal class of the view.
- An italic class name or operation is abstract.
- An underlined operation is static, for example `Score.of()`.
- A solid line with an open arrowhead is a use: the other class is an attribute, a parameter, a return value, a local variable or a `new`. Every dependency between two layers is a use. When the class keeps the other class in an attribute, the arrow end names the attribute and its multiplicity, even when it is 1, for example `games 1`. Otherwise the line carries a verb, for example `PLAY()` or `«create»`. A view writes «zero or more» as `0..*` in a label and in a type, as in `games 0..*` and `levels: ProgressRecord [0..*]`, and never as `*` or `[*]` (#701).
- A view draws the line of each attribute when it has a box for the class that the attribute keeps. A view adds no box only to draw a line. For example, the Hexa Lines view draws a `Board` box and joins `LinesState` to it with the use `board 1` (decision 52). The views of Fit, Sort and Merge name `Board` in their state boxes, draw no `Board` box and draw no line to it.
  A view also leaves a line out in these three cases, because the member already shows the whole type, and each line would repeat one attribute name:
  - The class is only a type argument of a generic type: `applyMove: UseCase‹ApplyMoveRequest‹TMove›, MoveResult‹TCell, TCoord››` draws one line, to `UseCase`.
  - The class is only a part of an object type, a tuple or a function type, as in `SortLevel.supply`, `FitLevelBuilder.witness`, `PieceRegister.kept` and `LevelProgress.count`.
  - The attribute is a static instance of its own class, such as `LevelStatus.completed`.
- Lines to one class can end in one shared arrowhead with one label when their attributes have the same name and the same multiplicity, such as `matchId 1` of the local ids in view 5. Two attributes of one class that keep the same class can share one line with two labels, such as `register 1` and `login 1` of `AccountPresenter` in flow 5.
- A filled diamond (composition) at the end of a whole marks each part with identity that lives only inside it: `GameEngine` keeps its state that way (decision 23). The variant factory creates the timer of a timed game and the engine only receives it, so a use `timer 0..1` joins them.
  The other end names the attribute and its multiplicity.
  A hollow diamond (aggregation) at the end of a decorator joins it to the type that it wraps, with the label `decorate` and the multiplicity `1` at the other end.
  An aspect is a decorator.
  The diamond sits on the class that declares the wrapped attribute.
  A decorator that inherits that attribute draws no second diamond: `ComboMultiplierDecorator` extends `ScoringDecorator`, which declares `inner` and carries the diamond to `IScoringPolicy`, and the subclass shows its `extends` and a use `«bind»` that binds `TState` to `LinesState`.
  Any other attribute is a use with the attribute name and its multiplicity: an immutable object, the Strategy of a context, a port, the children of the Composite `ShapeGroup` and every other piece of a GoF pattern, because the class box already shows the attribute.
  The title of a plate names each pattern, and the interface of a pattern carries only `«interface»`.
  This is the form of the professor's solution of the exercise of 2026-11-06, which he handed out in the class of 2026-11-14, and the team took it on 2026-11-15 (decision 23).
  Every view follows it since #52.
  The hollow diamond of a decorator is the form of the class of 2026-11-23, and the views `engine-4-sources`, `engine-7-rules`, `uc-1-contract` and `map-3-usecases` draw it since 2026-11-24 (decision 23).
- No line starts or ends on a plate. A map draws a line between two groups from the chip of the class that holds, calls or implements to the chip of the class it needs, with the same rule as a view: an attribute shows its name and multiplicity, for example `phase 1`, and any other use shows a verb, for example `CREATES`. A line from plate to plate would claim that every class of one group uses every class of the other. In the session of 2026-11-03 the professor asked about such a line: «todas esas usan los tres bloques de abajo, a lo mejor la respuesta es no». A map draws only the main dependencies, one or a few for each pair of groups. The view of each group shows the rest.
- The legend of each view lists only the line kinds that the view draws. A view lists `Composition` only when it draws a filled diamond, and `Aggregation` only when it draws the hollow diamond of a decorator.
- In the variant views, a lollipop (a circle on a short line) is an engine interface that the class implements. Its label names the type that each parameter takes, for example `IGameRules‹PlacePiece, LinesState›`.
- In a map, a chip is one class with its name only. Every line of a map starts and ends on a chip. The group header names the view that shows the members, for example `VIEW 2`.
- In the variants map, a chip with a gray border is an engine type. Each class in its row implements or extends it.
- A reference box, with a gray border and no members, is a class that another view details. Its eyebrow names that view, for example `PART 1 · VIEW 1`.
- The views show no requirement, decision or issue number. The notes of each view, with those numbers, are in [view-notes.md](view-notes.md).
- `UseCase` and `UseCaseAspect` name architecture roles, not game concepts. `UseCase` is the generic input port, the «input boundary» of Clean Architecture, and every use case implements it (decision 9). `UseCaseAspect` is the abstract base of the AOP decorators of view 3.1. APP-NFR-11 asks one aspect to cover the four variants, so all use cases need one shared contract, and its name states that role. The professor's rule «Tiene que tener semántica del problema» (class of 2026-10-16) applies to the classes of layer 1, the concrete use cases and the ports, and they follow it: for example `ApplyMove`, `MoveHistory` and `GameRepository`.
- `«port»` marks an interface of layer 2 that an outer layer implements.
  Ports live in the application layer (decision 25).
  The engine and layer 3 have other interfaces that an outer layer implements, such as `Clock`, `KeyValueStore` and `HealthApi`.
  They carry `«interface»` only.
  `«factory»` and `«repository»` are the stereotypes of the domain design.
  These two stereotypes stay.
  Since #501 no box carries `«aggregate root»`, `«entity»` or `«domain event»` (option C of #497).
  On 2026-12-08 the team removed `«value object»` too (C8 of §11 of [REQUIREMENTS.md](../REQUIREMENTS.md), decision 73).
  `«factory»` and `«repository»` are not in that list: each one names the job of a class that creates objects or saves them, and the statement uses both words (the Abstract Factory of §3.3 and the repositories of §3.4).
  No new mark replaces `«value object»`, and the marks that exist stay.
  The team redrew the class views of [`classes/views/`](classes/views/) on 2026-12-08, and no box or legend of the views or of the diagrams that the tool draws from them carries `«value object»` (decision 73).
  `GameEngine` carries no role label: the text of view 1 names it the Facade of a game (statement §3.3, decision 26).
  A factory box carries `«factory»`, next to `«interface»` on an interface such as `GeometryFactory`, and no role label: the title of its plate names its design pattern, for example `HexGeometry` in the plate `PATTERN · ABSTRACT FACTORY` of view 6.
  A repository port carries `«repository»` next to `«port»`, and a repository adapter carries `«repository»` only.
  A box with no stereotype of the domain design is a piece of a design pattern: the title of its plate or a note of [view-notes.md](view-notes.md) names the pattern (decision 23).
  `GameRepository` carries `«repository»` next to `«port»`: it is the repository of the running game (decision 10).
  The screens, such as `GameScreen`, and `BoardView` are React components of layer 4, not classes.
  No box carries a label for it: a note of [view-notes.md](view-notes.md) says so for each view that draws one.
- The code holds the engine in `src/domain/engine/`, its shared leaves in `src/domain/shared/`, the progress and the levels in `src/domain/progress/`, the achievements in `src/domain/achievements/` (decision 64) and the four variants in `src/domain/variants/`.
  Layer 2 is in `src/application/`, and layers 3 and 4 are in `src/adapters/`, `src/infrastructure/` and `app/`.
  View 2 draws two members that the code adds: `GridTopology.key(c: TCoord): CoordKey`, because the board stores its cells by a key, and a `contains: (c: TCoord) => boolean` parameter on `GridTopology.line()`, so the topology stops the line at the edge of the board.
  `Board.contains(c: TCoord): boolean` exposes the same test.
  `Board.line()` through a coordinate outside the shape yields nothing.
  The `Board` constructor throws a `RangeError` for an initial entry outside the shape and for an entry whose key differs from `GridTopology.key()` of its coordinate.
  It copies each entry, so the caller and the board share no tuple.
  `Piece.translated(offset: TCoord, topology: GridTopology<TCoord>): Piece<TCell, TCoord>` moves the shape through `ShapeNode.translated()`, so a piece moves on the triangle as decision 16 asks.
  Issue #86 closes the primitive types of view 2 (APP-NFR-25): `GridTopology<TCoord, TAxis extends string, TDirection extends string>` and `Board<TCell, TCoord, TAxis extends string>` carry the closed axis and direction unions of each topology, `ring()` takes a `Radius` (a whole number of zero or more), `region()` a `RegionSize` (a whole number of one or more), `rotate()` and `rotated()` a `Turns` (any whole number).
  Each `of()` accepts only a safe integer (`Number.isSafeInteger`) and stores `-0` as `0`, and `key()` returns `CoordKey`, a class of its own since #246 (decision 44).
  Since #207 an axis and a direction are classes with a closed set of instances (decision 45), and `TAxis` and `TDirection` default to `GridAxis` and `GridDirection`.
  `Board` and the shape operations take a topology with any direction, and `BoardSnapshot.board` is a `ReadonlyBoard<TCell, TCoord>`, a board with any axis, so `GameEngine`, `IGameRules` and `BoardState` gain no type parameter.
  Since #416 `GridTopology` names no direction: `TDirection`, `GridDirection`, `neighbor()` and `directions()` are gone, and each topology keeps its direction class private (decision 16).
  The table «Primitive types» of [generic-engine.md](generic-engine.md) gives the reason for each primitive that stays.
  `GamePhase.resume(): GamePhase` ends a pause.
  A phase keeps its name private: `GamePhase.beginTurn(): GamePhase` and `checkAcceptsUndo(): void` throw the `RangeError` that names the phase when the phase refuses a move or an undo, so `GameEngine` does not read the name. Since #634 the phase also gives the two changes of a turn that the engine stored by itself: `beginTurn()` gives the resolving phase in the playing phase, and `abandonTurn(): GamePhase` gives the playing phase back in the resolving phase when a move is rejected or the turn throws.
  `Resolution` is an immutable class that holds an `accepted` flag and the `Outcome`, and no state: `equals()` compares both values (decision 26), and `Outcome` is a class with the closed set of instances `playing`, `victory` and `gameOver` (decision 45).
  `GameEngine` takes its `MatchId` and its `GameId` in the constructor, keeps its phase private with no query (#789), has `resume()`, and takes an optional history, an `IUndoable`, for undo (APP-FR-08, decisions 3 and 27) and an optional timer (decision 19, #234).
  It takes no `GameEventPublisher`: it records its events, and `ApplyMove` takes them with `takeEvents()` and delivers them (#233).
  `SeededPieceSource` takes a `Seed` and builds its own `Mulberry32Random` with `Mulberry32Random.from(seed)`, an engine `RandomSource` with the Mulberry32 generator, so the same seed gives the same pieces.
  A source is immutable: `nextPiece()` gives the next piece, `afterDraw()` gives the next source, and no operation changes the source (decision 51).
  `Mulberry32Random` has `clone()`, which copies the generator state (decision 31).
  A `Seed` holds an integer from 0 to 4294967295, and `Seed.of()` throws a `RangeError` for any other number, so no seed is truncated into another (decision 48).
  `FixedListPieceSource` throws a `RangeError` on a list that holds `undefined`, and it copies its list once and freezes the copy.
  `IRandomSeeded` keeps its `Seed` private, and `isSeededWith(seed)` tells whether the object draws from a seed (#234).
  `BaseGameRules` adds the protected step `noValidMove(state: TState): boolean`, the end check of decision 33, so each variant `evaluate()` reuses it.
  `ProgressRecord` keeps the `GameId` and the `Score` of a result, and the record of a level also keeps its `LevelId`, `Stars`, `Moves` and `ElapsedTime` (decision 56).
  Its fields are private, and `deliverTo()` gives them to a repository of the edge (decision 57).
  `GameResult.of()` and `ProgressRecord.of()` take immutable objects, and each one checks its own value: `Score.of()`, `Stars.of()`, `Moves.of()` and `ElapsedTime.ofMs()` throw a `RangeError` for a number that is not a safe integer of 0 or more (decisions 41 and 42).

## Part 1: the generic engine

`src/domain/engine/`, with its sibling folders `src/domain/shared/`, `src/domain/progress/` and `src/domain/achievements/` (decision 64). It imports no variant and no framework (rules `domain-no-framework` and `engine-no-variants`). Three folder rules keep the four folders free of cycles: `shared-imports-only-shared`, `progress-imports-only-shared` and `achievements-imports-only-shared-and-progress`. Since #499 the engine has subfolders by game concern, and the rule `engine-folders-no-cycle` keeps them free of cycles too ([README of the engine](../../src/domain/engine/README.md)).

### Map of the engine

![Map of the generic engine: the 87 classes by name in eighteen groups, each group with the view that shows its members; the game group holds GameEngine, the Facade of a game, with its parts BoardState, Board and LevelTimer; BoardSnapshot sits in the turn group, and ReadonlyBoard and Cloneable sit in the board group; UndoableCommand and ReversibleGame of #838 sit in the history group with MoveCommand, MoveHistory and RedoableHistory; class-to-class uses join GameEngine to IGameRules, GamePhase, IUndoable, IScoringPolicy and GameEvent, which it records, IVariantFactory to IGameRules, and GeometryFactory to ShapeNode; the lifecycle group draws the inheritance of the phases: PlayingPhase and the abstract RefusingPhase implement GamePhase, ResolvingPhase, PausedPhase and the abstract EndedPhase extend RefusingPhase, and GameOverPhase and VictoryPhase extend EndedPhase; PlayedAction, ActionReceiver, Playable, PlayReceiver, PlayedMove, PlayedUndo and PlayedRedo of #530 stand in their own group, and ILevelReader and ILevelSection of #525 in the group of the section of a level](classes/views/overview-engine.png)

### View 1: the turn

![The turn: GameEngine joins its part BoardState with a filled diamond and receives the timer, an ITimed, with a use named timer 0..1, and ITimed is a reference box; BoardState declares no board member, because each variant state keeps its Board;
GameEngine, the Facade of a game, runs each turn through IGameRules, whose playTurn() is the template method of BaseGameRules, and scores with IScoringPolicy, the two interfaces of the Strategy plate; GamePhase stands in the State plate, IUndoable in the Command plate and GameEvent in the Observer plate;
it records the GameEvent objects of its turns, and ApplyMove takes them with takeEvents(); each turn returns a Resolution, an immutable class that carries an Outcome, the class with the closed set playing, victory and gameOver;
BoardState creates BoardSnapshot, the immutable photo of the Memento pattern that the scoring reads and each MoveCommand keeps, and IScoringPolicy reads the photos through the type alias SnapshotOf; Score is the class of the score and of the points of a turn; GameEngine goOnFrom() takes the time of a saved game and isInProgress() tells if a player can continue it (#531); GameEngine accepts() and IGameRules accepts() ask about a move and play no turn (#291), and so do spacesClearedBy() of the two (#825)](classes/views/engine-1-turn.png)

### View 2: board and pieces

![Board and pieces: Board<TCell, TCoord, TAxis> in the Iterator and Prototype plate, Piece with its ShapeNode shape, GridTopology<TCoord, TAxis> with every coordinate calculation in the Strategy plate, and ShapeNode, CellNode and ShapeGroup in the Composite plate](classes/views/engine-2-board.png)

### View 3: undo and redo

![Undo and redo: the Command and Memento plate holds MoveCommand, which keeps its move, its receiver ReversibleGame and the photos before and after the move, and has execute(), undo() and redo(); UndoableCommand, the interface that MoveCommand implements and that MoveHistory keeps as done and RedoableHistory as undone (#838); the IUndoable, IRedoable and ITimed capabilities, and LevelTimer, with its own LevelTimerId, which keeps its start and its stop as ClockReading values; a second Command plate holds the replay of a game (#530): PlayedAction, which PlayedMove, PlayedUndo and PlayedRedo implement, ActionReceiver and Playable; LevelTimer goes on from a saved time with goOnFrom() (#531), and rollbackPoint() gives its start and its stop back when a turn throws (#866)](classes/views/engine-3-history.png)

### View 4: piece sources, scoring and progress

![Piece sources, scoring and progress: three Strategies, the ScoringDecorator and the class Score; HighScoreProgress and LevelProgress implement IProgressModel and record each GameResult in a GameProgress, and LevelProgress counts the stars with the star rule of its level, IStarsByMoves or IStarsByMovesAndTime; a note of view-notes.md says why one IProgressModel contract serves both models (#635)](classes/views/engine-4-sources.png)

### View 5: wiring a variant

![Wiring a variant: IVariantFactory creates the rules, piece source, scoring and board; LevelDefinition, the data of one level file, directs ILevelBuilder, the game events, the Clock and RandomSource interfaces of the engine, the MatchIdGenerator, which gives the MatchId of each new match, the local ids that keep that MatchId (the GameStateId of its state, the BoardId of its board and the LevelTimerId of the timer of a timed game), and GameFactory, the factory of a whole game, which creates the started GameEngine and gives the progress model of its variant (#523); LevelDefinition keeps the section of the file as an ILevelSection, and ILevelReader gives each part of it to the builder (#525); a UML note gives the order of the build steps of LevelDefinition.buildWith(): withTopology(), read() of the section reader and build(); GameEnded extends the abstract GameEvent, keeps its fields private and carries the final Score; two notes say why GameFactory has no line to the game events, the Clock and the RandomSource; ChooseLevelCopies, the service of layer 1 that chooses the copy of each level by DS-11, uses LevelDefinition (#564); LevelDefinition gives the parts of of() to a receiver with deliverTo() (#531)](classes/views/engine-5-factory.png)

### View 6: geometry and board

![Geometry and board: GeometryFactory with HexGeometry, SquareGeometry and TriangleGeometry in the Abstract Factory plate, each with the coordinate and the topology that it creates, HexTopology, SquareTopology and TriangleTopology with their GridTopology interface, TopologyId, the axis classes and the internal direction classes of the three topologies, and BoardBuilder, the builder of the board, in the Builder plate](classes/views/engine-6-geometry.png)

### View 7: the rules template

![The rules template: the abstract BaseGameRules implements IGameRules and holds playTurn() as a template method; resolve() and playTurn() return a Resolution, an immutable class with two private fields that answers wasAccepted(), endsTheGame(), phaseAfter() and leadsTo(); TimedRulesDecorator wraps any IGameRules, times the game in playTurn() and passes validMoves(), accepts() (#291) and spacesClearedBy() (#825), the other members of IGameRules, to its inner rules; the steps of BaseGameRules are protected](classes/views/engine-7-rules.png)

## Part 2: the four variants

`src/domain/variants/<variant>/`. Each variant imports the engine and never another variant (rule `variants-isolated`).

### Map of the variants

![Map of the four variants: one column per variant and one row per engine type, with every variant class by name, and in the events row the events that the sound and the animation read: LinesCleared and PiecePlaced of Lines, PieceFitted of Fit, StackCleared, StackPlaced and RunTransferred of Sort, TileMerged, TilesSlid and TileAdded of Merge (#293, #699)](classes/views/overview-variants.png)

### Hexa Lines

![Hexa Lines: in the Decorator plate, ComboMultiplierDecorator extends ScoringDecorator with a «bind» use that binds TState to LinesState, and it binds no inner type; LinesRules and LinesScoring stand in the Strategy plate, and LinesFactory in the Abstract Factory plate; LinesState joins the reference box of Board with the use board 1](classes/views/variant-1-lines.png)

### Hexa Fit

![Hexa Fit: FitLevelBuilder builds and checks each FitLevel, with one public step for each part of the level (#525); each of the three moves says its kind to a FitMoveReceiver (#531)](classes/views/variant-2-fit.png)

### Hexa Sort

![Hexa Sort: stacks of colors, cascades and levels; SortFactory keeps a Clock and gives each game a LevelTimer since #46; SortRules keeps its GoalRun, and ColorStack tells if its top run reaches it (#524); PlaceStack gives its slot and its cell to a PlaceStackReceiver (#531); SortLevelBuilder builds each SortLevel with one public step for each part of the level (#525)](classes/views/variant-3-sort.png)

### Hexa Merge

![Hexa Merge: MergeRules with the bounded generic TCell extends IMergeable; MergeFactory keeps its MergeSettings](classes/views/variant-4-merge.png)

| Variant    | `TCell`                              | `TMove`                                    | `TState`                | Undo                        | Piece source                           | Progress                   |
| ---------- | ------------------------------------ | ------------------------------------------ | ----------------------- | --------------------------- | -------------------------------------- | -------------------------- |
| Hexa Lines | `Color` of the engine                | `PlacePiece`                               | `LinesState`            | none                        | `SeededPieceSource`                    | `HighScoreProgress`        |
| Hexa Fit   | `PieceId`                            | `FitMove`: place, remove or rotate a piece | `FitState`              | `RedoableHistory`, no limit | `FixedListPieceSource`                 | `LevelProgress` with stars |
| Hexa Sort  | `ColorStack` of engine `Color` tiles | `PlaceStack`                               | `SortState`             | none                        | seeded or fixed, chosen per level (A4) | `LevelProgress` with stars |
| Hexa Merge | `MergeTile`, an `IMergeable`         | `Slide`                                    | `MergeState<MergeTile>` | `MoveHistory`, limit 1      | `SeededPieceSource`, tiles of 2 or 4   | `HighScoreProgress`        |

The variant classes stay generic over `TCoord`, like the engine, so a variant runs on any geometry (decisions 16 and 17). Each variant class that names `TCoord` declares it in its template box. Each variant factory keeps the `GeometryFactory<TCoord>` it receives in its `geometry` attribute. The player chooses the figure on the home screen, and the composition root gives the family of that figure to each variant factory (decision 18, #171), so a running game binds `TCoord` to the coordinate of that family. In a lollipop binding, a variant state such as `LinesState` stands for `LinesState<TCoord>`. Hexa Lines and the other game names stay as display names. The class names drop the `Hexa` prefix.

## Part 3: the use cases

`src/application/`, layer 2. It imports only `src/domain/` and `src/application/` (rule `application-imports-only-domain`), and never `src/domain/variants/` (rule `application-no-variants`). Each use case names the requirement it serves. Since #500 the use cases sit in one folder per group, with the ports in `ports/` and the aspects in `aspects/`, and the rule `application-folders-no-cycle` keeps the folders free of cycles ([README of the use cases](../../src/application/README.md)). The name of a view ends with the name of its folder: `uc-2-game` for `game/`, `uc-3-progress` for `progress/`, `uc-4-account` for `account/`, `uc-6-achievements` for `achievements/`, `uc-7-leaderboard` for `leaderboard/` `uc-8-levels` for `levels/` and `uc-9-settings` for `settings/`. The folders `ports/` and `aspects/` hold no use case, so they have no view of their own. The views `uc-1-contract` and `uc-5-results` are the views of the root files: `uc-1-contract` shows `use-case.ts` and its aspects, and `uc-5-results` shows `result.ts`.

### Map of the use cases

![Map of the use cases:
the 137 classes of layer 2 in nine groups, SoundSwitch of #50 among the output ports, LoadSettings of #163 and LoadAccount and SignOut of #462 among the account and settings use cases, KeepSavedGame of #531 among the game use cases and SavedLevelGame, SavedGameKeeper, KeptAnswer, KeepSavedGameRequest and KeptSavedGame among the models, FindSavedGame and ContinueSavedGame of #530 among the game use cases with the port ContinuableSavedGame and FindSavedGameRequest, FoundSavedGame, ContinueSavedGameRequest and SavedPlay among the models, EndSavedGame of #529 among the game use cases, the ports SavedGame, SavedGameTurn and PendingScores among the output ports and SavedGameScore, SavedGameNotes, SavedEnd, EndSavedGameRequest and EndedSavedGame among the models, FinishGame of #518 among the game use cases and FinishGameRequest, FinishedGame, NextChoice, PlayedGame, PendingSync, SignInSync and SignedIn of #518 among the models, PlayedCopy of #523 among the models and its port PlayedCopies among the output ports, LevelList of #307 and ProgressSummary of #519 among the models, CountMoveEvent of #557 among the achievements with CountMoveEventRequest among the models, AchievementCounterRepository of #363 among the output ports, AccountFailure of #45 among the models, SyncProgress of #46 among the progress use cases with its ports AnonymousProgress and ProgressGateway among the output ports and SyncProgressRequest, SyncFailure and ProgressOwner among the models, AnonymousAdoption of #565 among the progress use cases, a last group with the game use cases PauseGame, ResumeGame, ReadPlayTime and PreviewMove of #295, #685, #291 and #715, OpenGame, ContinueOrStartGame and StartNewGame of #627, CountStars of #712 and SaveOwnedProgress, the ports AnonymousCounters of #467 and DeviceSavedGames of #532, and the requests, answers, codes and receivers that no other group names, with LoadProgressRequest, UndoMoveRequest, RedoMoveRequest and FailureCode, the achievements of #188 among them, with LevelDefinition, LevelStatus, AchievementGoal, LevelsWon, EveryLevelWon, BestCountReached and TotalCountReached of layer 1 as gray chips, each group with the view that shows its members;
GetGlobalLeaderboard and GetLevelLeaderboard of #47 among the progress use cases with their port LeaderboardGateway, and their requests, Leaderboard, LeaderboardRow, LeaderboardRecord and LeaderboardFailure among the models;
the aspect chips carry aspect, and UseCaseAspect carries abstract · aspect (#345);
UseCaseAspect, StartGame, SaveProgress, LoadProgress and Register implement UseCase, and RedoMove, GetLevelLeaderboard and UpdateSettings keep an output port](classes/views/map-3-usecases.png)

### View 3.1: the use case contract and its aspects

![The use case contract: every use case implements UseCase, as SyncProgress does with its binding to SyncProgressRequest and void (#46), and the composition root wraps each one through decorate(); a note of view-notes.md lists the aspect chain of each use case from the outside in, with LoggingAspect outside SessionAspect so that the log keeps each call that the session rejects (#344); the aspect decorators wrap it for logging and the session; UseCaseAspect carries «abstract» «aspect», and LoggingAspect and SessionAspect carry «aspect» (#345); LoggingAspect reads the engine Clock before and after the call and puts the duration in its one entry (#343); SessionAspect of #481 requires a session before the two leaderboard use cases of #47 and clears a refused session, also for SyncProgress; the Logger port takes a UseCaseLogEntry, which carries the duration of the call, the failed deliveries of a success and the failed write of a saved game (#529)](classes/views/uc-1-contract.png)

Since D27 in [REQUIREMENTS.md](../REQUIREMENTS.md) (#325), `SaveProgress` and `ListLevels` need no session. Since #46 `SyncProgress` reads the session through the `SessionStore` port and sends nothing with no session (decision 66). Since #47 `GetGlobalLeaderboard` and `GetLevelLeaderboard` read it the same way (decision 67). Since #481 `SessionAspect` requires the session before both leaderboards and clears a session that the backend refuses, also for `SyncProgress` (decision 69). The app does not authorize: the backend checks the token. Each use case still reads the session, because its gateway needs the token. This view draws `SyncProgress` and its realization of `UseCase` since #46 (#338). View 3.3 and flow 2 draw the ports of `SyncProgress`.

### View 3.2: playing a game

![Playing a game: StartGame, ApplyMove, UndoMove and RedoMove over the GameRepository port and the engine; StartGame also keeps the GameFactories port, which gives the GameFactory of the chosen level, and the LevelRepository and ProgressRepository ports, which refuse a locked level; ApplyMove also keeps the GameEventPublisher port, its ContinueOffer port, and its MoveResult carries the failed deliveries; above them, SavedGameScore for a game with no levels (#529) and SavedLevelGame for a game with levels (#531) implement SavedGameKeeper and keep the SavedGame port, whose turns are SavedGameTurn, and answer SavedGameNotes; ApplyMove, UndoMove and RedoMove keep a SavedGameKeeper as savedGame, and the EndSavedGame use case ends through it a saved game that the player does not continue; StartGame also keeps the RandomSource of the engine; below, FindSavedGame and ContinueSavedGame keep the ContinuableSavedGame port, which returns a SavedPlay (#530), and KeepSavedGame writes the running game through its SavedGameKeeper (#531); SavedGameTurn gives wroteRecordOf() and recordOf(), which returns a StoredRecord with its RecordedLevel, and SavedLevelGame keeps the GameRepository (#627); a zone holds OpenGame, ContinueOrStartGame and StartNewGame, which chain those use cases, and the answer OpenedGame (#627); a last zone holds PauseGame and ResumeGame (#295), ReadPlayTime with the ElapsedTime that it answers (#685) and PreviewMove with its PreviewMoveRequest and its answer MovePreview (#291), each over the GameRepository port](classes/views/uc-2-game.png)

`PauseGame` and `ResumeGame` (#295) are also game use cases over the `GameRepository` port, drawn in the last zone of the image: each one takes the running engine and calls `GameEngine.pause()` or `resume()`, and answers `void` (decision 19).

`ReadPlayTime` (#685) is a game use case over the `GameRepository` port too, drawn with the `ElapsedTime` of layer 1: it takes the running engine and answers `GameEngine.elapsedTime()`, an `ElapsedTime` for a timed game and `undefined` for another game (decisions 19 and 27).

`PreviewMove` (#291) is a game use case over the `GameRepository` port too, drawn with its `PreviewMoveRequest` and its answer `MovePreview`: its request holds the moves of one drop in order of preference, and it answers the position of the first move that `GameEngine.accepts(move)` takes, or none, with the spaces that this move would clear (#825), and plays no turn (decision 72).

`FinishGame` (#518) is also a game use case, and this view does not draw it. It keeps no `GameRepository`: it works over the `UseCase` ports of `SaveProgress`, `ListLevels` and `SyncProgress` and over its `GameEnd` (#704, which the map of the layer 2 classes draws), so [flow 2](#flow-2-save-progress) draws it with its members.

### View 3.3: progress and levels

![Progress and levels: SaveProgress, LoadProgress and ListLevels over their repository ports; SaveProgress also takes the PlayedCopy of the running game from the PlayedCopies port (#523); LoadProgress reads the progress of the game of its request, with the pending scores of the optional PendingScores port (#529), and returns its ProgressSummary, a plain read record with the score of the high score [0..1], or undefined when the game has none (#181, #410, #519); ListLevels, LevelList and LevelSummary are reference boxes of view 3.8, which draws them (#503), and ListLevels keeps LevelRepository, which also names the unavailable levels with unavailable() (#307);
LevelStatus in layer 1 gives the levels of one figure with their status with ofFigure(), gives the completed levels with completedOf() (#524) and reads GameProgress; LevelRepository lists the levels of a game with list() and names its unavailable levels with unavailable() (#307);
ProgressRepository gives the ProgressOwner with owner(), the last signed-in user or the anonymous owner, and loads and updates GameProgress of that owner in one queue per key, the one object of a game with the high score and the best result of each level, which gives the stars of a level and, with bestScore(), the score of the high score (#519);
AchievementCounterRepository loads and saves AchievementCounters, the counters of the achievements of one game, saved apart from the progress, with a best count and a total, each an AchievementCount (#363);
SyncProgress (#46) reads the session through SessionStore, merges the anonymous progress into the owner of the session through mergeAnonymousInto() of AnonymousProgress, loads the progress and merges the answer through load() and update() of ProgressRepository, and sends the progress through ProgressGateway, which throws a SyncFailure;
AnonymousAdoption (#565) keeps ProgressRepository and AnonymousProgress, the AnonymousCounters port (#467), the DeviceSavedGames port (#532) and the id of each registered game, and merges the anonymous progress and counters into the progress of an account, and the saved games with whenASessionOpens(owner, previousOwner), when a session opens and at app start, with intoThePreviousOwner() and atAppStart();
GameProgress merges another progress of its game with mergeWith() and gives withTimedResultsOnly(), the progress that SyncProgress sends; a note of view-notes.md names the leaderboard use cases of view 3.7 (#47)](classes/views/uc-3-progress.png)

### View 3.4: account and settings

![Account and settings: Register, Login, LoadAccount, SignOut, UpdateSettings and LoadSettings over the AccountGateway, SessionStore and SettingsStore ports; LoadAccount answers the kept Session, which holds an optional username, and SignOut signs the player out through signOut() (#462); UpdateSettings takes an UpdateSettingsRequest with only the setting that the player chose (#645, #729); Register and Login also keep an optional AnonymousAdoption, so a sign-in merges the progress played with no account into its user (#46, #565); they answer SignedIn and keep an optional SignInSync for its pending sync (#518); AccountGateway returns a Session and rejects with an AccountFailure; SessionStore reads, writes and clears the session and gives owner(), the user of the last sign-in, and SessionAspect of view 3.1 clears the token when the backend refuses it, which keeps the owner (#46, #481)](classes/views/uc-4-account.png)

### View 3.5: results and response models

![Results and response models: UseCase returns the generic Result, whose error type defaults to UseCaseError, whose code is one literal of the FailureCode enumeration, and ApplyMove builds MoveResult, the plain response model, which since #529 also holds the optional saveFailure of a saved game and the optional sync of a game with no levels; FinishGame, a reference box of flow 2, builds FinishedGame, its plain answer with the stars, the high score and the record ribbon (#518, #713)](classes/views/uc-5-results.png)

The `Result` box sums up two declarations of `src/application/result.ts`: the union type `Result<T, E>`, which is `{ ok: true, value }` or `{ ok: false, error }`, and the companion object `Result` with `success()` and `failure()`. The box draws the union as one class with the three fields, and the two creators of the object as static operations. A note of [view-notes.md](view-notes.md#uc-5-results) says the same.

### View 3.6: achievements

![Achievements: AchievementsScreen in layer 4 keeps the AchievementsPresenter of its hook; the presenter keeps the UseCase port and an AchievementsViewModel with two AchievementSection values; ListAchievements keeps LevelRepository, ProgressRepository, which gives the owner with owner() and its progress with load(owner, gameId) (#46), AchievementCounterRepository and a list of Achievement values, each with an optional AchievementGoal of layer 1 that LevelsWon, EveryLevelWon, BestCountReached and TotalCountReached implement, and returns one AchievementSummary per achievement; LevelsWon and EveryLevelWon count the completed levels that LevelStatus.completedOf() of layer 1 gives (#524); AchievementCounterRepository loads the AchievementCounters of layer 1 that AchievementGoal reads (#364); CountMoveEvent implements UseCase with CountMoveEventRequest and void, keeps AchievementCounterRepository as counters and loads and saves the counters of the game of one event of a move (#557); each counter has an owner, and the AnonymousCounters port of the same repository merges the counters of the anonymous owner into an account (#467)](classes/views/uc-6-achievements.png)

### View 3.7: leaderboards

![Leaderboards: GetGlobalLeaderboard and GetLevelLeaderboard (#47, APP-FR-14), one input port per board as hexablock-api#218 decided, each implementing UseCase with its request and Leaderboard; both keep the SessionStore port of view 3.4 as sessions and the LeaderboardGateway port as gateway; LeaderboardGateway gives the global board of a game with globalBoard(session, gameId) and the board of a level with levelBoard(session, gameId, levelId), returns a Leaderboard and throws a LeaderboardFailure with its code; a Leaderboard holds LeaderboardRow values in the order of the backend, each with the rank of the backend, the username and a LeaderboardRecord, the union of a score, a standing and the result of a level](classes/views/uc-7-leaderboard.png)

Decision 67 gives the reasons. `ApiLeaderboardGateway` of layer 3 implements the port, and `LeaderboardPresenter` calls both use cases: the map of Part 4 and views 4.2 and 4.4 name them.

### View 3.8: levels

![Levels: ListLevels keeps the LevelRepository and ProgressRepository ports as levels and progress, takes a ListLevelsRequest with the GameId and the figure, and returns a LevelList (#307); a LevelList holds one LevelSummary per level of the figure, the LevelId of each unavailable level, the stars that its levels keep as Stars (STA-07) and the count of its completed levels as an AchievementCount (LVL-18, #679); a LevelSummary holds the LevelId, the LevelStatus of layer 1, the optional Stars of a completed level and offersLeaderboard (LEA-05, #576); CountStars keeps the UseCase port of ListLevels as listLevels, takes a CountStarsRequest with the GameIds of the map and the figure, and returns a StarTotal, the sum of the stars of each game (STA-08, #712)](classes/views/uc-8-levels.png)

`src/application/levels/` holds `ListLevels`, `CountStars`, `LevelSummary` and `LevelList`. Issue #503 gave the folder its own view: before it, view 3.3 drew `ListLevels` and its answer, and now view 3.3 only references them. [Flow 2](#flow-2-save-progress) draws `FinishGame`, which asks `ListLevels` through the `UseCase` port.

### View 3.9: settings

![Settings: LoadSettings reads the settings of the device and UpdateSettings saves a choice, each keeping the SettingsStore and SoundSwitch ports as settings and sound and returning Settings; UpdateSettings takes an UpdateSettingsRequest with an optional Language and an optional muted flag; Settings holds a private Language, an enumeration of es and en, and a private muted flag, gives withLanguage() and withMuted() new Settings, applyTo() a SoundSwitch and deliverTo() a SettingsReceiver; its initial value is Spanish and not muted (APP-FR-10, APP-FR-11, #163, #50, #645)](classes/views/uc-9-settings.png)

`src/application/settings/` holds `LoadSettings` and `UpdateSettings`; `Settings`, `Language` and `SettingsReceiver` live in `ports/` with `SettingsStore` and `SoundSwitch`. Issue #503 gave the folder its own view, so each use case folder has a view whose name ends with its name. View 3.4 still draws the two use cases with the account use cases. `LocalSettingsStore` of layer 3 implements `SettingsStore`, and `AudioManager` of layer 4 implements `SoundSwitch` (view 4.3).

## Part 4: adapters, presenters and drivers

Layer 3, `src/adapters/`, and layer 4, `src/infrastructure/` and `app/`. Layer 3 imports only layers 1 and 2 and its own code (rule `adapters-imports-only-inner-layers`). Since #779 its adapters form two groups that import no direct dependency of the other one: presentation (presenters, view models, state and move mappers, the slide ways, the screen layout and the texts) and data (repositories, saved records, move codecs, section readers, stores, session, logger and the HTTP side), with `delivered.ts` shared and the event bus family and `LevelGameFactories` as wiring of neither ([layers.md](layers.md#the-two-groups-of-layer-3)). Layer 4 has no dependency rule yet ([layers.md](layers.md)). Every class that implements an output port of layer 2 lives in layer 3, `AudioManager` excepted, and layer 4 keeps only the frameworks and the glue code: the routes and the components, the drivers, the configuration and the composition root. [The rule of layers 3 and 4](layers.md#the-rule-of-layers-3-and-4) names each part of layer 4 that implements a port. The HTTP repositories and gateways and their DTO mapper live in layer 3, `src/adapters/api/`, and implement the ports of layer 2 over the transport interfaces of that folder. `ApiClient` in layer 4 is their driver (decision 22).

### Map of the adapters, presenters and drivers

![Map of layers 3 and 4: routes, the board with its figure layouts, drivers with SequentialMatchIds and DeviceSecretStore, sound with AudioManager, SoundPlayer and DeviceSoundPlayer (#50), the HTTP client ApiClient, the driver, and the composition root with GameRegistry and ScreenServices in layer 4;
presenters, view models, state mappers, events with GameEventBus and AchievementCounterListener, the local repositories with LevelGameFactories and SessionManager (#45), the driver interfaces KeyValueStore and SecretStore, and the HTTP repositories with ApiProgressGateway (#46), ApiLeaderboardGateway (#47), ApiDtoMapper, ApiFailure and the transport interfaces HealthApi, ProgressApi, AccountApi, LeaderboardApi and LevelsApi in layer 3 (#404);
CombinedLevelRepository (#48) stands with the local repositories, ApiLevelRepository and LevelsApi (#48) with the HTTP repositories, and UnavailableSection (#307) with the view models; LeaderboardScreen, LeaderboardPresenter and LeaderboardViewModel of #47 stand with the routes, the presenters and the view models;
class-to-class lines join GameScreen to BoardView and GamePresenter, GamePresenter to StateMapper, DeviceKeyValueStore and LocalProgressRepository to KeyValueStore, and DeviceSecretStore to SecretStore; LocalAchievementCounterRepository of #363 stands with the local repositories;
LevelSelectorViewModel of #173 stands with the view models;
MoveMapper and the four move mappers of #405 stand in their own group of layer 3, with MoveCodec, LinesMoveCodec and MergeMoveCodec of #530 and FitMoveCodec and SortMoveCodec of #531; SavedGameUseCases of #530 stands with the presenters; LocalGameRepository and LocalPendingScores of #529 stand with the local repositories; LevelFileSection, FitSectionReader and SortSectionReader of #525 stand in the group of the level file; RegisteredGame, GameKind, LevelGameKind and EndlessGameKind of #808 stand in the game kind group of layer 4](classes/views/map-4-adapters.png)

### View 4.1: presenting a game

![Presenting a game: GameScreen, which stands for the route and the GameStage that it renders, and the board in layer 4, where BoardView keeps the CellRenderer of the variant and the BoardLayout of the figure, keeps an optional BoardMotion (#293) and, since #291, gives a BoardTarget through its ref; GamePresenter, which since #530 keeps the SavedGameUseCases, asks the player about a saved game, since #531 writes it again, since #627 calls one use case for each answer of the player, since #809 takes its collaborators as one GamePresenterCollaborators object with a name for each, since #291 asks the rules about a dragged piece with onPreview() and since #295 keeps the PauseUseCases that serve the pause sign, GameViewModel, the state mappers and BoardLayout, which HexLayout, SquareLayout and TriangleLayout implement, in layer 3, where ResultPresenter keeps the UseCase port of FinishGame; a note of view-notes.md says that, since #707, every collaborator of GamePresenter is required, so a part that a root may lack is a null object, and that withDefaultAnswers() gives the optional methods of StateMapper their default answer; absent-collaborators holds the null objects noSavedGame(), NO_BEST_SCORE and NO_ACCOUNT that GamePresenter gets for a part that a root lacks, and StateMapper shows its three optional methods messageOf(), shakesScreen() and animationOf()](classes/views/ad-1-presenter.png)

Since #295 `GamePresenter` also keeps `PauseUseCases`, the ports of `PauseGame` and `ResumeGame`, and `GameStage` renders `PauseSign` over the stage while the view model holds `pauseSign`. View 4.1 draws `PauseUseCases` with `GamePresenter`, which keeps it as `pauseUseCases` and answers `onPause()` and `onResume()`; it does not draw `PauseSign`, and decision 55 describes the sign. The second pull request of #295 adds no use case and no port: `GameStage` renders `EntryCard` of layer 4 with the `entry` of `GameChoice`, and the curtain between two routes lives in `CurtainProvider` of layer 4. `GameChoice` gains `entry`, an `EntryModel` of layer 3 with the `verb` and the `line` of the game, which `HomePresenter` reads from the keys `game.<id>.verb` and `game.<id>.line`. The image of this view draws neither `GameChoice` nor `EntryModel`.

Since #678 `GamePresenter` of a game with no levels also keeps `BestScoreSource`, a `UseCase` that reads the record of its game: the root binds the one `LoadProgress` to the id of that game (a game with levels has `NO_BEST_SCORE`, which always fails, so it shows no best). It reads the high score after a game starts and after each accepted move, undo and redo, so the use case gives the higher of the stored and the pending score (SAV-06) and the presenter compares no scores. `GameStage` shows it as `best` in its `ScoreSign`. The view model also gives `moves`, the move count of `MoveResult`, only for a game that counts its moves, Hexa Fit and Hexa Sort (decision of #321), and the sign shows it with the time in place of the score. View 4.1 draws `BestScoreSource` as the `bestScore` of `GamePresenter`, `NO_BEST_SCORE` in the box of the null objects, and `best` and `moves` in `GameViewModel`; it does not draw `ScoreSign`.

Since #294 the view model of an accepted move gives `points`, from `MoveResult.points`, when the move scored, and `shake` when the optional `StateMapper.shakesScreen(events)` says that its message shakes the screen: `LinesStateMapper` says so for a combo of 3 lines or more. `ResultViewModel` gives `celebrate` for a victory or for the `newRecord` of `FinishGame`, and its ribbon says «¡Nuevo récord!» with no value on a new record of a game with no levels. The optional `CellRenderer.colorOf(cell)` gives the color of a stone, so the pieces of a cleared space take it: `LinesCellRenderer` and `SortCellRenderer` give it. Layer 4 draws the effects from these values only: `MoveEffects` over the board, `ComboSticker`, `ShakingScreen`, `useCountTo()` on the score sign and `Confetti` on the result sign. View 4.1 draws `points` and `shake` in `GameViewModel` and the three optional methods of `StateMapper`; it does not draw `ResultViewModel`, `CellRenderer.colorOf()` or these components of layer 4.
A rejected move keeps its failure text in `GameViewModel.error` and its shake step: `GameStage` shows that text on `RefusalSign`, a small `WoodSign` that leaves by itself after 1.5 s, in place of the line below the board, and plays `invalid` through `ScreenServices.invalid()`. The presenter does not change for it.

### View 4.2: repositories

![Repositories: LocalProgressRepository in layer 3 implements the ProgressRepository and AnonymousProgress ports of layer 2 over KeyValueStore with owner(), load(), update() and mergeAnonymousInto(), keeps SessionStore for the owner of the key and keeps one queue per key;
ApiProgressGateway in layer 3 implements the ProgressGateway port over the transport interface ProgressApi with ApiDtoMapper, and ApiClient in layer 4, the driver, implements ProgressApi (#46); LocalAchievementCounterRepository in layer 3 keeps the same KeyValueStore and implements the AchievementCounterRepository port (#363) and, with mergeAnonymousInto(), the AnonymousCounters port (#467);
CombinedLevelRepository in layer 3, one repository that joins two sources of the LevelRepository port, the bundled one and the backend one, and with BundledLevelRepository and ApiLevelRepository it implements LevelRepository and its unavailable() (#307);
ApiLevelRepository keeps the last good answer of GET /v1/levels and starts one refresh() at a time over the transport interface LevelsApi, which ApiClient implements (#48, decision 68); below them, LocalGameRepository inherits from InMemoryGameRepository and implements SavedGame, and LocalPendingScores implements PendingScores, both over KeyValueStore (#529); LocalGameRepository also implements ContinuableSavedGame and keeps a MoveCodec (#530), and a level record holds its played copy (#531)](classes/views/ad-2-repositories.png)

Since D27 in [REQUIREMENTS.md](../REQUIREMENTS.md) (#325), only `LocalProgressRepository` implements the `ProgressRepository` port, and the progress reaches the backend through the gateway port of `SyncProgress`. Since #46 `ApiProgressGateway` implements that port, `ProgressGateway`, and `LocalProgressRepository` also implements `AnonymousProgress` (decision 66). Flow 2 and this view draw both.

### View 4.3: game events and sound

![Game events and sound: in the Observer plate, GameEventBus implements the GameEventPublisher port of layer 2, which publishes the GameEvent of layer 1, and keeps its GameEventListener objects as listeners 0..*; AchievementCounterListener, the first listener, gives each event of a move that counts to the use case CountMoveEvent through the UseCase port (#362, #557); AudioManager, the audio facade of layer 4, implements GameEventListener and the SoundSwitch port of layer 2, plays the cues of the animation steps with playCues() (#699) and plays through SoundPlayer, which DeviceSoundPlayer implements, in the Facade plate (#50)](classes/views/ad-3-events.png)

### View 4.4: wiring

![Wiring:
CompositionRoot in src/infrastructure/composition-root.ts creates SeededRandomSource and SequentialMatchIds once, receives ApiClient, the transport that implements AccountApi, ProgressApi, LeaderboardApi and LevelsApi, keeps GameRegistry and the LevelRepository, a CombinedLevelRepository over BundledLevelRepository and ApiLevelRepository with the transport (#48), and creates the one GameEventBus, ConsoleLogger, LevelGameFactories and LocalProgressRepository in layer 3, keeps that LocalProgressRepository as progress, and gives ListAchievements, whose goals live in layer 1, and loadProgress(), the one LoadProgress of every game (#181, #410), and listLevels(), the one ListLevels of the level selector, which returns a LevelList (#173, #307); it implements ScreenServices, the closed interface of the screens (#411); over the same store it creates one LocalAchievementCounterRepository and gives it to CountMoveEvent, which the counter listener of the bus calls (#363, #557), and to ListAchievements (#364);
it creates the one SessionManager in layer 3 for Register, Login, LoadAccount and SignOut (#45, #462) and gives it to LocalProgressRepository, which implements ProgressRepository and AnonymousProgress and keeps one queue per key, and with the store it builds one AnonymousAdoption over that repository in its two roles and the id of each game and gives it to Register and Login, so a sign-in merges the anonymous progress (#46, #565);
it creates the one ApiDtoMapper and ApiProgressGateway over ApiClient as ProgressApi, builds SyncProgress once through decorate() over SessionManager, LocalProgressRepository and that gateway, and gives it to the FinishGame of each game session and to Register and Login (#46, #518);
for the leaderboards it creates ApiLeaderboardGateway over ApiClient as LeaderboardApi with the same mapper and builds GetGlobalLeaderboard and GetLevelLeaderboard through decorate() for the LeaderboardPresenter of leaderboardPresenter() (#47); AudioManager, which the root creates over the native player of its drivers, has a single scope the same way (#50); a note of view-notes.md says that the root builds the saved game of each game and figure (#529, #531), and another that each StartGame takes the one SeededRandomSource and that the root gives each game its MoveCodec, FindSavedGame, ContinueSavedGame and KeepSavedGame (#530, #531), and another that, since #707, the root builds the use cases of each game, of the account and of the leaderboards with buildGameUseCases(), buildAccountUseCases() and buildLeaderboardUseCases(), each in its own file, drawn as the boxes game-use-cases, account-use-cases, leaderboard-use-cases and decorate, and buildGameUseCases() creates the InMemoryGameRepository of each game, which keeps the played copy of its running game (#523); the root also creates the AnonymousAdoption of view 3.3 over the local repositories for Register and Login (#565), and the root reads the WorldLook of each game with gameTone() (#720); since #808 RegisteredGame stands next to GameRegistry, which keeps it as games, and RegisteredGame keeps WorldLook as tone and the GameKind of its game as kind, which LevelGameKind, the kind of Fit and Sort, and EndlessGameKind, the kind of Lines and Merge, implement; a note of view-notes.md says that the root asks the kind for the GameEnd of FinishGame, the keeper of the saved game, the best score and the route of gameRoute(); since #809 the game-use-cases box holds buildGameUseCases() alone, because GameUseCases holds the saved game of a game in one optional savedGame, a SavedGameParts, and registered() takes the optional levels, offer and codec of a game as one last OptionalGameParts](classes/views/ad-4-wiring.png)

### View 4.5: move mappers

![Move mappers: GamePresenter keeps the MoveMapper of its game as moves; in the Strategy plate, LinesMoveMapper, FitMoveMapper, SortMoveMapper and MergeMoveMapper implement MoveMapper with a «bind» of TIntent and TMove, and each one turns the intent of the move controls of its game into the move of its variant in layer 1: PlacePiece, FitMove, PlaceStack and the Slide of the chosen way (#405); below, the MoveCodec strategy of the saved game, which LinesMoveCodec, FitMoveCodec, SortMoveCodec and MergeMoveCodec implement (#530, #531); at the bottom, LevelFileSection implements ILevelSection of layer 1, and in a Strategy plate FitSectionReader and SortSectionReader implement ILevelReader and fill FitLevelBuilder and SortLevelBuilder (#525)](classes/views/ad-5-moves.png)

## Use case flows

One use case can cross every layer. [flows.md](flows.md) follows one call through the layers: a class view of that use case only, and a UML sequence diagram with the same class names. It draws one flow for each distinct path and names the path that each other use case follows.

### Flow 1: apply a move

![ApplyMove flow: GameScreen in layer 4; GamePresenter, which keeps its StateMapper, its MoveMapper and the GameView that attaches, GameViewModel and InMemoryGameRepository in layer 3; UseCase, ApplyMove, which keeps SavedGameKeeper for a saved game (#529, #531), ApplyMoveRequest, MoveResult and the GameRepository and ContinueOffer ports in layer 2; GameEngine, IGameRules and Board in layer 1](classes/views/flow-1-apply-move.png)

### Flow 2: save progress

![SaveProgress and SyncProgress flow: VictoryScreen and ApiClient, the driver, in layer 4; GamePresenter, ResultPresenter, which keeps the UseCase port of FinishGame, LocalProgressRepository, ApiDtoMapper, the transport interface ProgressApi, ApiProgressGateway and SessionManager in layer 3; UseCase, FinishGame, which uses the UseCase ports of SaveProgress and SyncProgress and keeps its PlayedGame and its GameEnd (#704), SaveProgress, which takes the PlayedCopy of the running game from the PlayedCopies port, SyncProgress, which gets the ProgressOwner of the session with owner() (#520), and the ProgressRepository, AnonymousProgress, ProgressGateway and SessionStore ports in layer 2, the progress ports with the owner, owner(), load(), update() and mergeAnonymousInto(), and SessionStore with owner(); LocalProgressRepository keeps one queue per key; IProgressModel, GameProgress with mergeWith() and withTimedResultsOnly(), GameResult with levelOfPlay() and ProgressRecord in layer 1; FinishGame with a saved game also keeps SavedGameKeeper (#529, #531)](classes/views/flow-2-save-progress.png)

Since #46 this view draws the path of D27 in [REQUIREMENTS.md](../REQUIREMENTS.md) (#325): `SaveProgress` saves to `LocalProgressRepository`, and `SyncProgress` takes the path to the backend after each save (decision 66, [flows.md](flows.md#use-case-2-save-progress)).

### Flow 3: start a game

![StartGame flow: GameScreen in layer 4; GamePresenter, InMemoryGameRepository and LevelGameFactories in layer 3; UseCase, StartGame, which also keeps the LevelRepository and ProgressRepository ports, the GameId and the figure, StartGameRequest, MoveResult and the GameRepository and GameFactories ports in layer 2; GameFactory, IVariantFactory, LinesFactory, BoardBuilder, GeometryFactory, GameEngine and Board in layer 1; StartGame also keeps a RandomSource, and GamePresenter keeps SavedGameUseCases, asks about a saved game with onOpen(), which calls OpenGame, and starts through StartNewGame, which calls StartGame and EndSavedGame (#530, #531, #627)](classes/views/flow-3-start-game.png)

### Flow 4: undo a move

![UndoMove flow: GameScreen in layer 4; GamePresenter and InMemoryGameRepository in layer 3; UseCase, UndoMove, which keeps SavedGameKeeper for a saved game (#529, #531), MoveResult and the GameRepository port in layer 2; GameEngine, IUndoable, MoveHistory, UndoableCommand, MoveCommand, ReversibleGame and Board in layer 1; MoveHistory keeps each UndoableCommand as done, MoveCommand implements it and calls ReversibleGame, its receiver in GameEngine, and GameEngine creates each MoveCommand (#838)](classes/views/flow-4-undo-move.png)

### Flow 5: sign in

![Login flow: DeviceSecretStore, ApiClient, the drivers, and AccountScreen in layer 4; AccountPresenter, ApiAccountGateway, ApiDtoMapper, the transport interface AccountApi, SessionManager and the driver interface SecretStore in layer 3; UseCase, Login, which also keeps an optional AnonymousAdoption (#46, #565, #467, #532) and an optional SignInSync (#518), Credentials, Session and the SessionStore and AccountGateway ports in layer 2; SessionStore and SessionManager read, write, clear and sign out of the session and give owner(), AccountPresenter keeps its AccountUseCases, whose Register, Login, LoadAccount and SignOut sit behind UseCase (#462, #466), and SecretStore and DeviceSecretStore also remove a key](classes/views/flow-5-login.png)

## Patterns

The fourteen patterns of §3.3 all appear, and all fourteen stay after the team audit of 2026-10-30 (D14). Twelve live in layer 1, Facade included through `GameEngine` (decision 26); Adapter and Singleton live in layers 3 and 4, and so does `AudioManager` (#50), the other Facade. D7 asks for a written reason for each one, so the Reason column names the requirement behind it. A view names each pattern in the title of a plate or in a note, and no box carries the role of its class in the pattern (decision 23). In the Views column, a plain number is a view of part 1, and `3.1` is view 1 of part 3.

| Pattern          | Classes                                                                                                                                                                                                                                                  | Reason                                                                                                                                                                                                                                                                                                                                              | Views                              |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Strategy         | `IGameRules`, `IScoringPolicy`, `IPieceSource`, `IProgressModel`, `GridTopology<TCoord, TAxis>`; `StateMapper`, `CellRenderer` and `MoveMapper` in the outer layers; `MoveCodec` in layer 3 (#530); `ILevelReader`, the section reader of a level (#525) | Mandatory (§3.3). The variation dimensions of §1.5. D1 and D4.                                                                                                                                                                                                                                                                                      | 1, 2, 4, 7, the variants, 4.1, 4.5 |
| Abstract Factory | `IVariantFactory` and one factory per variant; `GeometryFactory<TCoord>` with `HexGeometry`, `SquareGeometry` and `TriangleGeometry`                                                                                                                     | Mandatory (§3.3). The geometry family absorbs the square, triangle and 3D rows of §8 (D4, D11).                                                                                                                                                                                                                                                     | 5, 6 and the four variants         |
| Template Method  | `BaseGameRules.playTurn()`                                                                                                                                                                                                                               | The turn skeleton (§3.1, §3.3). An abstract base class, as §3.3 describes it (D13).                                                                                                                                                                                                                                                                 | 1, 7                               |
| State            | `GamePhase` and its five phases                                                                                                                                                                                                                          | The game lifecycle (§3.3, D2). The menu is navigation in the presentation layer, so no `MenuState` exists (D14).                                                                                                                                                                                                                                    | 1                                  |
| Command          | `MoveCommand`, `UndoableCommand`, `ReversibleGame`, `MoveHistory`, `RedoableHistory`; the Mementos `BoardSnapshot` in `MoveCommand.photos`; `PlayedAction` with `PlayedMove`, `PlayedUndo` and `PlayedRedo` (#530)                                       | `MoveCommand.execute()` plays a move, and the history undoes and redoes it (§3.3, §5.1.8). The photos in `MoveCommand.photos` are the Mementos: `GameEngine` is the originator and `MoveHistory` the caretaker (decision 34).                                                                                                                       | 1, 3                               |
| Prototype        | `Cloneable`: `Board`, `BoardState`, `RandomSource`                                                                                                                                                                                                       | The engine plays each turn on a clone of the state, and each photo holds a board clone (§3.3). Pieces and piece sources never change: no copy clones them (decision 51).                                                                                                                                                                            | 2, 4                               |
| Composite        | `ShapeNode`, `CellNode`, `ShapeGroup`                                                                                                                                                                                                                    | Pieces made of cells. One level today: each piece and each Fit figure is a flat group of cells, and no region type exists (§3.3, piece shape row of §8). Only the shapes: Fit stars are data (decision 36).                                                                                                                                         | 2                                  |
| Iterator         | `Board.line()`, `ring()` and `neighborhood()`; `IPieceSource`; `IGameRules.validMoves()`                                                                                                                                                                 | Traversal by axis, ring and neighbors (§3.1, §3.3); no code of `src/` calls `ring()` today. The piece sequence, finite or endless (decisions 32 and 51). The lazy list of valid moves (§3.1, decision 33).                                                                                                                                          | 2, 4, 7                            |
| Decorator        | `ScoringDecorator`, `ComboMultiplierDecorator`; `TimedRulesDecorator`; `UseCaseAspect` and its two aspects                                                                                                                                               | The Lines combo and streak multiplier (§1.1), scoring row of §8. Fit stars use time (§1.2, D14). The aspects of §3.5 (A2).                                                                                                                                                                                                                          | 4, 7, Lines, 3.1                   |
| Builder          | `ILevelBuilder`, `FitLevelBuilder`, `SortLevelBuilder`; `BoardBuilder`, the builder of the board                                                                                                                                                         | Levels of parts from configuration files, built step by step (§3.3, §5.1.5), the Fit check of A5. Two construction paths for the board (D9).                                                                                                                                                                                                        | 5, 6, Fit, Sort                    |
| Observer         | `GameEventPublisher`, a port of layer 2, and the `GameEvent` classes; `GameEventBus` in layer 3                                                                                                                                                          | The parts that react to a game stay apart from the engine (§3.3). Its production listeners are `AchievementCounterListener`, which drops `GameEnded`, and `AudioManager`, too (#50); the score comes from `IScoringPolicy`, and the screens read `MoveResult`. `GameEventBus` is not a Mediator (decision 35).                                      | 1, 5, 4.3                          |
| Adapter          | `LocalProgressRepository` and the other local repositories in layer 3; `ApiProgressGateway` and the other HTTP adapters in layer 3; `DeviceKeyValueStore`, `ApiClient` and the other drivers                                                             | A new database or backend means a new adapter, and the use cases do not change (§3.3, §3.4).                                                                                                                                                                                                                                                        | 4.2, 4.4                           |
| Facade           | `GameEngine`, the one entry of a game; `AudioManager` (#50)                                                                                                                                                                                              | Code outside a game changes it only through `start()`, `tryPlay()`, `undo()`, `redo()`, `replay()`, `goOnFrom()`, `pause()`, `resume()` and `takeEvents()`, and asks it about a move with `accepts()` and `spacesClearedBy()` (§3.3, decision 26). `AudioManager` puts sound effects and music behind one interface, with one mute (§3.3, §5.1.10). | 1, 4.3                             |
| Singleton        | `SessionManager`, created once by `CompositionRoot`; `AudioManager` (#50) the same way                                                                                                                                                                   | §3.3 allows single-scope dependency injection in place of a classic Singleton. One instance for the whole app (D12, Q9).                                                                                                                                                                                                                            | 4.3, 4.4                           |

Two patterns outside the fourteen are named on purpose. Memento lives inside the Command row and adds no row (decision 34). Visitor is discarded: D3 allows it only inside the shape Composite, and no class implements it (decision 35).

## Decisions to check with the team

Decisions 41 to 49 planned the units of the domain redesign, and each one names the issue that brought it to the code. All nine are as built since #211, the last one: no decision of this list is planned. No view marks a planned class or member (decision 74).

1. **Template Method by composition.**
   Replaced by decision 21 on 2026-10-30.
   This draft kept the skeleton in `GameEngine.play()` and took the steps from `IGameRules` (Strategy), so a variant never extended a base class.
   The professor may expect the inheritance form of §3.3, with an abstract turn class and one subclass per variant.
2. **`GamePhase`, not `GameState`.**
   The State pattern classes are phases, because `TState` already names the state of a game.
   [layers.md](layers.md) uses the same name.
3. **Undo is optional per variant.**
   `GameEngine` holds zero or one history, an `IUndoable` (decision 27), and the variant factory decides.
   Fit gets `RedoableHistory` with no limit, Merge gets `MoveHistory` with limit 1, and Lines and Sort get none.
   So Hexa Lines never implements `IUndoable` (§3.2).
   The moves of Lines and Sort are commands too, and nobody keeps them (#838, decision 34).
   Since #243 the limit is an `UndoLimit` in `src/domain/engine/history/undo-limit.ts`, not a number: `UndoLimit.of(value)` takes a safe integer of one or more and throws a `RangeError` for any other number, `equals()` compares two limits, and `newestOf(items)` gives the newest items that the limit keeps.
   The constructor of `MoveHistory` takes the optional `UndoLimit` and makes no check, and `MergeFactory` passes `UndoLimit.of(1)`.
   Since #178 `FitFactory` gives a `RedoableHistory` in `src/domain/engine/history/redoable-history.ts`, with no limit, so Fit undoes and redoes every move.
   `RedoableHistory` extends `MoveHistory` and keeps each undone command in its private `undone` list, newest last.
   `MoveHistory.undo()` gives each undone command to its protected hook `keepUndone(command)`: a plain history forgets the command, and `RedoableHistory` keeps it.
   `redo()` calls `redo()` of the newest undone command and puts it back among the done commands, so an undo can take it back again.
   A refused redo keeps the command, as a refused undo does.
   `record()` and `clear()` forget the undone commands: a new move, a new game and a finished game start another line of play, and a redo after them would give back a board of the old line.
   The root is the only door to the history: a caller asks `GameEngine.undo()`, `redo()`, `canUndo()`, `canRedo()` and `offersUndo()`, and the root asks its history (decision 27, #234).
   Since #179 the Merge game screen undoes one slide through the root: the undo button of `MergeControls` calls `GamePresenter.onUndo()`, `UndoMove` calls `GameEngine.undo()`, and the root asks its `MoveHistory` with `UndoLimit.of(1)`.
   The history keeps one move, so a second undo in a row finds none: the button takes no press, and `UndoMove` answers `nothing-to-undo` and changes nothing (APP-FR-08).
4. **`IRedoable` is our addition.**
   The statement lists `IUndoable`, `ITimed` and `IRandomSeeded`.
   Merge undoes one move and never redoes, so redo gets its own interface (§3.2 ISP, §5.1.8).
   `RedoableHistory` implements it, and its `redoable()` returns the history itself (#178).
   `RedoMove` in `src/application/game/redo-move.ts` asks the root, as `UndoMove` does: it asks `GameEngine.canRedo()`, returns a failed `Result` with the code `nothing-to-redo` when it is false, and then calls `GameEngine.redo()`.
   The root has no `offersRedo()`: a variant with no redo always answers `canRedo()` false, so `RedoMove` needs no other failure.
   A redo that the engine refuses, for example in a paused game, gives `redo-failed`, and a repository with no game gives `no-running-game`.
   A redo gives back the photo after the move (decision 34), so in Fit an undo and then a redo give back the same board, the same score and the same move count (APP-FR-08).
   The root still has no `offersRedo()` after #179.
   The view model of Merge keeps a `redo` entry that is never enabled, and `MergeControls` do not draw it, because the controls of each game choose their buttons (decision 55).
   A root query and a `MoveResult` flag for redo would change the answer of every game use case for one button that no screen shows.
5. **`Color` lives in the engine, and `GameId` in `shared`.**
   Lines and Sort both use `Color`, and rule `variants-isolated` forbids one variant from importing another.
   `GameId` lives in `src/domain/shared/game-id.ts`, because every folder of the domain names it (decision 64).
   `GameId` is open, so a new variant does not change it (decision 30).
   Since issue #129 the code holds it: `Color.of(name)` in `src/domain/engine/color.ts` rejects an empty or blank name with a `RangeError`, and `equals()` compares two colors by name, because `of()` makes a new object on each call.
   A Lines cell is a `Color`, and each tile of a Sort `ColorStack` is a `Color`.
6. **`Piece` is the cell-made piece of Lines and Fit, and each variant chooses its `TPiece`.**
   Every piece of Lines and Fit is a `Piece<TCell, TCoord>`: a shape plus the content it puts on the board.
   The `TPiece` of `IVariantFactory` is a `Piece<TCell, TCoord>` by default, so `IPieceSource<Piece<TCell, TCoord>>` serves Lines and Fit.
   A variant whose draw has no shape binds its own `TPiece`.
   Hexa Merge binds it to `NewTile<MergeTile>`: one draw gives the new tile and the empty cell where it appears (decision 48).
   Since #423 Hexa Sort binds it to `ColorStack`: `SortFactory.createPieceSource(draw)` gives an `IPieceSource<ColorStack>`, `SortState` and `SortSnapshot` keep a tray of `ColorStack` slots (#353), and `SortView`, `SortViewReceiver` and `SortStateMapper` take no `TCoord`.
   Until #423 a Sort piece was a `Piece` with a shape of one cell on the first cell of the level region, and no code read that shape: the player names the cell of a placement, and the state mapper reads only the stack.
   The rule `sort-and-merge-no-cell-piece` of `.dependency-cruiser.cjs` keeps `hexa-sort` and `hexa-merge` from importing `engine/board/piece` and `engine/geometry/shape-node`, and `pnpm arch` fails on such an import.
   In Hexa Fit the content is a `PieceId`.
   The id is part of the value of the piece, as the color is in Hexa Lines, and it is not an identity of the piece (design decision of 2026-11-15).
   A piece never changes, so it has no life cycle that an identity must follow, and `Piece.equals()` compares the shape and the content: two pieces with one shape and one id are the same piece.
   The level still uses the id as the key of a tray piece, because a move names its piece by the id, and `FitLevel.of()` refuses two pieces with one id (decision 46).
   So inside one level an id picks exactly one piece.
   That key is a fact of the level, not an identity that the piece carries.
7. **The board and the state change in place, only through business methods.**
   The board is a part of the state, and the state is a part of the game boundary of decision 26.
   Both have identity, so each one has its own id (class of 2026-11-09).
   Only the root of the game has global identity, so the id of a part is local: it has a meaning only inside its game (decision 52).
   So the board has its own `BoardId`, a typed id: `Board.equals(other)` compares two boards by that id only, and `clone()` keeps it.
   `GameFactory` builds the id of each new board from the `MatchId` of the root with `BoardId.of(matchId)`, and passes it to `IVariantFactory.createInitialState()`, which builds the board with `createBoard(boardId)` (decision 40).
   The id keeps the `MatchId` of its match, and two ids are equal when their matches are equal.
   No operation gives the match away (rule R-no-delivery-call).
   `BoardId` guards two rules (decision 73, #776): the board has an id of its own (classes of 2026-11-09 and 2026-11-10), and the compiler refuses a `MatchId`, a `GameStateId` or a `LevelTimerId` in its place, as in `createInitialState(matchId, stateId, boardId)`.
   `Board.occupy(c, cell)` puts a cell on a coordinate, and `Board.vacate(c)` frees it.
   Both throw a `RangeError` for a coordinate outside the shape, and `vacate()` also throws for a free coordinate.
   A vacated coordinate counts as a new write when a cell occupies it again, so `occupiedCells()` gives the same order as a board built again from the cells that stay.
   No rule builds a new board to clear cells.
   Each variant state changes only through methods with business names: `LinesState.placePiece()` and `clearLines()`, `SortState.placeStack()`, `moveRun()` and `clearStack()`, `MergeState.addNewTile()` and `slide()`, and `FitState.place()`, `remove()` and `countMove()`.
   `BoardState.addPoints()` adds the points of a turn, a `Score` (decision 41).
   The rules decide and call these methods.
   They assign no field of a state, and the engine assigns none either (rule R-state-writes; a reviewer checks it).
   A refused input throws a `RangeError` and leaves the whole state as it was.
   Since #522 three of these methods refuse what breaks a rule of their state, also when their caller has no check.
   `FitState.place()` refuses a piece that is already on the figure and a placement that does not fit, which `FitState.fits()` tells (#634).
   `fits()` is the one home of «inside the figure» and «no overlap» (FIT-01, FIT-02): it accepts a free cell and a cell that the piece itself holds, so `PlaceFitPiece` and `RotateFitPiece` ask it with the piece still on the figure, and `place()` asks it after `remove()`, when no cell holds the piece, so there it refuses any held cell.
   `LinesState.clearLines()` refuses a line that is not a full line of the board, and a list that names one line twice; a list with no line is valid.
   `fullLines()`, the one full-line rule, lives in `lines-state.ts`, and `LinesRules` calls it to choose the lines.
   `SortState.moveRun()` refuses two cells that are not neighbors, which it asks `Board.neighborhood()` as `SortRules` does, and a receiver whose top color differs; a neighbor with no tile takes the run.
   One mutation style holds for every state: a state has identity and stays one object, so every business method changes the state in place and returns nothing.
   `MergeState.slide()` and `FitState.place()`, `remove()` and `countMove()` follow it too.
   The protected step `apply(state, move): TState` of `BaseGameRules` keeps its signature and returns the same state object (`IGameRules` declares `validMoves()`, `playTurn()`, since #291 `accepts()` and since #825 `spacesClearedBy()`, decision 21).
   The engine plays each turn on a copy of its state, so a turn that throws midway leaves the state of the game as it was (decision 34).
   Every field of a state is private (unit R8 of the redesign).
   Since #245 every field of its photo and of its view is private too: the design decision of 2026-11-15 gives no exception to a carrier of data.
   `BoardState.snapshot()` returns a frozen photo.
   The abstract class `BoardSnapshot<TCell, TCoord, TAxis>` keeps the two ids of the state, a copy of its board as a `ReadonlyBoard` and the score in private fields.
   `ReadonlyBoard` has no `clone()`, so the photo hands out no board that a caller owns, and only a state copies its own board (#234).
   `TAxis` lets the Merge photo give the board of its topology.
   Each variant photo, `LinesSnapshot`, `FitSnapshot`, `SortSnapshot` or `MergeSnapshot`, extends it with the private data of the variant and the piece source, an immutable object that the photo shares with the state (decision 51), and implements `view()`.
   The photo has the Memento role and no stereotype: nobody asks which photo is which, and the class of 2026-11-09 gives an object an identity only when that question matters.
   How a reader reads the photo and the view depends on where it stands.
   Inside the domain or in a use case, a reader asks a query with a business name, never a field and never a getter.
   Each query returns an immutable object, the read-only board, a list of them, a coordinate, `undefined` for a value that the state does not have, or a `boolean`, never a primitive (APP-NFR-25).
   `isPhotoOf(state)` and `belongsTo(match)` tell whose state the photo shows, `boardCopy()` gives the read-only board, and `scoreSoFar()` gives the score.
   The Lines photo answers `trayPieces()`, `currentStreak()`, `lastCombo()`, `lastPlacedCells()` and `pieceSource()`.
   The Fit photo answers `piecePlacements()` and `moveCount()`.
   The Sort photo answers `trayStacks()`, `goalsReached()`, `goal()`, `clearedStackHeights()`, `lastPlacedAt()` and `pieceSource()`.
   The Merge photo answers `hasReachedTarget()`, `mergedTiles()` and `tileSource()`.
   The rules ask the photo and the state queries with business names (`canPlace()`, `canSlide()`, `piece()`, `placementOf()`, `placed()`, `remaining()`), the scoring policies ask two photos, the engine asks the photo after the last turn for the final score of `GameEnded`, `BoardState.restore()` asks the queries of the photo that it takes back, and `moveResultOf()` asks the photo of `GameEngine.snapshot()`.
   At the edge, a reader receives the data by delivery and never gets a returned datum.
   `LinesView`, `FitView`, `SortView` and `MergeView` keep their data in private fields and have no query: `deliverTo(receiver)` gives the data to a `LinesViewReceiver`, `FitViewReceiver`, `SortViewReceiver` or `MergeViewReceiver` and returns nothing, as `GameEnded.deliverTo()` does.
   An adapter of the edge implements the receiver, such as the state mapper of a screen, and no code of `src/domain/` or `src/application/` calls `deliverTo()` (rule R-no-delivery-call): `moveResultOf()` puts the view in `MoveResult.payload` and reads nothing of it.
   The edge never reads a photo, because `MoveResult` carries copies of its data.
   `BoardState.restore(snapshot)` takes a photo of the same state back in place, through `Board.restore()`.
   `checkOwnSnapshot()` asks the photo `isPhotoOf()` and compares the board with `boardCopy()`, so a photo of another state or of another board throws a `RangeError` before any change.
   `clone()` gives the copy on which the engine plays a turn.
   The alternative is an immutable board, where each move returns a new board.
   Then undo keeps the old board, and no turn needs a clone of it.
   A cell is a value: `clone()` copies the references to the cells and shares the cell objects, so nobody changes a cell in place.
   `BoardShape.of()` rejects an empty shape with a `RangeError`.
   `BoardShape` has no topology, so it cannot compare two coordinates: the `Board` constructor rejects a shape where two coordinates have the same `GridTopology.key()`, which also catches a topology whose keys collide.
8. **The Merge rules are generic.**
   `MergeRules<TCell extends IMergeable<TCell>>` is the bounded generic of §3.1.
   The Merge factory binds it to `MergeTile`.
   Only one cell type uses it today.
   The bound states which capabilities the Merge classes need from a cell.
   Since #524 `IMergeable<T>` asks for `equals()`, `canMergeWith()`, `mergeWith()` and `asAchievementCount()`.
   `MergeState` compares two cells, and a made tile with the target, by `equals()`, and it asks `canMergeWith()` only when it merges two tiles.
   So a cell type where «can merge» and «equal» differ still gets the right board change.
   Each cell gives its own achievement count, so `TileMerged` asks no cell class.
   `MergeTile.points()` gives the points of a tile, so `MergeScoring` does not read the number of a tile.
   Since #426 `MergeState` keeps the target tile in a private field, as `SortState` keeps its goal.
   The state decides when a merge makes the target (`targetReached`), and the domain object holds both the data and the rule (class of 2026-11-09), so the state owns the target.
   `MergeRules` has no constructor parameter, `MergeState.slide(slide)` takes only the slide, and `MergeFactory.createInitialState()` gives the target of the settings to the state.
   The target never changes in a match: `clone()` copies it, `restore()` keeps it, and the photo holds no copy of it.
   View Merge.
9. **One generic input port.**
   Every use case implements `UseCase<TRequest, TResponse>`, so one aspect class can wrap any use case (§3.5).
   [layers.md](layers.md) shows the same generic port.
   Each use case binds it, for example `UseCase‹ApplyMoveRequest‹TMove›, MoveResult‹TCell, TCoord››`.
   The cost: a use case cannot add a second method to its port.
   Decision 69 lists the aspect chain of each use case, from the outside in, with the reason of each place (#344).
10. **`GameRepository`, the repository of the running game (proposal).**
    The game use cases need the running engine between two calls.
    `GameRepository`, a port in layer 2, is the repository of the running game, the boundary of decision 26, and `InMemoryGameRepository` in layer 3 implements it.
    The reason is the rule of the classes of 2026-11-13 and 2026-11-14 (decision 52): each boundary has its repository in the design, also when its implementation keeps the data in memory, and only the root of a boundary has one.
    The repository saves and gives back the whole root, `GameEngine`, with the parts inside the boundary of decision 26: `replace(game, played)` saves it, and `current()` gives it back.
    With the root it keeps the copy of the level that the player plays, a `PlayedCopy`: the `LevelDefinition` of the level, which a game with no levels does not have, and the progress model of the play (STA-06, #523).
    `playedCopyOf(levelId)` gives it only for the level of the running game. `SaveProgress` reads it through `PlayedCopies`, a port that `GameRepository` extends, so it sees no engine (ISP, decision 61).
    It has no search by an id, because the game use cases ask only for the running game.
    The saved game (#529, #531) adds no search by `MatchId`: the player knows no `MatchId`, the search uses the owner of the progress, and each repository means one game and board figure.
    So the repository gets a second role, the port `SavedGame` (decision 61), in the shape of `AnonymousProgress` (decision 66).
    `LocalGameRepository` in `src/adapters/local-game-repository.ts` extends `InMemoryGameRepository` and implements `SavedGame` over `KeyValueStore`, so each use case sees only the role that it needs (ISP).
    Why it extends that class (#631): it keeps the running game as the parent does, overrides no member and only adds the roles of the saved game, so it stands wherever its parent stands (LSP).
    The alternative holds an `InMemoryGameRepository` and passes `current()`, `replace()` and `playedCopyOf()` on to it, three members that add nothing; the cost of the choice is that a change of the parent reaches the child.
    A requirement for more than one running game adds a search by `MatchId` to this repository, not a new port.
    Until #529 this decision said that a saved game that goes on adds that search.
    Since #530 a saved game goes on and still adds no search: `LocalGameRepository` also implements `ContinuableSavedGame`, which `FindSavedGame` and `ContinueSavedGame` take, and `continueWith()` keeps the continued game through `replace()`.
    The alternative: the presenter keeps the engine and passes it in each request, which puts a domain object inside the request model.
    Before #235 the port had another name, and this decision said that it was not a repository, because it holds one game and has no search by an id.
    `InMemoryGameRepository` exists in `src/adapters/in-memory-game-repository.ts` since #162: it keeps zero or one root and gives back the same object.
    The composition root builds one repository for each registered game, so two variants never share a running game.
    With a local store, the repository of each game and board figure is a `LocalGameRepository` (#529, #531), and since #530 it takes the `MoveCodec` of its game.
11. **`AccountGateway`.**
    `Register` and `Login` call the backend through this port.
    [layers.md](layers.md) shows it.
    `ApiAccountGateway` in layer 3, `src/adapters/api/`, implements it (decision 22).
    Since #45 the port lives in `src/application/ports/account-gateway.ts`: `register(credentials)` and `login(credentials)` each give the `Session` of the account, and a known failure throws an `AccountFailure` with its failure code (decision 65).
12. **`SettingsStore` (#163).**
    `LoadSettings` and `UpdateSettings` in `src/application/settings/` read and write the language and the muted flag of the sound through this port.
    [layers.md](layers.md) shows it.
    `LocalSettingsStore` in layer 3 implements it over `KeyValueStore`, as one versioned text under the key `settings`.
    `Settings`, the class of `src/application/ports/settings.ts`, keeps both fields private.
    `Settings.initial`, Spanish and not muted, is the default, and it does not read the language of the device.
    `LoadSettings` answers it when nothing is saved.
    When the store cannot be read, or the saved text is not valid, it answers `load-failed` with the cause (#644), so the log keeps it and a lost choice differs from a device with nothing saved.
    The sound still takes `Settings.initial`, and the root keeps `Settings.initial`, so the app always starts in Spanish and not muted (SET-01, SET-04).
    `UpdateSettings` answers `save-failed` when the store cannot be written, and the settings in use stay.
    Since #645 its request is the choice of the player, an `UpdateSettingsRequest` with an optional language and an optional muted flag, not a whole `Settings`.
    The use case reads the saved settings, applies the choice and saves the result, and it runs its calls one after the other, so two choices that arrive before the first save ends both stay (SET-02).
    A store that cannot be read gives `save-failed`, and the use case writes nothing, so the saved settings keep the field that the choice leaves out. A device with nothing saved starts from `Settings.initial`, and so does a device whose saved text is not valid: the choice replaces that text.
    A failed call answers `save-failed` and does not stop the later calls.
    `CompositionRootProvider` calls `loadSettings()` of the root before the first render of a route.
    The root gives the texts of the language in use to each presenter and each game session that it creates.
    The language control of the home screen and map belongs to `HomePresenter`. The hook asks the root for a new presenter on its own choice and when the home screen regains focus. A retained home screen also subscribes through its presenter to successful settings updates from another presenter; the root notifies these listeners after `UpdateSettings` succeeds, so a save that finishes after focus returns still refreshes the home screen. The subscription is removed with the hook's effect cleanup. A failed save changes no settings and notifies no listener. This notification is presenter wiring, so `ScreenServices` gains no operation.
    Since #50 `LoadSettings` and `UpdateSettings` also take the `SoundSwitch` port of `src/application/ports/sound-switch.ts`, and `Settings.applyTo()` sets it from the muted flag.
    `LoadSettings` sets it on each read, also from `Settings.initial` after a failed read, so the stored value is in use before any sound plays, and `UpdateSettings` sets it only after a successful save.
    `SoundSwitch.setMuted()` never throws.
    `HomePresenter` also saves the choice of the sound control, with `onChooseSound()`.
13. **Singleton in the composition root.**
    Replaced by decision 18 on 2026-10-30.
    This draft gave `CompositionRoot` a static `instance()`, the classic form of §3.3.
    Its file is `src/infrastructure/composition-root.ts` (S3-06 in #151, Q9).
14. **State mappers, cell renderers and move controls.**
    `StateMapper<TCell, TView, TCellView, TPayloadView>` in layer 3, `src/adapters/state-mapper.ts`, turns the plain response into the data of the screen (decision 29, #170).
    `toView(cell)` gives the view of a space that a cell occupies, `freeView()` gives the view of a free space, and `toPayload(payload)` gives the view of the `payload`.
    The optional `messageOf(events)` gives the key of the text of a move message from the events of the turn in `MoveResult.events`, or nothing: `LinesStateMapper` gives the combo of a placement of two lines or more (#189), and the other games leave it out.
    Since #707 `withDefaultAnswers()` of `state-mapper.ts` is the one place of the default answer of the three optional methods, `messageOf(events)`, `shakesScreen(events)` and `animationOf(events, before)`: no message, no shake and no step.
    `GamePresenter` wraps the mapper that it gets with it, so the presenter calls the three methods with no `?.`, and a game that leaves one out still runs.
    The optional `animationOf(events, before)` gives the steps of the animation of a move from the same events and, since #857, the cells that the screen showed before the move, and the fifth type parameter `TCoord` types their spaces: `LinesStateMapper` gives a snap and a wave (#293, decision 71), `SortStateMapper` a snap, travels (#857), bumps and waves, `MergeStateMapper` a slide, a pop and a bump (slice 2), and `FitStateMapper` a snap.
    The mapper repeats no rule of the game: each payload field is a value that the variant state already computed.
    It does pick the words and the steps of the screen from the events of the turn: the key of a message and the kind of each animation step.
    `LinesStateMapper` gives the combo message in three tiers, «Doble» for two lines, «Triple» for three and «Increíble» for four or more (#675), and the count of lines from which the combo shakes the screen is its choice too (#294).
    Each mapper picks `snap`, `wave`, `bump`, `slide`, `pop` or `travel` for its events. `GamePresenter` gives the `shake` of a rejected move.
    These choices say what the screen shows. No rule of the game and no score reads them.
    The payload is a closed view, so `toPayload()` receives its data through `deliverTo(receiver)` (decision 7, #245).
    `GamePresenter` holds one mapper and builds `GameViewModel` (decision 55).
    `GameViewModel.cells` holds one pair of a coordinate and a cell view for each space of the board, free or occupied: the occupied cells of `MoveResult.cells`, then the coordinates of `MoveResult.freeSpaces`.
    One `CellRenderer` per variant draws the cell views (D3).
    The variant factory does not provide the renderers, because the domain does not know React (Q8).
    The game registry of the composition root ties each game to them (S3-07 in #151).
    Since #165, `CellRenderer<TCellView>` and `BoardView` live in layer 4, `src/infrastructure/board/`, by the same decision.
    `CellRenderer.render(cell: TCellView, shape: CellShape): ReactNode` draws one cell in the box of its shape.
    Since #296 the renderer draws the outline that the shape gives, so a space shows the figure of its cell: a hexagon, a square, or a triangle that points up or down.
    `BoardView` takes the pairs of `GameViewModel.cells`, the `BoardLayout` of the figure (decision 17), the `CellRenderer` of the variant and the accessible name of the board, a text of the catalog.
    It gives each cell a touch box around its inner circle, at the place that the layout gives, and it hands the cell and its `CellShape` to the renderer, which draws the whole outline over that box and lets it take no press (#296).
    It never calls a method of `Board` or of a photo (#234), and it holds no `if`, `switch`, conditional expression or table lookup, so it never branches on the figure or on the game.
    `GameRegistry` in `src/infrastructure/game-registry.ts` exists since #162: it maps each `GameId` to a `RegisteredGame`.
    The entry holds the id, the variant factory and the `ScreenParts` of the game: its state mapper, its cell renderer and `layoutOf(size)`, the layout of its figure for a cell size (#170).
    The factory keeps its id private and answers `isFor()` (decision 30, #234), and `GameFactory` cannot check the pair, because the engine never branches on a game id (rule `engine-no-variants`).
    So `registered(gameId, factory, screen, tone, kind, parts?)` is the one place that pairs an id with its factory: it asks the factory with `isFor()`, and a factory of another game throws a `RangeError`.
    Its type parameters tie the mapper to the cell and the payload of the factory, the layout to its coordinate and the renderer to the cell view of the mapper.
    Two games with one id throw a `RangeError` too.
    The registry holds variants with different type arguments, so `RegisteredGame.withFactory(use: FactoryUse<TResult>)` gives the id and the typed factory to one call and keeps the type of the state, and `RegisteredGame.screen` holds the screen parts with their type arguments hidden: a screen only passes the cell views of the mapper to the renderer of the same entry.
    The composition root gives that id and that factory to `GameFactory`.
    Each game registers the state mapper, the cell renderer and the move controls of its variant (#174 to #177), and since #405 its move mapper, and the registry has no default parts (#390).
    `SpaceView` in `src/adapters/space-view.ts` tells a free space from an occupied one, and `SpaceCellRenderer` draws a socket for a free space and a stone for an occupied one in the outline of the cell, so it fits every figure (#296).
    The cell renderer of each variant holds one and draws a free space with it.
    Since #171 each game takes the layout of the board figure of its registry, `BoardFigure.layoutOf(size)`: `HexLayout` on the hexagon, `SquareLayout` on the square and `TriangleLayout` on the triangle (decision 18).
    `src/infrastructure/registered-games.ts` lists the four games, so a fifth variant adds one line there (step 10 of [EXTENSIBILITY.md](../EXTENSIBILITY.md)).
    Since #175 the `ScreenParts` of each entry also hold the move controls of the game, `MoveControls<TCoord, TCellView, TPayloadView, TIntent>` in layer 4, `src/infrastructure/ui/move-controls.ts`, a Strategy (D3) by the same proposal.
    Since #678 the `ScreenParts` of each entry also name the scene of the game, `GameScene` in layer 4 (`src/infrastructure/ui/game-scenes.tsx`), so the stage names no variant to choose it.
    Since #678 `MoveControls` may also give `actions(props)`, the icon buttons of the right side of the bar of the game: undo and redo for Fit, undo for Merge.
    `render(props)` gets the last `GameViewModel`, the texts of the screen, the figure layout, `play(intent)`, which gives the intent of the controls to `GamePresenter.onMove()` (#405), `undo()` and `redo()`, which call `GamePresenter.onUndo()` and `onRedo()` (#178), and `board(onPressSpace, target?)`, which draws `BoardView` in its wood frame.
    So `GameStage` names no variant, and the controls lay out the board with their own parts and keep their own state.
    **The move mappers (#405, option A of the issue, decided on 2026-11-26).**
    The controls build no domain move.
    They send a plain intent with primitives, such as `{ kind: 'place', piece: 'a', rotation: 2, at }`, and they import no class of `src/domain/variants/`.
    `MoveMapper<TIntent, TMove>` in layer 3, `src/adapters/move-mapper.ts`, a Strategy (D3), turns the intent into the domain move with `toMove(intent)`.
    Each variant has its own mapper in `src/adapters/`: `LinesMoveMapper` turns a tray index into a `TrayPosition`, `FitMoveMapper` turns a text id into a `PieceId` and a number into `Turns`, `SortMoveMapper` turns a slot index into a `TraySlot` and builds `PlaceStack.on(slot, at)` (#353), and `MergeMoveMapper` gives the `Slide` of a compass name.
    `ScreenParts.moves` holds the mapper of the game, and `registered()` ties its intent to the intent of the controls and its move to the move of the factory.
    `GamePresenter.onMove(intent)` calls the mapper before `ApplyMove` (decision 55).
    The reason: the rule of layers 3 and 4 puts the code that converts data between the use cases and an outside technology in layer 3 (statement §3.4, [layers.md](layers.md#the-rule-of-layers-3-and-4)), and `PieceId.of(text)` and `Turns.of(number)` are such a conversion.
    Outside the domain the values are primitives, and a converter maps them to domain objects when they enter the domain (class of 2026-11-14).
    So the view stays a humble object (Martin, _Clean Architecture_, p. 204 and pp. 212-213), the conversion is tested without React, and a replacement of React Native keeps it.
    The selection of a piece and its rotation step stays React state of the controls, because it is state of the screen, not data of a move.
    Rule `ui-no-variants` of `.dependency-cruiser.cjs` keeps the variants out of `src/infrastructure/ui/`.
    `BoardView` takes `onPressSpace(at, cell)` and hands it the coordinate and the cell view of a pressed space; it reads no cell and still holds no branch.
    Hexa Fit registers its own parts (#175).
    `FitStateMapper<TCoord>` in `src/adapters/fit-state-mapper.ts` maps a `PieceId` to a `FitCellView` with the text id of the piece, a free space to a `FitCellView` with no piece, and the `FitView` to a `FitPayloadView`: each tray piece with its cells at each rotation step of the topology, the ids of the placed pieces and the move count.
    It receives the text of a `PieceId`, the data of the `FitView` and the number of the `Moves` with `deliverTo()`, and the topology of the figure turns each tray piece, so it repeats no rule and the screen calculates no coordinate.
    `FitCellRenderer` in `src/infrastructure/board/fit-cell-renderer.tsx` draws a free space as the socket of `SpaceCellRenderer` and a covered space as a stone in the color of its piece, in the outline of the cell.
    The tray draws each piece through `BoardView` with the same renderer parts, so a tray piece shows the outline of the figure too (#296).
    `FitControls<TCoord>` in `src/infrastructure/ui/fit-controls.tsx` show what to do next, the move count, the tray, the rotate button and, since #178, the undo and the redo buttons of the view model, each disabled while no move can go back or forward.
    The player picks a tray piece, turns it by the rotation step of the topology (a piece never mirrors, C7) and presses a free space: the controls send a place intent, and `FitMoveMapper` builds the `PlaceFitPiece` that puts the origin of the piece on that space, and the tray marks that origin.
    Since #365 the board figure gives the offset of the move, as it does for Lines since #174: `BoardFigure.fitPlacementAt?(at, rotation)` gives it.
    Since #405 the move mapper asks the figure, not the controls: `fitScreen(figure)` builds `new FitMoveMapper(figure.fitPlacementAt)`, and `linesScreen(figure)` builds `new LinesMoveMapper(figure.linesPlacementAt)`.
    The hexagon and the square give no step, so the offset is the pressed space, as before.
    On the triangle an offset counts lattice cells and a rotation step turns around the origin vertex, so the turned origin is another cell.
    `triangleFitPlacementAt()` gives the lattice cell of the pressed space minus the lattice cell of the turned origin: the origin of the piece at its rotation step lands on the pressed space, in any order of the pieces.
    When the pressed space has the other orientation, the origin lands on the other triangle of the same lattice cell, as a Lines shape does.
    No engine or variant file changes.
    View 4.4 draws the two optional steps of `BoardFigure`.
    A press on a space of a placed piece sends a remove intent, and the mapper builds a `RemoveFitPiece`.
    The rules decide each move, so a piece that does not fit gives the rejected move text and stays chosen.
    `registeredGames()` gives the Fit parts with `fitScreen(figure)`, and `linesScreen()` and `sortScreen()` give the parts of Lines and Sort (#174, #176).
    Hexa Merge registers its own parts since #177.
    `MergeStateMapper` in `src/adapters/merge-state-mapper.ts` maps a tile to a `MergeCellView` with its number, which `MergeTile.deliverTo()` gives, a free space to a view with no number, and the `MergeView` to a `MergePayloadView` with the target flag, which `MergeView.deliverTo()` gives.
    `MergeCellRenderer` in `src/infrastructure/board/merge-cell-renderer.tsx` draws a free space as the socket of `SpaceCellRenderer` and a tile as a stone in the outline of the cell, in the tone of its value with its number on the circle inside the cell (#296).
    `MergeControls<TCoord>` in `src/infrastructure/ui/merge-controls.tsx` draw the board, and a press on a space plays nothing. The player plays a slide with a swipe, a key or an accessibility action of the board.
    `slideWays()` in `src/adapters/merge-slide-ways.ts` gives one `Slide` for each axis and sense of the topology, with the way of its tiles on the screen of the figure: from the last to the first cell of its longest line, in the order of `Slide.fromLeadingEdge()`.
    Since #409 the file lives next to the Merge mappers, not in `src/adapters/board/`: it names the `Slide` of Hexa Merge, and the board folder serves every variant (rule `board-layouts-no-variants`).
    So the hexagon has six ways and the square four, and each way has a compass name.
    The controls read only the compass name and the angle of each way, a `ScreenWay`.
    A slide sends a `MergeIntent` with the compass name, and `MergeMoveMapper` keeps the `SlideWay` pairs and gives the `Slide` of that name (#405).
    When a slide makes the target tile, a prompt offers to continue, as in 2048 (A3).
    The rules never answer a victory for Merge, so `ApplyMove` computes the offer, an application rule (MER-13, #578, decision 29).
    The registered game of Merge gives its `ContinueOffer` over `MergeSnapshot.hasReachedTarget()` in `registered-games.ts`, and no other game has one.
    The view model carries the offer of the answer, the prompt opens when it is there, and the controls keep only whether the player closed it.
    A continued game shows no prompt, because only the answer of a new move carries the offer (#530).
    While the prompt is open, the controls play no slide, so a key of the web page cannot answer the offer for the player.
    Since #179 an undo button takes back the last slide through `undo()`, and since #678 it is a small icon in the bar of the game. It takes no press while no slide can go back.
    The controls draw no redo button, because Merge never redoes (decision 4).
    An undo of the slide that made the target gives the flag back as false, and `UndoMove` never offers: the game is again before its first target, so the same slide offers again with no stored value.
    `registeredGames()` gives the Merge parts with `mergeScreen(figure)`.
    Since #292 a swipe anywhere on the board plays a slide too, and on the web the arrow keys and the keys Q, E, Z and C play one.
    `nearestWay(ways, angle)` in `merge-slide-ways.ts` gives the way whose angle on the screen is nearest to an angle, the first of two equally near ways clockwise from the north, so each figure answers with its own ways and no code branches on the figure.
    `MergeControls` wrap the board in the swipe area of the stage, `SwipeArea` of `swipe-area.tsx`, a pan gesture of `react-native-gesture-handler` 3.3: when the finger lifts, `swipedWay(ways, dx, dy)` in `src/infrastructure/ui/slide-input.ts` plays the way nearest to the angle of the swipe, and a swipe shorter than 24 px plays nothing.
    Since #825 the tiles follow the finger during the swipe: the worklet `pullAlong()` takes the way nearest to the finger, and each tile moves 0.4 of the pull along it, up to 0.22 of the cell size. The pull is feedback only. The move plays on the release, and a swipe that is too short brings the tiles back.
    The gesture area holds the board only, so a press that starts on the undo button is a press, not a swipe.
    `useSlideKeys(ways, play)` in the same file listens to the key events of the page only when `Platform.OS` is `web`: the right arrow has 0°, the left arrow 180°, the up arrow -90°, the down arrow 90°, E -60°, Q -120°, Z 120° and C 60°, and a key that the system repeats plays nothing more.
    Only layer 4 reads the platform, and no presenter or use case knows the input.
    This choice by `Platform.OS` is the one exception of rule R-platform-layer of `AGENTS.md` to an interface with one adapter per platform.
    Since #678, as in the team prototype, the swipe area of the board is one accessible element, named by the board text of the view model, with one accessibility action for each way of the figure, named by its compass name and labeled with its `play.merge.slide.<way>` text, so a screen reader plays every slide.
    `app/_layout.tsx` wraps the app in `GestureHandlerRootView`, which the gesture needs.
    Since #291 the player can also drag a tray piece of Hexa Lines onto the board, and the press input stays.
    The second part of #291 gives the same drag to a Hexa Fit piece, at the rotation step that the tray shows, and to a Hexa Sort stack. `PieceDragArea` of `piece-drag.tsx` keeps the drag of the parts of one tray for the three controls, and each control gives a `DragPart`: its copy at the cell size of the board, the cell that the preview draws and the intent of a release on a space. So the area names no game, and the controls keep their own intents.
    The area wraps each tray piece in a pan gesture that starts after 6 px, and it draws a copy of the piece, at the cell size of the board, which follows the pointer.
    Since #825 the gesture, the copy and the search of the place run on the UI thread, in worklets over shared values, so React draws nothing for a movement of the pointer (decision 72).
    On a touch the copy floats above the finger, and the release counts at the copy. Since #825 the lift is 1.5 times the cell size of the board in play, from 44 to 72 px, and no longer 56 px on every board.
    The ref of `BoardView` gives a `BoardTarget`, whose `measure(found)` measures the board in the window once per drag and gives a `MeasuredBoard`. Its `dropSpaces(anchor)` gives the spaces as plain data from `dropSpacesOf()` of `src/adapters/board/board-layout.ts`, and its `covered(at, cells, anchor)` asks `coveredBy()` for the spaces that a part covers with its cell `anchor` on the space `at` (#291, #825).
    The worklet `placesAt()` of `drop-lookup.ts` takes the nearest center of these spaces and checks that the point is inside the outline of that space, so it reads only what `BoardLayout` gave and no code branches on the figure or the game.
    A release on a space sends the intent of a press on that space, a `LinesIntent`, a `FitIntent` or a `SortIntent`, with the origin of the piece on the point, so the move mapper and the rules decide it as they decide a press.
    A release anywhere else sends nothing, and the copy goes back to its place in the tray in 120 ms (#825).
    Since the second part of #291 the drag shows a preview, green or red, that the rules decide through `PreviewMove` (decision 72), and a release on a red place sends nothing.
15. **Builder on the levels and on the board.**
    The statement puts Builder on the levels of Fit and Sort (§3.3), so `ILevelBuilder`, `FitLevelBuilder` and `SortLevelBuilder` stay.
    A builder builds an object made of parts, never a flat record, and each step returns the builder.
    Since #166 `ILevelBuilder<TLevel>` in `src/domain/progress/level-builder.ts` holds the two steps that every level has: `withTopology(topology: TopologyId)` and `build()`.
    Since #525 each concrete builder adds one public typed step for each part of the level of its game, and each step takes domain values.
    `LevelDefinition` is the Director of the pattern: `buildWith(builder, reader)` gives the builder the topology of the level file, then the section reader of the game gives it each part of the section, and then the definition asks for the level (decision 24).
    The reader is an `ILevelReader<TBuilder>` of layer 1 that layer 3 implements: `FitSectionReader` and `SortSectionReader`.
    `FitLevelBuilder<TCoord>` in `src/domain/variants/hexa-fit/fit-level-builder.ts` holds the `GeometryFactory` that it receives.
    `withTopology()` refuses a topology of another family with a `RangeError` that carries the topology and the geometry as its `cause`.
    So the geometry of the level reads each coordinate: `FitSectionReader` receives the geometry of the builder, and `createCoord()` turns each list of numbers of the file into a `TCoord` (decision 17).
    The steps of a Fit level are `withFigure()`, `withPieces()`, `withWitness()` and `withStars()`.
    `FitSectionReader` in `src/adapters/fit-section-reader.ts` checks at runtime each field that it reads, because a level file has no compile-time types, and a value that it refuses goes into the error as its `cause`.
    Since #424 both section reads use the one function `fieldsOf(value, names, refusal)` for each JSON object, since #525 in `src/adapters/level-fields.ts`: a value that is no object, or that lacks a field of `names`, throws the error that `refusal` builds, and the result names exactly the fields of `names`.
    Its type parameter `TName extends PropertyKey` makes the compiler infer each name as a literal key, and each field stays `unknown` until the reader checks it.
    `build()` checks A5: the areas of the pieces add up to the area of the figure, and the witness places each piece once and covers each cell of the figure once.
    Then it creates the level through `FitLevel.of()`, so a level with two pieces of one id cannot exist (decision 46).
    The level keeps no witness: only `build()` reads it.
    Since #167 `SortLevelBuilder<TCoord>` in `src/domain/variants/hexa-sort/sort-level-builder.ts` implements it too, with the steps `withBoardSize()`, `withGoals()`, `withSource()` and `withStars()`.
    It holds the `GeometryFactory` that it receives, and `withTopology()` refuses a topology of another family with the same kind of `RangeError`, because the topology of the level says which board the size gives.
    `SortSectionReader` in `src/adapters/sort-section-reader.ts` checks the section at runtime and turns each number and each text of the file into its domain object: the radius r into the `RegionSize` r + 1, the goals into a `GoalCount`, the seed into a `Seed`, each color name into a `Color`, each stack into a `ColorStack` and each star into a `SortStarThreshold`.
    The hex region of size n holds the cells at distance n - 1 or less from its center, so the radius 2 gives the 19 cells of the format.
    The square and triangle regions grow from a corner, so on those topologies the radius r gives a region of r + 1 cells per side.
    A source with a seed and stacks, or with neither, throws a `RangeError`.
    `build()` creates the level through `SortLevel.seeded()` or `SortLevel.fixed()`, so the level checks its own data, and `SortLevel.withStars()` gives it the thresholds (decision 47).
    Only `build()` returns the level.
    In class on 2026-10-30 the professor put a builder on the board too.
    It builds the logical structure of the board and nothing more.
    Each step returns the builder, and only `build()` returns the board.
    So `BoardBuilder` in layer 1 is a Builder (statement §3.3).
    It holds a `GeometryFactory` and has two construction paths: `withRegion(size)` for Lines, Sort and Merge, and `withFigure(figure)` for the Fit figure (§1.2).
    `SortFactory` asks it for the board region of the level, `FitFactory` asks it for the figure board, and `LinesFactory` and `MergeFactory` use it with no level.
    Reasons: the two construction paths, the square, triangle and 3D rows of §8 (D4), and the generic coordinate of decision 16.
    Team decision D9.
    Views 5 and 6.
16. **A generic engine: the engine asks the topology for every coordinate calculation.**
    The engine names carry no geometry: `Board<TCell, TCoord, TAxis>` and `GridTopology<TCoord, TAxis>`.
    `TAxis` is the axis class of one topology (issues #86 and #207, decision 45): a class with a closed set of instances, `HexAxis`, `SquareAxis` or `TriangleAxis`.
    The bound is the engine interface `GridAxis`, which holds only `equals()`, and the parameter defaults to its bound, so `GridTopology<TCoord>` is a topology with any axis and `Board<TCell, TCoord>` is a board with any axis.
    An axis steps along itself from a cell with `forward()` and `backward()`, so a topology keeps no table of steps by name: `line()` asks the axis.
    The topology names no direction (#416, option A, decided on 2026-11-26).
    Until #416 `GridTopology` took a third parameter, `TDirection extends GridDirection`, for `neighbor()` and `directions()`, and only tests called them.
    A slide is an axis and a sense: Hexa Merge slides along `Slide.axis` with a `SlideSense`, and the triangle grid has 3 directions but 6 slide ways, so a direction cannot model a slide.
    Each topology keeps its direction class, `HexDirection`, `SquareDirection` or `TriangleDirection`, private to its file: a direction holds a step, and `neighbors()` asks its `neighborOf()`.
    So a new topology, such as triangular cells or a 3D board, writes no public direction class.
    `HexCoord` and `HexTopology` are only the hexagonal family (decision 17).
    `Board` is the `HexBoard<TCell>` of statement §3.1, which calls its names «orientativos».
    `TCoord` reaches `Piece`, `ShapeNode`, `BoardShape`, `BoardState` and the moves (`PlacePiece.at`, `PlaceStack.at`).
    `GameEngine` declares `TCoord` next to `TCell`, `TMove` and `TState`, and bounds `TState` by `BoardState<TCell, TCoord> & Cloneable<TState>` in its template box.
    `IVariantFactory`, `GameRepository` and the game use cases declare `TCoord` too, because their members name `Board<TCell, TCoord>`, `Piece<TCell, TCoord>` or `MoveResult<TCell, TCoord>`.
    `IGameRules` and `BaseGameRules` take two type parameters, `TMove` and `TState`: none of their members names a cell or a coordinate.
    The variant classes drop the `Hexa` prefix, for example `LinesRules` and `FitFactory`.
    `GridTopology` owns `rotate()`, `translate()` and `region()`, and the engine reaches a coordinate only through it.
    Since #206 the work has two owners (decision 44).
    A coordinate is an immutable class that does the calculations on its own values: it compares itself with `equals()`, and it gives its sum, its opposite, its distance, its turn of one step and its text.
    The topology does what belongs to the grid: the key, the neighbors, the axes, the lines, the rings and the regions, and the count of steps of a rotation.
    Adding two coordinates one component at a time works for hexagons and squares, so `HexCoord` and `SquareCoord` have `plus()`.
    It fails for triangles, because the parity of column plus row decides whether a triangle points up or down, so `TriangleCoord` has no `plus()`: it has `translated(offset)`, which counts lattice cells.
    With this rule, triangular cells and a 3D board (§8) each mean one more coordinate type and one more topology, plus new level data.
    In class on 2026-10-30 the professor asked for one generic board for hexagons, triangles and squares.
    The square topology cannot catch the parity coupling, because a square adds coordinates the same way a hexagon does.
    Issue #69 added an engine test that translated a piece by an odd offset on the triangle topology. Since #496 the use case test of the Lines pieces of `StartGame` fails when code adds two coordinates one component at a time.
    The type system also enforces the rule of issue #69.
    `TCoord` has no bound, so engine code cannot read a component of a coordinate and cannot call an operation of one: `c.q` and `c.equals()` do not compile there.
    Engine code must ask the topology for every calculation, and it compares two coordinates through `GridTopology.key()`.
    Issue #206 decided to keep `TCoord` without a bound.
    Team decision D10.
    Views 1, 2 and 6.
17. **A geometry family (Abstract Factory).**
    `GeometryFactory<TCoord>` in layer 1 creates the coordinate, the topology and the piece shapes of one geometry.
    `HexGeometry`, `SquareGeometry` and `TriangleGeometry` are the real families. Tests play the engine on the square and triangle families (D4), and a test plays `GameEngine` with a cell type that exists only in the tests (APP-NFR-13).
    `BoardBuilder`, the level builders and each `IVariantFactory` receive it by composition, so no class exists per game and geometry.
    The factory gives the parts, and the Builder assembles them.
    Screen layout per geometry stays outside the domain factory.
    Since #165 it is `BoardLayout<TCoord>`, one Strategy per figure: `HexLayout`, `SquareLayout` and `TriangleLayout`.
    Since #393 it lives in layer 3, `src/adapters/board/`: a layout converts a domain coordinate into screen numbers and imports no package, so the rule of layers 3 and 4 puts it there ([layers.md](layers.md#the-rule-of-layers-3-and-4)).
    `BoardView` and the renderers stay in layer 4.
    `cellSize(): number` gives the diameter of the largest circle inside a cell, and `centerOf(at: TCoord): ScreenPoint` gives the center of that circle.
    Since #296 `outlineOf(at: TCoord): readonly ScreenPoint[]` gives the corners of the cell around that center: six for the hexagon, which points up, four for the square, and three for the triangle, which points up or down as `TriangleCoord.isUp()` says.
    Two neighbor outlines share one whole side, so the cells touch with no gap and no overlap. No test checks the box of a cell: the repository has no interface test (APP-NFR-16).
    `cellBoxOf(layout, at)` turns the outline into a `CellShape`: the box that holds the outline, the corners and the center of the circle in that box, and the diameter of the circle.
    `BoardView` and `fittedCellSize()` read the box, so the frame of the board holds every whole outline, and the renderers draw the corners with `react-native-svg`.
    The touch box of a cell stays the square of the side `cellSize()` around its inner circle: it holds the center of its cell and no center of a neighbor, so a press never reaches a neighbor, while the box of a triangle outline covers half of each side neighbor.
    Until #296 the contract gave only the circle, and decision 17 said that a renderer that draws inside the circle fits every figure.
    That was true for the place of a cell but not for its look: every figure showed round cells, and the player saw no change of figure (APP-FR-16).
    So the layout of the figure now gives the outline, and `BoardView` and the renderers still hold no branch on the figure.
    An SVG polygon draws the three outlines and an empty outline alike; native views cannot draw the outline of a hexagon or of a triangle that points down.
    A layout reads the two values of a coordinate through its `deliverTo(receiver)` (decision 44).
    View 4.1.
    Issue #153 adds `GeometryFactory`, `HexGeometry`, `HexTopology`, `HexCoord` and `BoardBuilder` to `src/domain/engine/`.
    Since #206 `HexCoord`, `SquareCoord` and `TriangleCoord` are classes with private values (decision 44), and view 6 draws the three.
    Issue #160 adds `SquareGeometry`, `SquareTopology`, `TriangleGeometry` and `TriangleTopology`, which replace the test doubles.
    Since #422 view 6 draws the three families: each concrete factory, its coordinate and its topology, which implements `GridTopology`.
    It also adds `GridTopology.neighbor(c: TCoord, direction: TDirection): TCoord`, which view 2 does not draw, so each topology rejects a direction that it lacks at runtime. #416 removes it with `directions()`, because only tests called them (decision 16).
    Issue #161 gives the family to the four variant factories: each one keeps a `GeometryFactory<TCoord>` and builds its board with `BoardBuilder`.
    Since #166 `FitLevelBuilder` keeps one too, and since #525 `FitSectionReader` turns each coordinate of a level file into a `TCoord` with `createCoord()` (decision 15).
    `GeometryFactory` keeps the `TopologyId` of its family private, and `isOfFamily(id)` tells whether the geometry is of a family (#234).
    Since #207 `TopologyId` is a class with the closed set `hex`, `square` and `triangle` (decision 45), and view 6 draws that use with the verb `ISOFFAMILY()`.
    `MergeFactory` binds `TAxis` to `GridAxis`, because the family contract gives a topology with any axis.
    `FitLevel` adds `topology`, and `FitFactory` throws a `RangeError` for a level of another family (S3-08 in #151, confirmed on 2026-12-12).
    Team decision D11.
    View 6, and the scenario `new-geometry` of [extensibility.md](extensibility.md#a-new-geometry).
18. **Single scope, not a static Singleton.** §3.3 names «Singleton (o inyección de dependencias con alcance único)», with `AudioManager` and `SessionManager` as its examples.
    `CompositionRoot` creates `SessionManager` once and injects it, and it creates `AudioManager` the same way (#50).
    No class has a static `instance()`, so a test can pass its own.
    Since #707 the root builds the use cases of each game, of the account and of the leaderboards with three builder functions, `buildGameUseCases()`, `buildAccountUseCases()` and `buildLeaderboardUseCases()`, each in its own file of `src/infrastructure/`: `game-use-cases.ts`, `account-use-cases.ts` and `leaderboard-use-cases.ts`.
    The root keeps the list of what it offers and the order of the wiring, and `decorate.ts` holds the `Decorate` type and `sessionAspect()` that the builders share.
    A builder is a function with no state and no instance: the root still creates each object once and gives it to the builder, so a new game or service edits one builder and the single scope does not change.
    Only `root-provider.tsx` imports the root, and the root imports the builders (rule R-root-imports).
    `AudioManager` was `AudioFacade`, and it stays the audio Facade of the design.
    `SessionManager` was `SecureSessionStore`, and it implements `SessionStore`.
    Team decision D12.
    Views 4.3 and 4.4.
    Since #162, `CompositionRoot` lives in `src/infrastructure/composition-root.ts` (S3-06 in #151).
    It is the only module that imports from every layer, and `app/_layout.tsx` only calls it through `CompositionRootProvider`.
    It takes a `RootDrivers` with a `Clock` and a `Logger`: the app gets `SystemClock` and `ConsoleLogger` of layer 3, and a test passes its own.
    From the clock it builds `SeededRandomSource`, the one `RandomSource` of the root, and every `StartGame` takes it: it gives one `RandomDraw` to each new game (#530, decision 25).
    From #417 until #530 `registeredGames()` gave it to `LinesFactory`, `MergeFactory` and the `SortFactory` of every Sort level.
    It also builds `SequentialMatchIds`, the one id generator of `MatchId` (decision 52).
    It builds one `GameEventBus`, subscribes `AchievementCounterListener` to it, and gives the bus to every `ApplyMove` (#233, #362).
    The listener takes `CountMoveEvent` through `decorate()`, as every other use case of the root (#557).
    `gameUseCases(gameId, figure)` builds one `StartGame`, `ApplyMove`, `UndoMove` and `RedoMove`, since #295 one `PauseGame` and one `ResumeGame`, since #685 one `ReadPlayTime`, and since #291 one `PreviewMove`, per game and figure over one `InMemoryGameRepository`, each through `decorate()`, and gives the same `GameUseCases` on each call for that game on that figure.
    With a local store, each game and board figure gets a `LocalGameRepository`, one `SavedGameKeeper` and one `EndSavedGame` through `decorate()`, and its `ApplyMove`, `UndoMove`, `RedoMove`, `FinishGame` and `GamePresenter` take them (#529, #531, decision 61). Since #627 it also builds `StartNewGame`, `ContinueOrStartGame` and `OpenGame` over them, and the presenter takes those.
    The keeper is a `SavedLevelGame` for a game with levels and a `SavedGameScore` for a game with no levels.
    Since #530 the root also builds its `FindSavedGame` and `ContinueSavedGame`, and since #531 its `KeepSavedGame`, through `decorate()` for `GamePresenter`, and gives its `LocalGameRepository` the `MoveCodec` of the registry entry.
    Since #809 `GameUseCases` holds the saved game of a game in one optional member, `savedGame: SavedGameParts`: its keeper as `keeper`, `FindSavedGame`, `ContinueSavedGame`, `EndSavedGame`, `KeepSavedGame`, `StartNewGame`, `ContinueOrStartGame` and `OpenGame`.
    The code that reads one of them reads all of them, so a root with no local store, or a game with no move codec, has no `savedGame` at all, in place of eight optional members.
    `gameSession()` gives `savedGame` to `GamePresenter` as its `SavedGameUseCases`, or `noSavedGame()` when it is missing, and `finishGame()` gives its `keeper` to `FinishGame`.
    Since #323 every use case of the root goes through one private `decorate(useCase, name)`.
    It builds the chain of aspects with `wrapInAspects()` of `src/application/aspects/use-case-aspect.ts`, from the outside in: the first aspect sees the call first and the result last.
    `decorate()` takes the inner aspects of each use case, so a later aspect enters a chain in one place.
    Decision 69 lists the chain of each use case (#344).
    `test/infrastructure/composition-root-decorate.test.ts` checks through the root that each use case of decision 69 leaves its own log entry.
    `test/infrastructure/composition-root-session.test.ts` checks that the log keeps a call of a leaderboard that `SessionAspect` rejects, so `LoggingAspect` is the outer aspect.
    `StartGame` takes one `LevelGameFactories` and the one `LevelRepository` of the root, so it starts every level of its game (decision 59).
    With a local store, the root also builds one `SaveProgress` per game and figure through `decorate()`, over the progress repository and that `InMemoryGameRepository`, and `GameUseCases.saveProgress()` gives it (decision 61, #523).
    **The board figure (#171, APP-FR-16).**
    The root builds one `GameRegistry` for each `BoardFigure` of `boardFigures()` in `src/infrastructure/registered-games.ts`: the hexagon, the square and the triangle, in the order of the figure selector, and keeps them in `games: Map<TopologyId, GameRegistry>`.
    A `BoardFigure<TCoord>` holds the `TopologyId` of its family, its `GeometryFactory<TCoord>`, the `layoutOf(size)` of its `BoardLayout<TCoord>` and the Fit level of the first content on the figure, if the figure has one.
    One helper builds each figure, so the geometry, the layout and the level name one coordinate type.
    `registeredGames(figure, clock)` gives every variant factory the geometry of the figure, so the choice of the figure changes only the `GeometryFactory` that the root passes, and no engine or variant file differs.
    `figures()` lists the `TopologyId` of each figure, `registry(figure)` gives the registry of a figure, and `gameUseCases(gameId, figure)` the use cases of a game on it.
    `registry()` and `gameUseCases()` take the hexagon when the caller names no figure, as before #171, and a value that is not a figure of the root throws a `RangeError`.
    A game on two figures has two sets of use cases over two repositories, so the figures share no running game.
    Hexa Fit offers only the levels whose `topology` names the figure (S3-08 in #151, confirmed on 2026-12-12).
    Since #354 the first content has one Fit level on each figure: `firstFitLevel(topology, geometry)` builds three cells in a row through the geometry of the figure, so the registry of each figure holds a Fit entry, and each map shows four worlds.
    Since #173 the map opens the level selector of Fit and Sort, which starts a bundled level by its id, and a game route with no level id still starts that first content (decision 63).
    Since #168 `ListLevels` gives an empty list when no level matches the figure, which S3-08 confirms (decision 58).
    Since #417 the root draws no seed when it builds a registry: each match draws its own seed, in the order of the matches of the app session.
    With the native player of its drivers, `RootDrivers.sounds`, the root also builds one `AudioManager` of layer 4, subscribes it to the bus and gives it to `LoadSettings` and `UpdateSettings` as their `SoundSwitch` (#50).
    `AudioManager` starts muted, so nothing plays before the stored settings arrive.
    It plays one effect for each `GameEnded`, with one for a victory and one for a defeat, and the effect of each cue of the steps of a move, `place`, `lines-cleared`, `tile-merged` and `stack-cleared` (#699, decision 71), `invalid` for a move that the game refuses (decision 71), and the music in a loop; it adds no domain event.
    It plays through the `SoundPlayer` interface, which `DeviceSoundPlayer` implements with `expo-audio`. It plays the audio files that the team synthesized ([ASSETS.md](../ASSETS.md) lists each one). The buttons of the screens play `tap` through `tap()` of `ScreenServices`, which calls `AudioManager.tap()` under the same mute; the hook `useTap()` of `src/infrastructure/ui/use-tap.ts` wraps a press handler.
    A root with no player takes a `SoundSwitch` that does nothing, and it subscribes no sound listener.
    Since #45 the root builds one `SessionManager` in layer 3 over the `SecretStore` of its drivers, and gives it to `Register` and `Login` (decision 65), and since #462 to `LoadAccount` and `SignOut`.
    `RootDrivers` takes the transport `api` and the secure storage `secrets` for them: the app gets `ApiClient` and `DeviceSecretStore`, and the web build gets no `secrets` (#466, decision 65).
    **The saved progress (#181).**
    With the local store of its drivers, the root builds one `LocalProgressRepository` and keeps it as `progress` for every consumer of the saved progress (#323).
    Two saves of Hexa Fit on two figures at the same time go through the one queue of that repository, so the progress keeps both results.
    `test/infrastructure/composition-root-decorate.test.ts` checks through the root that `ListLevels` and `LoadProgress` then read both results.
    Over it, the root builds `ListAchievements` once (#188) and `ListLevels` once (#173, decision 63), and it builds `LoadProgress` once (#410), each through `decorate()`: `loadProgress(): UseCase<LoadProgressRequest, ProgressSummary | undefined>` gives it.
    Its request names the game, as the request of `ListLevels` does, so one instance reads every game.
    It also takes a `LocalPendingScores` over the same store and every board figure (#529, decision 57).
    The store stays optional: a root with no store offers none of them, so `listAchievements()`, `listLevels()` and `loadProgress()` throw a `RangeError`, as for a board figure that the root does not offer.
    **The screens (#411).**
    The root builds the presenter of each screen: `homePresenter(figure)`, `achievementsPresenter()`, `levelSelectorPresenter(gameId, figure)`, `accountPresenter()` (#45) and `gameSession(gameId, figure)`, whose `GamePresenter` takes the four game use cases of `gameUseCases()` and the state mapper and the move mapper (#405) of the registry entry of the game.
    Since #809 `GamePresenter` takes its collaborators as one object, `GamePresenterCollaborators`, with a name for each, as `RootDrivers` names the drivers of the root: a reader of `new GamePresenter({ … })` sees which collaborator is which, and a new collaborator adds one member and moves none.
    Every member stays required (#707).
    Since #809 `registered()` also takes the optional parts of a game, `levels`, `offer` and `codec`, as one last object, `OptionalGameParts`, so a registry entry names each part that its game has and writes no `undefined`.
    The root knows every piece that a presenter takes, so the root is the one place that builds it, as it builds the use cases.
    Each call builds a new presenter, because a presenter keeps the state of one screen: the hook of the screen keeps it in React state for the life of that screen, and the hook keeps no other state.
    `ScreenServices` in `src/infrastructure/ui/screen-services.ts` is the closed interface of the screens: the operations that a hook or a route reads, such as `gameIds(figure)`, `gameTone(figure, gameId)`, `gameRoute(figure, gameId)` and `figureShape(figure, size)`. The file lists them all.
    Since #519 `homePresenter(figure)` gives the presenter the one `LoadProgress` of the root, or none for a root with no store, and the presenter calls it when the map opens (decision 53).
    So `ScreenServices` has no `loadProgress()`, and no hook runs a use case.
    `CompositionRoot` implements it.
    `CompositionRootProvider` in `src/infrastructure/root-provider.tsx` builds the root once and puts it in the React context as `ScreenServices`, and a hook reads it with `useScreenServices()`.
    Since #163 it renders the routes only after the root loaded the saved settings (decision 12).
    So a hook or a route asks for these pieces and for no other piece of the root: the root is no service locator (Seemann and van Deursen, ch. 5).
    The rule `only-provider-imports-root` of `.dependency-cruiser.cjs` keeps every other module of `src/` and `app/` from importing the root, and `pnpm arch` fails on such an import.
    The web export reads the ids of its pages from `gameRouteIds()` and `levelRouteIds()` of `src/infrastructure/route-ids.ts`, which list the entries of `registeredGames()` and build no root.
    Since #581 a driver or an adapter runs no contract suite of its own: the tests of the use cases and of the root check it through its port. `GameEventBus` keeps the contract suite of `GameEventPublisher`, the same suite as the test fake. `test/support/contracts/level-repository-contract.ts` keeps only the type `LevelData` of the level doubles.
19. **`TimedRulesDecorator`.**
    It implements `IGameRules`, wraps an inner `IGameRules` and times the game with a `LevelTimer` that reads the time through `Clock` (rule R-domain-determinism).
    Each reading of `Clock.now()` is a `ClockReading`, and the timer keeps its start and its stop as two `ClockReading` values (#238).
    `GameEngine` calls only `playTurn()`, and `BaseGameRules.playTurn()` calls its own `evaluate()`.
    So the decorator wraps `playTurn()`.
    `LevelTimer` starts on the first accepted turn and stops when that turn ends the game, so `evaluate()` ends the game inside the turn (#157).
    Since #413 `IGameRules` declares only `validMoves()` and `playTurn()` (decision 21), so the decorator wraps two members: `validMoves()` only passes to the inner rules, so a question outside a turn does not move the clock.
    Since #291 `IGameRules` also declares `accepts()`, and the decorator passes it to the inner rules too: the preview of a drag asks about a move many times, and none of these questions starts the clock (decision 72). Since #825 the same is true of `spacesClearedBy()`.
    A rejected move starts nothing and stops nothing.
    The timer lives outside the cloned state, so an undo takes the move back and the clock goes on.
    `LevelTimer` is a part with identity inside the game of decision 26: it changes in place through `start()`, `stop()`, `pause()`, `resume()`, `goOnFrom()` and the operation that `rollbackPoint()` answers, so it is an object with identity, not an immutable one.
    Its `LevelTimerId`, a typed id, is its identity: the timer takes the id in its constructor, the id never changes, and `LevelTimer.equals(other)` compares two timers by that id only, whatever their `ClockReading` values hold (decision 50).
    **A pause stops the clock (#428, option A1, decided on 2026-11-26).**
    Until #428 a pause did not stop the clock, and the reason was that the engine does not tell the rules about a pause.
    That reason was about the rules, but the root holds the timer (decision 26), and the root is the only class that knows about a pause.
    The time of a Fit level counts for its stars (DS-6), so a clock that runs during a pause punishes the player for an interruption.
    And after any operation on the game, all its invariants hold (class of 2026-11-13), so the root tells its timer about a pause.
    **`PauseGame` and `ResumeGame` reach the pause (#295).**
    Until #295 no use case called `GameEngine.pause()` or `resume()`, so the two rules of the pause had no case through a use case.
    `PauseGame` and `ResumeGame` of `src/application/game/` call only the root, as `UndoMove` does (decision 26), and the pause sign of the game screen calls them through `GamePresenter`, so no screen calls the engine.
    The engine keeps both rules: a paused game accepts no move, undo or redo (GEN-09), and the paused time does not count in the time of a level (TIM-04).
    Both answer no value, because the board and the score do not change, and each has one failure code of its own, `pause-failed` and `resume-failed` (decision 62).
    So option A1 won: `ITimed` declares `pause()` and `resume()` beside `elapsedMs()`, and `GameEngine.pause()` and `resume()` call them for a timed game.
    `LevelTimer` keeps the `ClockReading` of the pause in progress as `pausedAt` and the sum of the ended pauses as the `ElapsedTime` `pausedFor`, and `elapsedMs()` leaves both out with `ElapsedTime.plus()` and `minus()` (decision 42).
    It never changes `startedAt`.
    A timer that has not started, that has stopped or that is already paused ignores a pause, so a pause before the first turn, a second pause and a pause after the end change no time.
    A resume with no pause changes nothing.
    `start()` does not end a pause, so the call of the decorator on each accepted turn cannot undo one.
    A paused game refuses a move and an undo, so the clock stays paused until `resume()`.
    A second `GameEngine.start()` puts the game back in the playing phase, so it resumes the timer too, and the time of play so far stays (the implementer's answer to the open question of #428).
    The rules need no change: the decorator wraps only `playTurn()` and `validMoves()`.
    No use case pauses a game yet: `PauseGame` and `ResumeGame` come with #295, the task that has a caller.
    The recommended option without its step 3 is option A1.
    The other option kept the decision and dropped the pause criterion of #295, so the clock of a Fit level kept running while the pause sign was on the screen.
    **A saved time goes on (#531, SAV-13, proposal).** `ITimed` also declares `goOnFrom(time)`, and `GameEngine.goOnFrom()` calls it for a timed game.
    `ContinueSavedGame` calls it after the replay, with the time of the saved record, so the time away and the time of the replay do not count.
    `LevelTimer` keeps that time as the `ElapsedTime` `carried`, takes the reading of now as `startedAt` and forgets the ended pauses, and `elapsedMs()` adds `carried`.
    A timer that has not started, that has stopped or that is paused ignores the call.
    The rejected option: add the saved time to the answer of `elapsedMs()` outside the timer. The stars of a continued level read the timer, so they would miss the time before the app closed.
    `ClockReading.elapsedSince(earlier)` gives the time between two readings, so a clock that goes back gives a time of 0, never a negative time.
    **A turn that throws gives the timer back (#866).** The scoring runs after the decorator, so a turn can throw when the timer has already kept its start or its stop.
    So `ITimed` also declares `rollbackPoint()`: it keeps the start and the stop of now, and it answers the operation that writes them back.
    `GameEngine` takes the point before the rules play the turn, and the `catch` that gives the phase back calls the operation (decision 21).
    A last turn that throws leaves the clock running, so a pause before the retry does not count (TIM-04), and the retried last turn gives the real end.
    A first move that throws leaves the clock not started (TIM-01, TIM-02).
    `start()` and `stop()` write only these two readings, and no pause, resume or `goOnFrom()` runs inside a turn, so the point keeps nothing more.
    An undo is not a rollback: it takes a saved move back, and the clock goes on.
    Until #866 the rollback left the timer as the failed turn had set it, and the next accepted turn cleared the stop.
    The rejected option: stop the timer only when the engine keeps the turn. It does not cover the start, and it takes half of its work from the decorator.
    `FitFactory` gives each game a new timer over the injected `Clock`, because Fit stars use time (§1.2).
    `FitFactory` takes the `Clock`, and `createTimer(matchId)` builds the id of each new timer from the `MatchId` of the game with `LevelTimerId.of(matchId)`, so each timer has the local id of its match (decisions 50 and 52).
    `FitRules` holds no timer code.
    Since #46 `SortFactory` takes the `Clock` too and gives each game a timer in the same way: the backend asks for the time of each level result (DS-5), though Sort gives no star by time (D22, decision 66).
    Only Lines and Merge have no timer.
    **The path of the time (#234).**
    The variant factory gives the timer as an optional part of the game, as it gives the history (decision 3): `IVariantFactory.createTimer(matchId)` returns a new `LevelTimer`, or `undefined` for a variant with no timer.
    `GameFactory` wraps the plain rules of `createRules()` in `TimedRulesDecorator` with that timer and gives the same timer to the root (decision 40).
    So the decorator starts and stops the timer, and the root reads it.
    The root keeps the timer as `ITimed`, which shows no id, and it hands out no timer: `GameEngine.elapsedTime()` returns the `ElapsedTime` of a timed game, or `undefined` for a game with no timer (decision 27).
    `moveResultOf()` copies that time into `MoveResult.elapsedMs` for a timed game (decision 29).
    `IGameRules` has no `timed()`, so no rules class answers for a timer.
    `elapsedMs()` returns the `ElapsedTime` of `elapsedSince()`, a whole number of milliseconds of 0 or more, so the reading drops a fraction of a millisecond that the clock gives (decision 42).
    `FinishGame` builds `GameResult` from it (#180, #518).
    It follows the Decorator example of §3.3.
    View 7 joins the decorator to the `IGameRules` that it wraps with a hollow diamond on the side of the decorator, labelled `decorate 1` (decision 23, change of 2026-11-24).
    Team decision D14.
    Views 1, 3 and 7.
20. **No `MenuState`.**
    State keeps D2: `GamePhase` covers the lifecycle of one game, and the menu is navigation in the presentation layer.
    A `MenuState` in layer 1 would put navigation in the domain.
    Team decision D14.
    View 1.
21. **Template Method in an abstract base class.**
    The abstract `BaseGameRules` implements `IGameRules`.
    Its template method `playTurn()` calls the abstract steps `isValid()`, `apply()`, `resolve()` and `evaluate()`.
    Each variant rules class extends it.
    **The contract keeps two members (#413, option A-strict, decided on 2026-11-26).**
    `IGameRules` declares only `validMoves()` and `playTurn()`.
    `GameEngine` calls only `playTurn()`, so a contract with the four steps made the engine depend on members that it never uses (statement §3.2, ISP).
    `validMoves()` stays public, because statement §3.1 says that the rules define the valid moves, and decision 33 gives it a reader.
    The four steps are `protected abstract` in `BaseGameRules` and `protected` in the four variant rules classes: in the Template Method of GoF the primitive operations are protected, so only the template method calls them (statement §3.3).
    `TimedRulesDecorator` wraps the two members, and no test calls a step: the variant tests pin each outcome through `playTurn()` (statement §3.6).
    The abstract class still holds the four duties that statement §3.1 lists, so the deviation is only in the interface.
    **A third member, `accepts()` (#291, decision 72).** `GameEngine.accepts()` asks the rules whether a move would be accepted, for the preview of a dragged piece, so the engine now depends on a third member that it uses. `BaseGameRules.accepts()` answers the first step, `isValid()`, and plays nothing; no variant rejects a move in `resolve()`, so the answer is the answer of the turn. `isValid()` stays protected.
    **A fourth member, `spacesClearedBy()` (#825, decision 72).** `GameEngine.spacesClearedBy()` asks the rules which spaces a move would clear, so the preview of a piece of Hexa Lines marks the lines that the drop completes. `BaseGameRules` answers none, and `LinesRules` overrides it: it plays `apply()` and `resolve()` on the copy that the engine gives, so the answer is the answer of the turn. The type `SpaceOf<TState>` reads the coordinate type from the state type, so `IGameRules` keeps its two type parameters (decision 16).
    `resolve()` never rejects a move in the four variants today: only a test double of `BaseGameRules` rejects there. #413 records it and changes nothing.
    When `resolve()` rejects the move, `playTurn()` returns that rejected resolution and does not call `evaluate()`.
    A rejected move never ends the game, and two guards enforce it.
    `Resolution.evaluated()` on a rejected resolution throws a `RangeError`, so a custom `playTurn()` that evaluates a rejected resolution fails, and `GameEngine.tryPlay()` rethrows that error with the state kept.
    For a rejected resolution that still carries a final outcome, `GameEngine.tryPlay()` returns a rejected resolution with the outcome `playing`, keeps the phase `playing` and publishes no event.
    The engine computes the next phase before it commits the turn.
    An outcome that the phases do not know throws a `RangeError`, and the state and the phase stay as they were.
    When a turn throws, the rollback covers the whole state, the phase and, since #866, the timer of a timed game (decision 19).
    The piece source lives in the state (decision 31), and a draw replaces it only in the copy of the turn (decision 51).
    So a turn that is retried after a throw draws the same piece, and a move that `resolve()` rejects leaves the source at its old position.
    A `Resolution` holds no state, only `accepted` and the `Outcome`: the rules change the state that they receive in place, so the engine reads the copy that it gave them.
    `GameEngine` depends only on the interface `IGameRules`, so the Strategy of D1 stays, and a decorator such as `TimedRulesDecorator` can wrap any rules.
    This is the inheritance form of §3.3, and it replaces decision 1.
    Team decision D13.
    Views 1 and 7.
22. **The HTTP repositories live in layer 3 (Q7, option A3, #404).**
    The HTTP repositories, their DTO mapper and the DTO types live in layer 3, `src/adapters/api/`.
    `ApiProgressGateway`, `ApiLevelRepository`, `ApiLeaderboardGateway` and `ApiAccountGateway` implement the layer 2 ports, and `ApiDtoMapper` turns DTOs into domain values.
    `ApiAccountGateway` and `ApiDtoMapper` exist since #45 (decision 65).
    Since #46 `ApiProgressGateway` implements the `ProgressGateway` port of `SyncProgress` over the transport interface `ProgressApi`, in place of the planned `ApiProgressRepository` (decision 66).
    Since #47 `ApiLeaderboardGateway` implements the `LeaderboardGateway` port over the transport interface `LeaderboardApi` (decision 67).
    Since #48 `ApiLevelRepository` implements the `LevelRepository` port over the transport interface `LevelsApi` (decision 68).
    A level of the backend is in the shared level format of a level file, so it reads each level with `levelDefinitionOf()` of `src/adapters/level-file-section.ts` (#525), as `BundledLevelRepository` does, and `ApiDtoMapper` maps no level.
    `pnpm api:generate` writes two files: `src/adapters/api/dto.d.ts` with the DTO schemas of the backend OpenAPI document, and `src/infrastructure/api/schema.d.ts` with the paths and the operations, which imports the DTO types.
    `pnpm api:check` compares both.
    Layer 3 owns one transport interface per resource of the backend, such as `HealthApi` and `AccountApi` (#45), and its methods take and give DTO types.
    A call that fails rejects with `ApiFailure` of layer 3, which keeps the HTTP status and no type of the HTTP library.
    `ApiClient` of layer 4 is the driver: `createApiClient()` implements each transport interface with `openapi-fetch`.
    The reason: statement §3.4 and the rule of layers 3 and 4 put repository implementations and DTO mappers in layer 3, and since option C of hexablock-api#212 a repository or a gateway that implements a port of layer 2 lives in layer 3.
    A transport interface is not a port: layer 2 never sees it, so it ties no use case to HTTP, and a change of HTTP library rewrites `client.ts` only.
    The cost: one transport interface per resource to keep, and two generated files.
    Option B, closed on 2026-10-30, put these classes in layer 4 next to the client, the one exception of the rule.
    Option C of #404 typed the transport with `unknown` and checked each shape at run time.
    Since D27 in [REQUIREMENTS.md](../REQUIREMENTS.md) (#325), the progress reaches the backend through the gateway port of `SyncProgress`, not through `ProgressRepository`: #46 builds it (decision 66).
    View 4.2, the map of Part 4 and flows 2 and 5.
23. **Uses between layers, a filled diamond for a part that lives only inside its whole, and a hollow diamond for a decorator.**
    In the consultation of 2026-10-30 the professor said that a port kept as an attribute is an aggregation.
    In the class of 2026-11-02 he corrected it.
    He asked for explicit dependencies (use, extend, implement) between layers, and for a diamond only where it is needed, such as a class that holds a Strategy.
    He added that the rule is for the relations between layers.
    So every dependency between two layers is a use: a solid line with an open arrowhead.
    When the class keeps the other class in an attribute, the arrow end names the attribute and its multiplicity.
    Until 2026-11-15, a diamond stayed inside one layer only where it made a GoF pattern visible: «Aquí sí porque quiero hacer visible el patrón estratégico».
    The class of 2026-11-14 changed that.
    The professor's solution of the exercise of 2026-11-06 joins a whole to each part with identity by a filled diamond and its multiplicity, because such a part exists only inside its whole, and only the whole creates and changes it.
    The same solution reaches the immutable objects, the Strategy and the object that the Decorator wraps with use arrows, although each one is an attribute.
    His class document of 2026-11-09 also joins a whole to its part with identity by a filled diamond.
    So on 2026-11-15 the team took one rule for the diamond: a filled diamond goes only from a whole to each part with identity that lives only inside it, with its multiplicity.
    In the app the whole is `GameEngine`, and its part with identity that only it creates and changes is its state (decision 26).
    It receives the timer of a timed game from the variant factory (`createTimer()`, decision 3) and keeps it as an `ITimed` with a use `timer 0..1`, as it keeps the history, because the whole does not create the timer (#701).
    Until #501 this rule used the words of Domain-Driven Design: the rule and the pairs that it draws stay, and only the words changed (option C of #497).
    Every other attribute is a use with the attribute name and its multiplicity, a piece of a GoF pattern included, because the class box already shows the attribute: for example `GameEngine` with `IGameRules` and `IScoringPolicy`, `Board` with its `BoardShape`, and `Piece` with its `ShapeNode`.
    A pattern stays visible through the title of its frame.
    The interface of a pattern carries only `«interface»`, and a concrete piece of a pattern carries no role label, as in the professor's drawings of the class of 2026-11-14 (design decision of 2026-11-15).
    A use case that keeps a port of its own layer is a use too.
    **Why a port kept in an attribute is a use, not a diamond (#631).**
    A filled diamond says that the part lives only inside its whole.
    A port does not: the composition root builds the adapter and gives it to the class that keeps it, and one adapter serves several classes, as the one `LocalProgressRepository` serves `ListLevels` and `LoadProgress`.
    The attribute name and its multiplicity at the arrow end already say that the class keeps it.
    **Why some names of layer 1 carry a pattern word (#631).**
    In `ScoringDecorator` and `TimedRulesDecorator` the word says that the class wraps another object of its own contract, `IScoringPolicy` or `IGameRules`, so it is no whole policy and no rules of one variant.
    `MoveCommand` wraps a move: it plays the move and keeps the photos that undo and redo it. The word keeps it apart from the move value of a variant, such as `PlacePiece`.
    The rule against role labels stays: it is about a stereotype on a box, not about the name of a class.
    Views 1, 3 and 7 and the map of Part 1 follow this rule since #21, and every other class view and the four views of [extensibility.md](extensibility.md) follow it since #52.
    **The change of 2026-11-24: a decorator gets a hollow diamond.**
    In the class of 2026-11-23 the professor drew `<aspect> Autorizador` and `<aspect> Logging` joined to `CommandService<TCommand>` by a hollow diamond on the side of the aspect, with the label `decorate` and the multiplicity `1`, while each aspect also realizes that interface.
    So since 2026-11-24 a decorator joins the type that it wraps with a hollow diamond on the side of the decorator, with the label `decorate` and the multiplicity `1`.
    An aspect is a decorator.
    The decorator keeps its own realization line to the same type.
    The diamond sits on the class that declares the wrapped attribute, and a decorator that inherits that attribute draws no second diamond.
    `ComboMultiplierDecorator` extends `ScoringDecorator`, which declares `inner` and carries the diamond to `IScoringPolicy`.
    So view `variant-1-lines` shows the `extends` of the subclass and its use `«bind»`, which binds `TState` only, to `LinesState`, and the view says that no inner type is bound (#427).
    No code of `src/` binds `TInner` today.
    Everything else of the rule of 2026-11-15 stays: a filled diamond goes from a whole to each part with identity, and a use arrow reaches an immutable object, the Strategy of a context, a port and the children of the Composite `ShapeGroup`.
    A Strategy and a Composite keep that form until the professor answers about them.
    The views `engine-4-sources`, `engine-7-rules`, `uc-1-contract` and `map-3-usecases` draw the pairs `ScoringDecorator` to `IScoringPolicy`, `TimedRulesDecorator` to `IGameRules` and `UseCaseAspect` to `UseCase` that way, each with `Aggregation` in its legend, and [`classes.drawio`](classes.drawio) draws each pair as an aggregation labelled `decorate 1`.
    **The change of 2026-11-28: an aspect carries `«aspect»` (#345).**
    In the class of 2026-11-23 the professor drew each aspect with `<aspect>`, as `<aspect> Autorizador` and `<aspect> Logging`.
    So each aspect class carries the stereotype `«aspect»`: `UseCaseAspect` carries `«abstract» «aspect»`, and `LoggingAspect` and `SessionAspect` carry `«aspect»`.
    `«aspect»` stays although no other piece of a pattern carries a role label.
    It marks a cross-cutting concern of §3.5 (APP-NFR-11), not the role of the class in the Decorator pattern.
    A box with no stereotype reads as any class of layer 2, so `«aspect»` says what the class is for.
    The product owner decided on 2026-11-23 that the aspect classes of both repositories carry `«aspect»`, and that the role labels of the GoF patterns stay off (hexablock-api#182 does the same in the backend).
    View 3.1, the map of Part 3, view 4 of [extensibility.md](extensibility.md) and the layer diagram of [layers.md](layers.md) draw it, and [`classes.drawio`](classes.drawio) takes it from the views.
    Views of parts 1 to 4 and of [extensibility.md](extensibility.md).
24. **An adapter reads the level file, and `LevelDefinition` lives in layer 1.**
    An adapter in an outer layer reads each level file and creates a `LevelDefinition`.
    `FitLevelBuilder` and `SortLevelBuilder` get that data and never read a file.
    In class on 2026-10-30 the professor said that a domain builder builds the logical structure and nothing more, and that storage or messaging would make it no longer a domain builder.
    The first draft drew `LevelDefinition` in layer 2, next to the `LevelRepository` port, but a builder of layer 1 cannot import layer 2.
    Since #166 it lives in `src/domain/progress/level-definition.ts`: the builders of the variants read it, and layer 2 still names it in `LevelRepository.list()`.
    It is an immutable class with a private constructor, private fields and `equals()`.
    `LevelDefinition.of(level)` takes the data of the file: the text and the numbers of the common part stay in the parameter of `of()` and in private fields, the two places where APP-NFR-25 allows a primitive, so the two domain gates need no baseline entry.
    `of()` turns the topology into a `TopologyId`, which refuses an unknown text.
    The engine knows no variant, and the domain knows no format of a section.
    The definition keeps the section as an `ILevelSection` of `src/domain/progress/level-section.ts` (#525): an immutable type that answers `equals()` and gives a copy of its data to `deliverTo()`, which only an adapter of the edge calls.
    `LevelFileSection` in `src/adapters/level-file-section.ts` implements it: it keeps the data as JSON text, each delivery is a new copy, and two sections are equal when they hold equal data, whatever the order of their keys.
    `levelDefinitionOf()` of the same file builds each definition from the data of a level, and it refuses a level with no section.
    So neither the caller nor a section reader can change a definition.
    A builder gets the topology from the definition and the parts of the section from the reader: `buildWith(builder, reader)` calls `withTopology()`, then `read(section, builder)` of the reader, then `build()`.
    Since #168 the definition also holds the level id as a `LevelId` and the order, the two fields of the common part that the list of levels reads (decision 58).
    `of()` refuses an order that is not a whole number of 1 or more with a `RangeError`, and the error carries the order as its `cause`.
    `levelId()` names the level, `isPlayedOn(figure: TopologyId)` tells whether the topology of the level is the chosen figure, and `comesBefore(other)` compares the two orders.
    `equals()` compares the level id and the order too.
    Since #48 the definition also holds the `version` of the file: `of()` refuses a version that is not a whole number of 1 or more with a `RangeError`, and the error carries the version as its `cause`.
    `equals()` compares the version, and `replaces(other)` compares two copies: a copy replaces another copy of the same level id only with a higher version.
    The domain service `ChooseLevelCopies` knows which copy the app bundles, so it keeps the bundled copy when no copy replaces it (decision 68, #564).
    The bundled level files live in `src/adapters/levels/<game>/`, one JSON file per level in the shared level format of hexablock-api `docs/level-format.md` (S3-02 in hexablock-api#76, confirmed on 2026-11-16).
    The first Fit level holds the complete Fit example of that document. The first Sort level held its complete Sort example from #167 until #553.
    Layer 3 may import the files, so `BundledLevelRepository` imports each one as a JSON module since #168 (decision 58).
    Since #172 a definition reaches the builder when a game starts. Since #523 `StartGame` lists the levels once and gives the chosen definition to `LevelGameFactories`, and the `LevelVariant` of the game gives the level builder and the section reader of the variant to `buildWith()` (decision 59).
    Since #525 the domain reads no part of the section of a level file. Until then `of()` kept it as JSON text, and the builders of layer 1 checked its keys.
    By the layer rules, the format of a file does not live in layer 1, so `FitSectionReader` and `SortSectionReader` of layer 3 check the format, and the builders keep the rules of a level, including the check of A5.
    The saved copy of a level keeps the shape that #531 wrote, so the version of the saved game stays 3.
    Views 3.3, 4.5, 5, Fit and Sort, and the maps of Parts 1, 3 and 4.
25. **Ports live only in layer 2.**
    A port is an interface that layer 2 owns and an outer layer implements, because a use case may depend only on ports of its own layer (§3.4).
    **Why `ports/` also holds concrete classes (#631).**
    `Session`, `ProgressOwner` and `Settings` are values that cross a port, and `AccountFailure`, `SyncFailure` and `LeaderboardFailure` are the failures that a port throws, so each one is part of the contract of its port.
    The use case that calls the port and the adapter that implements it both need the type, and the dependency rule lets both import layer 2.
    They stay out of layer 1, because a session, a setting and a refused request exist only because the app runs.
    `Clock`, `RandomSource` and `MatchIdGenerator` stay in the engine: the engine takes time, randomness and the id of a new match by injection (rule R-domain-determinism), and it may not import layer 2.
    So they are engine interfaces, not ports.
    Each `next()` of `RandomSource` gives a `RandomDraw`, never a number (decision 48, #243).
    Since #530 `StartGame` takes the `RandomSource` by injection and gives one `RandomDraw` to `GameFactory.createGame(draw)` for each new game.
    `IVariantFactory.createPieceSource(draw)` and `createInitialState(matchId, stateId, boardId, draw)` receive it.
    A factory with a source seeded each match picks its `Seed` with `RandomDraw.pickSeed()`: `LinesFactory`, `MergeFactory`, and `SortFactory` for a level seeded each match.
    So the saved draw of a game gives the same pieces again (D23).
    So two matches of one game in one app session get other pieces, and a test that passes a source with fixed draws gets the same pieces in each match (APP-NFR-07).
    A Sort level file holds its seed or its fixed list of stacks, so its matches do not read the draw.
    #417 chose option A, in which each factory took the source.
    Its option B, a value that `StartGame` passes to `createInitialState()`, changes the signature of `IVariantFactory` in four factories.
    #530 took that change, because a saved game must keep the draw of its game.
    Option C, a seed per game and per launch, kept the replays the same.
    They follow the exception that the class of 2026-11-13 gave to the dependency rule: when the domain needs something that only the infrastructure gives, such as the time or a GPS position, the interface lives in the domain and its implementation lives outside.
    This is dependency inversion, so the dependency rule holds.
    `Clock.now()` gives a `ClockReading`, an immutable class with a private number (#238).
    The origin of a reading is not a date, so one reading alone means nothing: `elapsedSince(earlier)` gives the `ElapsedTime` between two readings, and `LevelTimer` is its only reader in the domain.
    The name comes from the language of the game, because the app has one meaning of time: a reading to subtract.
    The backend has another meaning, the instant of a sync, so the two repositories share no time type.
    Each `next()` of `MatchIdGenerator` gives a typed id of the domain, never a text, and an id that it did not give before (decision 40).
    No generator gives the id of a state, of a board or of a level timer: those ids are local, and the factory builds them from the `MatchId` (decision 52, #236).
    `GameEventPublisher` is a port of layer 2 in `src/application/ports/game-event-publisher.ts` (#233).
    The engine takes no event sink: the root records its events, and `ApplyMove` takes them after the turn and delivers each one to the port (decisions 26 and 29).
    Since #361 the port also gets the events of a move, `LinesCleared`, `TileMerged` and `StackCleared`, through the same `publish(event: GameEvent)`: the port does not change. Since #293 it gets `PiecePlaced`, `PieceFitted`, `StackPlaced`, `RunTransferred`, `TilesSlid` and `TileAdded` the same way.
    `GameEventBus` of layer 3 implements the port (view 4.3, #362).
    The composition root builds one bus and gives it to every `ApplyMove`.
    No use case imports the bus.
    `GameEventListener` in `src/adapters/game-event-listener.ts` is the interface of a listener: `onEvent(event: GameEvent): void`.
    `subscribe(listener)` adds a listener after the others and returns the operation that removes it again.
    `publish(event)` gives the event to each listener in the order of subscription, and the bus names no event class.
    A listener that throws does not stop the others: the bus gives the event to every listener, and then it throws one `Error` with the failures of the listeners as its `cause`, in their order.
    `ApplyMove` counts that one throw as one failed delivery (decision 29).
    So the sound of #50 never starves the counters of #277, and the reverse.
    `AchievementCounterListener` is the first listener (#362, part 2 of #277).
    It hears `LinesCleared`, `TileMerged` and `StackCleared` and counts them in memory for each game, and `countsOf(gameId)` gives the plain `AchievementCounts`.
    It ignores every other event. #363 gives it the port that saves the counters, and #364 reads them in the goals, so the writer of the counters stays in one class.
    Since #406 each event that counts for an achievement records its own count through `CountsForAchievements`, and the listener names no event class (decision 60).
    Since #557 the listener loads and saves no counters: it gives each event that counts to the use case `CountMoveEvent` of layer 2 (decision 57).
    Since #412 the app has no `NullGameEventPublisher`: a root with no store builds the bus with no listener, and that bus already gives each event to no listener.
    `KeyValueStore` is an interface of layer 3 that the local repositories use.
    `LogSink` is one too: `ConsoleLogger`, the adapter of the `Logger` port, writes through it, and the global `console` of the platform fits it (#437).
    Layer 4 implements the three engine interfaces, `KeyValueStore` and, with `ApiClient`, the transport interface `HealthApi` of `src/adapters/api/` (#404): `SystemClock`, `SeededRandomSource` and `SequentialMatchIds` exist since #162.
    `DeviceKeyValueStore` exists since #155: it keeps each value on the device with `@react-native-async-storage/async-storage` (S3-01 in #151, confirmed on 2026-12-12), and it gives `undefined` for a key with no value.
    `SystemClock` builds the `ClockReading` of each reading.
    `SequentialMatchIds` and `SeededRandomSource` take a reading as a start value, so they receive its number through `deliverTo()`, as adapters of the edge (#238).
    Views 1, 3, 5, 3.1, 4.2 and the map of Part 4.
26. **`GameEngine` is the one entry of a game, a Facade (proposal).**
    Statement §3.3 names the Facade pattern, and `GameEngine` is the Facade of a game: code outside the game talks only to it (#501, option C of #497).
    A game holds the state with its board, the `GamePhase`, the optional history (an `IUndoable`, decision 27) and, in a timed game, the `LevelTimer`.
    `GameEngine` is the root of that group: `GameRepository` saves the whole game through it (decision 10).
    The root has identity, and a `MatchId` is its identity (decision 30).
    It takes the id in its constructor, and the id never changes.
    The state is a part of the game, and it has its own identity, the typed id `GameStateId`.
    The id is local (decision 52): `GameFactory` builds it from the `MatchId` of the root with `GameStateId.of(matchId)`.
    `BoardState.equals(other)` compares two states by that id only.
    `GameStateId` guards the two rules of `BoardId` (decisions 7 and 73, #776): the state has an id of its own, and the compiler refuses another id in its place.
    The state also keeps the `MatchId` of its game: `GameFactory` gives the same `MatchId` to the engine and to `IVariantFactory.createInitialState(matchId, stateId, boardId, draw)`, and `BoardState.belongsTo(match)` tells whether a state is the state of a match.
    A clone keeps both ids, because the clone is the same state at an earlier moment, and a move changes the state in place, so it keeps them too.
    `GameEngine.start()` throws a `RangeError` for a state of another match and keeps its old state.
    The `LevelTimer` of a timed game is a part with identity inside the game boundary too (decision of 2026-11-09, #214).
    It has its own identity, the typed id `LevelTimerId` that the timed variant factory builds from the `MatchId` in `createTimer(matchId)`, and `LevelTimer.equals(other)` compares two timers by that id only (decisions 19 and 50).
    The root keeps the timer as an optional part, as it keeps the history: `GameFactory` gives the same timer to the root and to the `TimedRulesDecorator` that the root holds as its rules (decision 19, #234).
    The decorator starts and stops it, and the root reads the time of play from it.
    So no caller outside the game starts or stops the timer, and no caller gets it.
    The root is the only door to its parts (decision 52): `undo()`, `redo()`, `canUndo()`, `canRedo()`, `offersUndo()` and `elapsedTime()` answer for the history and the timer, and no method returns either part (decision 27).
    `Resolution` holds no state (a team decision of the domain redesign): it keeps whether the rules accepted the move and the `Outcome`, both in private fields (#240).
    It is a plain value (decision of 2026-11-10 on #212): it is immutable, it has no identity, and `equals(other)` compares `accepted` and `outcome`.
    A reader asks a query with a business name: `wasAccepted()`, `endsTheGame()`, which is false for a rejected move, and `phaseAfter(phase)`, the phase that follows the turn.
    `BaseGameRules`, `TimedRulesDecorator`, the root and `ApplyMove` read a resolution only through these queries.
    `leadsTo()` returns the `Outcome` itself, because two readers need the value: the `GameEnded` event carries it, and `MoveResult.outcome` holds it (decision 29).
    No engine code compares two resolutions today; `Resolution` has no identity because the class of 2026-11-09 gives an object an identity only when the question which one is which matters.
    Since 2026-12-08 the box carries no mark (decision 73).
    Since #207 `Outcome` is a class with a closed set of instances (decision 45), so `Resolution.equals()` compares the two outcomes with `Outcome.equals()`.
    Since #294 a resolution also keeps the points that the scoring added in the turn, a `Score`, private as the other two fields. The rules build it with no points, and `GameEngine.tryPlay()` adds the points of `IScoringPolicy` with `scored(points)`, which throws a `RangeError` on a rejected resolution. `pointsOfTurn()` answers them, 0 for a rejected move, and `equals()` compares them too. `ApplyMove` copies them into `MoveResult.points`, so no screen subtracts two scores to show the points of a move. View 7 does not draw the new members yet.
    `equals(other)` compares two engines by that id, whatever their boards, scores and phases hold.
    `GameFactory` creates the root with the id of an injected generator, so the engine reads no random source and no clock for it (decision 40).
    Since #530 the root also keeps the draw of its game and the accepted actions, each move, undo and redo, as it keeps the level id (decision 61).
    A rejected move adds nothing, and `deliverTo(receiver)` gives the draw and the actions to the edge; no use case calls it.
    `replay(actions)` plays a list of actions on a new game and delivers and keeps no event: it throws a `RangeError` on a game that has an accepted action, or for an action that the game refuses.
    Nine public methods change a game.
    `start(initial)` runs in any phase, a paused or an ended game included: it throws a `RangeError` for a state of another match, and otherwise it takes a copy of `initial`, puts the game in the playing phase, clears the history and resumes a paused timer.
    `tryPlay(move)` runs on a started game in the playing phase.
    `undo()` runs in the playing phase, when the history keeps a move.
    `redo()` runs in the playing phase, when the history can redo and keeps an undone move.
    `replay(actions)` runs on a game with no accepted action, as said above (#530).
    `pause()` runs on a started game: it pauses a playing game, and an ended game keeps its phase.
    `resume()` runs at any time: it puts a paused game back in the playing phase, and any other game keeps its phase.
    `goOnFrom(time)` runs on a started game: the timer of a timed game goes on from `time` (decision 19, #531).
    `takeEvents()` runs at any time: it gives the recorded events and empties the list.
    `accepts(move)` changes nothing (#291, decision 72): on a started game it answers whether the phase takes a move and the rules accept `move`, through `IGameRules.accepts()` on a copy of the state, so the state, the history, the events and the timer stay as they were.
    `spacesClearedBy(move)` changes nothing too (#825): it answers the spaces that `move` would clear, each one once, through `IGameRules.spacesClearedBy()` on a copy of the state, and it answers none when `accepts(move)` is false.
    Its invariant: only a turn, an undo and a redo are limited to the playing phase, so they change a game only while the phase answers `canPlay()` with true; `replay()` plays its actions through those three, `start()`, `goOnFrom()`, `pause()`, `resume()` and `takeEvents()` follow the rules above, and no public method outside these nine changes a game.
    **The phase gives the transitions of a turn, and `start()` keeps the first phase (#634).**
    `tryPlay()` stores what the phase answers: `beginTurn()` gives the resolving phase, `abandonTurn()` gives the playing phase back when the rules reject the move or the turn throws, and `phaseAfter()` of the `Resolution` gives the phase of an accepted turn (State pattern, decision 2).
    So no line of a turn or of its rollback names a concrete phase.
    `start()` and the first value of the field still name `PlayingPhase`, and this decision is the reason: `start()` runs in any phase, a paused or an ended one included, and a new game always plays.
    No phase can answer that, because each phase would give the same class, and the engine would only move the name into three more methods.
    The engine names one phase, the one of a game that begins.
    **One entry for a turn (#415, option A, decided on 2026-11-27).**
    `tryPlay(move): Resolution` is the only entry of a turn: `ApplyMove` calls it, and the `Resolution` says whether the rules accepted the move.
    Until #415 the root also had `play(move): Outcome`, which returned `tryPlay(move).leadsTo()`.
    No production code called it, and it hid a rejected move behind the outcome `playing`.
    So the root keeps one entry, and production code with no caller does not stay, for the reason that removed `NullGameEventPublisher` in #412.
    The tests read the outcome of a turn with the helper `playMove()` of `test/support/engine/play-move.ts`, which asks `tryPlay()`.
    **One member with no caller in `src/` stays, a written exception (#513, decided on 2026-11-29).**
    `GameProgress.keeps()` has no caller in `src/`, and it stays.
    `keeps(record)` is the one query that tells whether a progress keeps a record, so every attribute of the progress stays private (rule R-domain-private-fields).
    `starsOf()` gives only stars, and `deliverTo()` serves only an adapter of the edge.
    To remove it, a test would need a new query with another name, or a getter, which that rule forbids.
    Until #789 `GameEngine.currentPhase()` stayed as a second exception: only tests read the phase of the root.
    #789 removes it, because a method that only a test calls is a getter for the test.
    A test now reads the phase through the public answers of the game. `accepts()` tells whether the game takes a move, and a phase that refuses every move throws a `RangeError` that names the phase.
    The helper `phaseShownBy()` of `test/support/engine/phase-name.ts` asks these two operations, and it changes nothing.
    Since #519 `LoadProgress` returns a read record, and no caller in `src/` uses `keeps()`; the tests still use it.
    `BoardShape.first()` and `Chance.isAbove()` had no caller in `src/` either.
    They are gone with their test cases: `BoardShape.coordinates()` gives the first coordinate too, and `Chance.hits()` makes the one comparison that the game needs.
    Three more members with no production caller stay, with their reasons (#628).
    `IRandomSeeded.isSeededWith(seed)` has no caller since #863 removed the test that asked it: the seed of a source stays private (decision 48), so this query is the one way to ask a source whether it draws from a seed.
    `HealthApi.getHealth()` has one caller, `test/contract/health-contract.test.ts`: the pact of the health route of the backend runs through it, and `ApiClient` implements the interface, so `pnpm arch` finds no orphan.
    `Board.ring()` and the `ring()` of the three topologies stay for the Iterator pattern: decision 33 gives the reason.
    `GameEnded` is no member of this list: `AudioManager` reads it, and `GameEngine.pause()` and `resume()` have their callers in `PauseGame` and `ResumeGame` (#295).
    `snapshot(): SnapshotOf<TState>` returns the immutable photo of the state (decision 34), so no caller changes the board outside the root.
    The root takes no publisher (#233).
    When it saves a turn that ends the game, it records one `GameEnded` event in a private list and tells nobody.
    `takeEvents(): readonly GameEvent[]` gives the recorded events in their order and empties the list, so a caller never gets an event twice.
    **Why the root records the events and `ApplyMove` publishes them (#631).**
    `GameEventPublisher` is a port of layer 2, so the root cannot call it (dependency rule, decision 25).
    An interface of layer 1 was possible, as `Clock` is, but then the root would call the listeners from its own turn, layer 1 would have to handle their failures, and `replay()` would need a way to stay silent when a saved game goes on (SAV-10).
    With the list, the root saves the turn and calls nobody, `replay()` drops its events, and `ApplyMove` handles a failed delivery (decision 29).
    `GameEnded` extends the abstract `GameEvent`.
    **The name of the end event (#421, option A).**
    `GameEnded` reports the end of a game, a victory or a defeat, and a listener asks `isVictory()` to know which.
    Until #421 its name was `GameOver`.
    But «game over» also names two things that mean a defeat only: `GameOverPhase`, the phase after a defeat, and `Outcome.gameOver`, the outcome of a defeat.
    So a reader had to learn a third meaning of the same words.
    The event now takes a name that says only that the game ended, and «game over» keeps one meaning, a defeat.
    **The events of a move (#361, part 1 of #277).**
    When the root saves an accepted turn, it also records the events of the move, before the `GameEnded` of the same turn.
    The variant state keeps the facts of the last move, as it keeps `linesCleared`, `merged` and `clearedTiles`, and the root asks the photo after the move `BoardSnapshot.eventsOfLastMove(game: GameId, match: MatchId): readonly GameEvent[]` with its own two ids.
    The base photo gives no event, and each variant photo builds the events of its variant.
    So the root builds each event with its ids, it never imports a variant and never branches on the game id (rules R-engine-variants and R-engine-no-game-id), and the `Resolution` stays a value without facts.
    The events of a move live in their variant folders and extend `GameEvent`: `PiecePlaced<TCoord>` (one per accepted Lines placement, before its `LinesCleared`: the spaces that the placed piece covers, #293), `PieceFitted<TCoord>` (one per accepted Fit move that puts a piece on the figure, a place or a rotate move: the spaces that the piece covers, #293), `LinesCleared<TCoord>` (one per Lines placement that clears one line or more: the `LineCount` of the combo and the cleared cells in the order of the wave, the order in which the rules find the lines, each cell once; a count of no line throws a `RangeError`), `TilesSlid<TCoord>` (one per accepted Merge slide, first: the move `[from, to]` of each tile that changes its cell and the cell of each merge, #293), `TileMerged<TCell extends IMergeable<TCell>>` (one per merge of a Merge slide, in the order of the merges: the tile that the merge made), `TileAdded<TCell, TCoord>` (one per Merge slide that adds a new tile, last: its cell and the tile, #293), `StackPlaced<TCoord>` (one per accepted Sort placement, first: the cell of the placed stack, #293, and the stack as the player placed it, #857), `RunTransferred<TCoord>` (one per transfer of a Sort cascade, in the order of the transfers: the cell that gives the top run and the cell that takes it, #293, and the run itself as a `ColorStack`, whose tiles give its size and its color, #857), and `StackCleared<TCoord>` (one per stack that a Sort turn clears, in the order of the clears, right after the transfer that filled it: the cell and the `TileCount` height of the stack).
    One Sort goal is one cleared stack, as `ClearedStacks` counts it; `GoalCount` stays the goal of a level.
    Each event also keeps the `MatchId`, as `GameEnded` does.
    A rejected move records no event.
    An event is a fact that happened: an undo does not take it back and records no event, and a redo records none either, because only `tryPlay()` records events.
    A listener that counts events (#277) counts the move that the player later undid.
    No event carries the points of the move: #294 adds them when it needs them, as new fields or new events.
    #293 added `PiecePlaced` for the snap of a Lines placement: `LinesCleared` exists only when a line clears, so the most common placement gave the screen no space to animate. The Lines state keeps the spaces of the last placement, as it keeps the cleared cells, and its photo builds the event. `PiecePlaced` does not count for the achievements, and no sound plays for it.
    Slice 2 of #293 added the events of the Sort cascade and of the Merge slide, so the screen animates them in order with no comparison of two boards. The Sort state keeps the steps of the cascade of the last turn in their order, a `PlaceStep` (since #857), a `TransferStep` or a `ClearStep` of `cascade-step.ts`, in place of the list of the cleared cells, and its photo gives one event per step, so `StackPlaced` comes first. The Merge state keeps a `SlideRecord` of its last slide: the moves and the merge cells that the packing of the slide finds, and the new tile once the rules add it. Its photo gives `TilesSlid`, the `TileMerged` events and `TileAdded`, in that order. `TileMerged` still carries no cell: the cells of the merges are in `TilesSlid`. The four new events do not count for the achievements, and no sound plays for them.
    #293 also added `PieceFitted`, so a Fit piece snaps into the figure as the pieces of Lines and Sort do. A variant never imports another variant, so Fit keeps its own event next to its state and does not use `PiecePlaced`. The Fit state keeps the spaces of the last piece that a move put on the figure: `place()` sets them and `remove()` empties them, so a rotate move gives the turned spaces and a remove move gives no event. Its photo builds the event. `PieceFitted` does not count for the achievements, and no sound plays for it.
    No variant names an achievement.
    Every field of an event is private: `GameEvent` keeps the `GameId` and gives it only to the delivery of a subclass through the protected `withGameId()`, and a listener asks `GameEnded.isVictory()` or receives the data through `GameEnded.deliverTo(receiver: GameEndedReceiver)`.
    Each event of a move gives its data the same way, through `deliverTo()` and a receiver interface next to it: `PiecePlacedReceiver`, `PieceFittedReceiver`, `LinesClearedReceiver`, `TilesSlidReceiver`, `TileMergedReceiver`, `TileAddedReceiver`, `StackPlacedReceiver`, `RunTransferredReceiver` and `StackClearedReceiver`.
    No code of layers 1 and 2 asks the class of an event, and neither does `GameEventBus`.
    Since #362 a listener of layer 3 may tell one event from another with `instanceof`, and it receives the data of an event through `deliverTo()`.
    Since #406 `AchievementCounterListener` asks no class: it asks `countsForAchievements()` of the domain, and each event that counts records its own count (decision 60).
    `ApplyMove` calls it after each turn (decision 29).
    `GameRepository` is the repository of the running game: it saves and gives back the whole root between two calls (decision 10).
    The scoring policy is the Strategy that the root holds (decision of 2026-11-15, #230): the root calls `IScoringPolicy.score(before, after)` and does not know the concrete policy.
    The policy computes points from two photos of the state and keeps no game data.
    The resolution stays in the rules, which call the business methods of the state (decision 7).
    View 1 and the map of Part 1.

    **Why this root and this boundary.**
    The class of 2026-11-14 asks the design to justify the root and the boundary of each group that changes as one unit, and `GameRepository` saves the whole root, so the boundary says what «whole» spans.
    `GameEngine` is the root because it is the only object that guards the invariant of a game (decision 26): `start()`, `tryPlay()`, `undo()`, `redo()`, `replay()`, `goOnFrom()`, `pause()`, `resume()` and `takeEvents()` are its only methods that change it, and the root checks the phase before a turn, an undo and a redo. Its questions `accepts()` (#291) and `spacesClearedBy()` (#825) check the phase too and change nothing.
    Its `MatchId` is the identity of the whole game in the system (decision 52).
    The state with its board and, in a timed game, the `LevelTimer` are inside the boundary, with the `GamePhase` and the optional history.
    They change together: one accepted turn changes the board, the score and the phase as one unit, and the turn that ends a timed game also stops the timer (decisions 19 and 21).
    They have no meaning outside their match: a state belongs to one `MatchId`, and its board and the timer live and end with that game.
    So the boundary is not smaller: a board or a state as a boundary of its own would split one turn across two boundaries, and one transaction would change both.
    The progress of the player is outside the boundary.
    It is another concept of the business: it gathers the results of many matches, for example the stars of each level, and it has its own port, `ProgressRepository`.
    It changes after the game ends, in a transaction of its own: `SaveProgress` takes `GameResult`, the summary data of a match, and never a part of the game.
    `GameResult`, `ProgressRecord`, `FitPlay` and `SortPlay` keep every field private (#240): a progress model asks `GameResult.recordWith()` for its record, and `GameProgress` asks `ProgressRecord.improves()` for the better record (#156), and a star threshold asks the play `isWithin()` (decision 42).
    So the boundary is not larger: a boundary that held the progress would put two concepts of the business in one boundary, and each move of one match would also change the record of every match of the player (decision 52).

27. **The root answers for its capabilities (#234).**
    The class of 2026-11-13 makes the root the only door of the game (decision 52), so the root hands out neither its history nor its timer.
    `GameEngine.undo()` and `redo()` act through the capabilities that the variant factory gave, and `canUndo()`, `canRedo()` and `offersUndo()` answer the questions of a use case.
    `offersUndo()` tells whether the variant has undo at all, because a false `canUndo()` cannot tell «no undo» from «undo used».
    `undo()` throws a `RangeError` for a game with no history, and `redo()` throws one for a history that cannot redo.
    `UndoMove` asks `offersUndo()` and `canUndo()`, returns a failed `Result` when one of them is false, and then calls `undo()`.
    `RedoMove` asks `canRedo()` and calls `redo()` (#178).
    So no use case reads a history or names its class, and a new history type changes no use case.
    Inside the game the capabilities stay: `MoveHistory` implements `IUndoable`, and `MoveHistory.redoable()` gives the `IRedoable` of a history that can redo, so the root reads the redo with no check of the history class.
    **The root depends on `IUndoable` (#414, option A, decided on 2026-11-26).**
    `IUndoable` declares the five members that the root calls: `record()`, `clear()`, `canUndo()`, `undo()` and `redoable()`.
    Since #838 it has no type parameter: `record()` takes an `UndoableCommand`, with `undo()` and `redo()` only, so no history can read a photo.
    `GameEngine` keeps its history as an `IUndoable`, and `IVariantFactory.createHistory()` returns one, so neither names the class `MoveHistory`.
    The high-level policy depends on an abstraction, not on a concrete class (Martin, Clean Architecture, ch. 11, DIP).
    Statement §3.2 asks for `IUndoable` as a separate capability, and after #234 nothing read the interface: it declared only `canUndo()` and `undo()`, and the root also needs `record()` and `clear()` to keep the moves of a turn and to forget them.
    So the name of the statement carries `record()` and `clear()` too.
    `IRedoable` stays apart, because Hexa Merge undoes and never redoes (decision 4).
    `GameEngine.elapsedTime()` does the same for the timer: it returns the `ElapsedTime` of the timer that the variant factory gave, or `undefined` for a game with no timer (decision 19).
    Until #234 the root returned the capabilities through `undoable()`, `redoable()` and `timed()`, and `IGameRules.timed()` gave the timer of the rules.
    Views 1, 3 and 3.2.
28. **Use cases return a `Result`.**
    In Clean Architecture an exception must not reach the screen.
    `UseCase.execute(request: TRequest)` returns `Promise<Result<TResponse>>`.
    `Result<T, E = UseCaseError>` holds a value or an error, and `Result.success(value: T)` and `Result.failure(error: E)` create it.
    `UseCaseError` has a `code` of type `FailureCode` (decision 62), a `message` and an optional `cause`.
    An empty or blank `code` throws `RangeError("A use case error needs a code.")`, because the presenter picks its message by the code (G117.6).
    `caughtError(code, thrown)` builds the error of a caught exception and keeps the thrown value as its `cause`, so the log still shows a programming error.
    It never throws: a thrown value whose text `String()` cannot build, such as `Object.create(null)`, gets the fixed message «The thrown value has no text.» and stays the `cause` (issue #138).
    The presenter picks the text of the screen by the code (decision 62).
    Since issue #132 no aspect breaks this promise: `UseCaseAspect.execute()` turns every exception, from the inner use case or from the aspect's own work, into a failed `Result` with the code `unexpected-failure` (G118.1, G118.2).
    A failure of the log after the inner call does not rewrite the result (#343).
    The use case already did its work, so `LoggingAspect` returns the `Result` of the inner use case, a success or a failure, with no added field.
    `LoggingAspect` catches an exception of the logger or of the clock after the call and drops it.
    That failure goes into no `Result` and into no response: the `Logger` adapter owns the report of its own failure.
    Known cost: when the logger throws, nothing reports it, because `ConsoleLogger` is the only logger today.
    An aspect puts its concern in the protected `around()` and calls `super.around()` to run the inner use case, which gives an `unexpected-failure` `Result` when the inner promise rejects.
    A failed `Result` of the inner use case passes through unchanged.
    Decision 62 lists the failure codes.
    `publish-failed` is the one code that never fails a call: it travels inside a success, in `MoveResult.failedDeliveries` (decision 29).
    **Why the domain throws `RangeError` and has no error class of its own (#631, proposal).**
    Every `throw new` of `src/domain/` throws a `RangeError`, for a value that an object refuses or for an operation that breaks a rule.
    No use case asks which refusal of the domain it caught, so an error class of the domain would have no reader.
    `RangeError` is a class of the language, so layer 1 gives layer 2 no further type to know.
    Where a thrown value stops a step, the use case turns it into the failure code of that step and keeps the value as the `cause` (decision 62).
    A known failure of a gateway port carries its own code, and the use case takes that code (decisions 65, 66 and 67).
    A value that no `catch` of the use case takes reaches `UseCaseAspect`, which answers `unexpected-failure` with the same `cause`.
    So a `GameResult` that `FinishGame` cannot build ends there.
    Some steps drop the thrown value on purpose: `LoadProgress` adds no pending score when the saved games cannot be read (decision 57), `SessionAspect` lets a call with an unreadable session pass and ignores a failed clear (SES-02, decision 69), the pending sync passes over a sync that throws, with no request to sign in (decision 66), and `LoggingAspect` drops a failure of the log.
    **What this choice cannot tell apart.**
    The code names the step that failed, not the reason.
    `StartGame` is the one case where the player and the log can use the reason, so a level id that the list of the game does not hold has its own code, `level-not-found` (#706).
    A port or a factory that throws still gives `start-failed`.
    Only the kept `cause`, and the message that `caughtError()` copies from it, tell them apart.
    `ConsoleLogger` writes the code and the message, never the `cause` or its class.
    A `RangeError` also says nothing about its origin: layer 3 throws it for a saved text of an unknown version, and the language throws it for a stack that overflows.
    `LocalProgressRepository.readableOwner()` reads a `RangeError` or a `SyntaxError` of the session read as a kept session that cannot be parsed, so another `RangeError` of that read counts as one too.
    The rejected option: an error class of the domain, translated by each use case.
    It changes every file of `src/domain/` that throws, so it is a task of its own if the team wants it.
    Views 3.1, 3.5 and 4.1.
29. **A plain response model.**
    Layer 2 never returns the mutable `Board` or the engine to layer 3.
    It never returns the `GameProgress` of the repository either: `LoadProgress` answers the plain read record `ProgressSummary` (#519, decision 57).
    `MoveResult<TCell, TCoord, TView = unknown>` holds copies of the cells (`[TCoord, TCell][]`), the coordinates of the free spaces (`freeSpaces: TCoord[]`, #170), the score as a `Score` (decision 41), the `Outcome`, the undo and redo flags, the `hasUndo` flag and the `payload`.
    `ApplyMove` builds it from `GameEngine.snapshot()`, the photo of the state (decision 34): the `occupiedCells()` of its `boardCopy()` give the copies, `freeSpaces()` of the same copy gives the free coordinates (#170), and `occupantAt(at)` reads one cell (#234).
    So `cells` and `freeSpaces` name each space of the board once, and a game screen draws the whole board.
    So the answer shows the saved state.
    `GameEngine.tryPlay(move)` returns the `Resolution` of the turn.
    An accepted turn records the events of its move, and a turn that ends the game also records one `GameEnded` event after them, when the engine saves the turn.
    The engine calls no publisher (decision 26, #233, #361).
    After the turn, `ApplyMove` takes the events with `GameEngine.takeEvents()` and delivers each one to the `GameEventPublisher` port that it takes in its constructor (decision 25).
    In the app that port is the one `GameEventBus` of the root (#362), and a bus with a throwing listener throws once for the event, so it gives one failed delivery.
    The turn is already saved then.
    So `ApplyMove` answers success with the saved turn when the publisher throws (#132, G117.2).
    The success carries each failed delivery as a `UseCaseError` with the code `publish-failed` in `MoveResult.failedDeliveries` (#342).
    The field exists only when the publisher refused an event, as `elapsedMs` exists only for a timed game.
    Since #529 `MoveResult` also has `saveFailure`, the error of a failed write of the saved game, and `sync`, the pending sync of a left score. Only a game with no levels fills `sync`, because only its saved game holds a score (decision 61).
    `ApplyMove` takes no `Logger`: its constructor keeps the `GameRepository` and the `GameEventPublisher` ports, and `LoggingAspect` writes the failed deliveries in the one entry of the call (decision 37).
    A publisher failure is no concept of the game, so it stays in the use case (decision 48).
    A failure before the engine saves the turn still gives `move-failed`.
    The other game use cases return it too.
    The `payload` is the immutable view of the variant for its screen, with private fields (decision 7).
    The state mapper of the edge receives its data with `deliverTo(receiver)`.
    The `view()` of the photo returns it, and each variant state builds it from values that it holds: `LinesState` from `tray`, `SortState` from `tray`, `goalsDone` and `goalsNeeded`, `FitState` from `remaining()`, `placed()` and its move count (#175), and `MergeState` from `targetReached`.
    `moveResultOf()` only copies `view()`, and the state type sets `TView` through `ViewOf<TState>`, which reads the photo type `SnapshotOf<TState>`.
    So the use cases stay blind to the variant (rule `application-no-variants`), and `IVariantFactory` does not change.
    The `hasUndo` flag says whether the variant has undo at all, because a false `canUndo` cannot separate «no undo» from «undo used».
    `MoveResult.events` exists only in the answer of an accepted `ApplyMove`: the events of that turn, in the order of the engine, the same events that the publisher got (#189).
    `StartGame`, `UndoMove` and `RedoMove` carry none, and a rejected move is a failure, which carries no event.
    No use case opens an event: the `StateMapper` of a game reads one with `deliverTo()`, as `LinesStateMapper` reads the count of a `LinesCleared` event for the combo message.
    #293 reuses the field for the animations of a move (decision 71).
    `MoveResult.points` exists only in the answer of an accepted `ApplyMove` too: the points of that turn, which `Resolution.pointsOfTurn()` gives (#294). `StartGame`, `UndoMove` and `RedoMove` play no turn and carry none. The presenter shows them as the floating «+N» of the move, and view 3.5 does not draw the field yet.
    `MoveResult.offersToContinue` exists only when the move of `ApplyMove` offers to continue (MER-13, #578).
    `ApplyMove` takes an optional `ContinueOffer<TSnapshot>` port with one query, `isDueIn(photo)`, and the default is never due.
    It asks it for the photo before and after an accepted turn, and the answer offers when the query turns from false to true.
    `StartGame`, `UndoMove` and `RedoMove` never offer.
    Only Hexa Merge has this offer (statement §1.4), so the root gives it from the registry entry of Merge, and the generic engine names no variant (statement §3.1).
    No file of `src/domain/` holds the offer: on paper the game only marks the target as reached (MER-12).
    `MoveResult.elapsedMs` exists only for a timed game: `moveResultOf()` copies `GameEngine.elapsedTime()` when it builds the response, so a timed variant gets it and the others have no such field (#157).
    `moveResultOf()` and `UndoMove` call only the root (#234): `moveResultOf()` asks `canUndo()`, `canRedo()` and `offersUndo()` for the three flags, and a variant has `hasUndo` when its factory gives a history.
    `MoveResult` keeps its fields and their values.
    Since #245 only the inside of `moveResultOf()` changed: it asks the photo `boardCopy()` and `scoreSoFar()`, and every field and value of the answer stays the same. #170 adds `freeSpaces`, which `moveResultOf()` takes from the same `boardCopy()`.
    `StateMapper` turns each occupied cell and each free space into a cell view and the payload into a payload view (decision 14).
    The game use cases declare `TCoord` in their template box, as `GameEngine` does (decision 16).
    **Why two presenters branch on a `kind` (#631).**
    `LeaderboardRecord` (decision 67) and the `NextChoice` of `FinishedGame` (decision 61) are unions of plain data in layer 2, and each kind has other fields.
    A presenter turns them into texts and buttons, and the text catalog lives in layer 3, so a method of the record that builds its text would make layer 2 import layer 3 (dependency rule).
    A class for each kind with a receiver would remove the `switch`, at the price of more types for data that one presenter reads.
    The cost (OCP): a new kind changes the presenter.
    `LeaderboardPresenter.recordText()` returns a text from a `switch` with no `default`, so `pnpm typecheck` fails until the new kind has its case.
    `ResultPresenter.choiceOf()` has a `default` for an answer with no choice, so a new kind of `NextChoice` passes the type check and shows no button.
    Views 3.2, 3.5, 4.1 and 4.4.
30. **An open `GameId` (proposal).**
    `GameId` is a typed id over a validated string, not a closed list of the four games.
    `GameId.of(value: string): GameId` rejects an empty value, and any value that is not a lowercase kebab-case slug such as `hexa-lines`, with a `RangeError`: a space, a tab or an uppercase letter is an error.
    Each variant factory declares its own id in a private field and answers `isFor(gameId)` (#234).
    So a fifth variant adds a factory with a new id and changes no engine file.
    Only the composition root and the game selector list the games: the composition root finds the factory of the chosen game with `isFor()` and gives the id and the factory to `GameFactory` (decision 40).
    Team decision D15.
    [`docs/EXTENSIBILITY.md`](../EXTENSIBILITY.md) lists the new files and the files that do not change.
    View 1 of [extensibility.md](extensibility.md).
    **The pair of terms.**
    `GameId` says which game it is, for example `hexa-lines`: two matches of Hexa Lines have the same `GameId`.
    `MatchId` says which match of that game: the «partida» of the statement, one game that a player starts and plays to its end.
    `MatchId` in `src/domain/engine/match-id.ts` is a typed id over a private text.
    `MatchId.of(value: string): MatchId` rejects an empty or blank value with `RangeError("A match id cannot be empty.")`, and `equals()` compares two ids.
    `GameEngine` holds both ids.
    `GameEvent` keeps the `GameId` and `GameEnded` keeps the `MatchId`, both in private fields, and `GameEnded.deliverTo()` gives both to a listener (#233), so a listener tells two matches of one game apart.
    Names with «game», such as `GameEnded` and `StartGame`, still speak of one match.
    View 5.
31. **The variant factory creates the whole family.**
    Statement §3.3 asks one factory per variant for the rules, the piece source, the scoring policy and the board.
    `IVariantFactory` has `createPieceSource(draw: RandomDraw): IPieceSource<TPiece> [0..1]`, where `TPiece` is a `Piece<TCell, TCoord>` by default (decision 6), and `createBoard(boardId: BoardId): Board<TCell, TCoord>` next to `createRules()`, `createTimer(matchId: MatchId)` and `createScoring()`.
    `createTimer()` takes the `MatchId` of the game, so a timed variant gives its timer the local id of that match (decision 50); the variants with no timer, Lines and Merge, return `undefined` (#234).
    Since #46 `SortFactory` gives a timer too (decisions 19 and 66).
    `createInitialState(matchId, stateId, boardId, draw)` puts the board and the piece source of the draw in the first state, gives the state its own `GameStateId` and the `MatchId` of its game (decision 26), and gives the board its `BoardId` (decision 7).
    The state draws from its own source when the rules call its methods.
    A variant with no piece source returns none, and its state holds no source.
    `BoardState` has no source field: the state type of a variant adds it.
    `RandomSource` is `Cloneable` (Prototype, decision 7): `Mulberry32Random.clone()` copies its generator state and replays no draw.
    `IPieceSource` is not `Cloneable`: a source is immutable, and a draw gives the next source (decision 51).
    The state keeps the next source in place of its source, and the state `clone()` shares the source.
    So the copy and the rollback of `GameEngine.tryPlay()` cover the source, and the engine has no code for it (decision 21).
    The photo of the state holds the same source, so an undo covers it too.
    In Merge the source of the new tiles lives in `MergeState` and in its photo `MergeSnapshot`: the undo of a slide gives back the source at its position before the slide, and the same slide draws the same new tile again (S3-15 in #151, confirmed on 2026-12-12, #179).
    `createProgressModel()` gives the progress model of the game (#156): `LinesFactory` and `MergeFactory` give a `HighScoreProgress`, and `FitFactory` and `SortFactory` give a `LevelProgress` with their level as its star rule: `FitFactory` picks `LevelProgress.byMovesAndTime()` and `SortFactory` picks `LevelProgress.byMoves()` (decisions 36 and 56, #424).
    **Why one contract serves both progress models (#635).**
    `IProgressModel.record(result: GameResult, progress: GameProgress)` takes any `GameResult`, although `LevelProgress` needs the moves, and for a timed level the time, that the result of a game with no levels does not have.
    The type does not tell a model which result it gets, and a wrong pair fails when the result is saved, not when it is built.
    The reason for one contract is the type that the engine and layer 2 share.
    `IVariantFactory.createProgressModel()` answers `IProgressModel` in the engine, which names no variant and no kind of result (APP-NFR-08).
    `PlayedCopy`, `StartGame`, `ContinueSavedGame` and `SaveProgress` carry the model and the result of any variant through that one type, so `SaveProgress` has one body for the four games.
    `GameResult` is one immutable class with two builders, `of()` and `endless()` (decision 61), so `SaveProgress` and `SaveOwnedProgress` take one request type.
    Both wrong pairs fail closed.
    A level model given the result of a game with no levels throws a `RangeError` (`GameResult.starsByMoves()` and `starsByMovesAndTime()`), and `HighScoreProgress` given the result of a level makes `GameProgress.recordScore()` throw one, because a high score has no level id.
    `SaveProgress` turns the error into the failure `save-failed`, and `update()` of the repository saves nothing, so the stored progress stays as it was.
    `save-progress.test.ts` pins both pairs.
    The root pairs the two kinds: the variant factory gives the model, and the `GameKind` of the registry entry, `RegisteredGame.kind`, gives the `GameEnd` that builds the result (decision 61, #808); `result-progress.test.ts` saves a result of each kind through the root.
    The cost of the split that was weighed: a level model that accepts only a level result needs a result type of its own, `LevelResult`, and a model that is generic over its result.
    That type parameter would pass through `IVariantFactory`, `GameFactory`, `GameFactories`, `PlayedCopy`, `GameRepository`, `StartGame`, `ContinueSavedGame`, `SaveProgress` and `SavedGameScore`: 20 files of `src/` and `test/` name `IProgressModel` and 30 name `GameResult`, and 8 views draw them.
    The gain would be a compile error for a wiring mistake that a test of the root already shows, so the team keeps one contract and writes the reason in `progress-model.ts`.
    The reason does not hold if a fifth variant gets a model whose result kind no `GameKind` can pair with a `GameEnd`; then the split is the next step.
    A note of view 4 in [view-notes.md](view-notes.md#engine-4-sources) gives the reason.
    View 5 and view 1 of [extensibility.md](extensibility.md).
32. **`IPieceSource` is Strategy and Iterator.**
    `IPieceSource<TPiece>` has `hasNext(): boolean`, `nextPiece(): TPiece`, `afterDraw(): IPieceSource<TPiece>` and `[Symbol.iterator](): Iterator<TPiece>`.
    So a rules class or a test reads the pieces with `for...of`, and the language protocol replaces a custom loop.
    A pair has no field, so a draw has two named queries and no pair (#520): `nextPiece()` gives the next piece, and `afterDraw()` gives the source after that piece.
    From #234 to #520 the draw was `take(): PieceDraw<TPiece>`, the pair `readonly [piece, rest]`, and each caller took its two parts apart at once.
    `nextPiece()` and `afterDraw()` change no source: before #215 the contract had `next()`, which moved the source (decision 51).
    The Strategy stays: the variant factory picks the source.
    `SeededPieceSource` never ends, because `hasNext()` is always true.
    `FixedListPieceSource` ends after its last piece, so the Fit tray is finite.
    A caller that reads a seeded source with `for...of` stops the loop itself.
    Team decision D16.
    View 4.
33. **`IGameRules.validMoves()`.**
    Statement §3.1 says that the rules «define los movimientos válidos».
    The protected step `isValid(state, move)` of `BaseGameRules` checks one move, and `validMoves(state: TState): Iterable<TMove>` gives the valid moves.
    Each variant writes it as a lazy generator that yields one valid move at a time.
    `Board` offers `line()`, `ring()` and `neighborhood()` to walk its cells; no code of `src/` calls `Board.ring()` today.
    `ring()` stays (#628): statement §3.3 names axes, rings and neighborhood for the Iterator pattern, and the pattern table cites the three. No game uses the rings today, so the pattern shows the walk by ring, and removing `ring()` would leave the table with two of its three walks.
    The end condition «no valid move» of Lines, Sort and Merge asks for the first move and stops there, so it never builds the full list.
    A hint or a test can read more moves from the same generator.
    `BaseGameRules` leaves the method abstract, and `TimedRulesDecorator` passes it to its inner rules.
    View 7 shows it in both boxes: the box of the decorator lists its two operations, as the code declares them, and only `playTurn()` times the game (#21).
    Since #413 `validMoves()` is one of the two members of `IGameRules` (decision 21): `BaseGameRules.noValidMove()` reads it, and a hint can read it later.
    `IGameRules` keeps two type parameters, `TMove` and `TState`, because the method names no cell and no coordinate.
    Team decision D17.
    Views 1 and 7.
34. **Memento in the undo history.**
    The two photos that a `MoveCommand` keeps, `before` and `after`, are Mementos.
    `GameEngine` is the originator: for each turn it takes the photo of the state before the move and the photo after the move, points included, with `BoardState.snapshot()` and gives both to the `MoveCommand` of the turn.
    It takes both photos inside the turn, so a photo that throws leaves the turn unsaved.
    The photo, a `BoardSnapshot` of the variant (`SnapshotOf<TState>`), is the memento, and the same kind of photo gives the screen data and the answer of `GameEngine.snapshot()` (unit R8).
    It is immutable, so the command keeps it with no copy.
    It holds the piece source itself, an immutable object at its position (decision 51), so an undo draws the same piece again.
    `MoveHistory` is the caretaker: it keeps each command as an `UndoableCommand` and cannot read the photos inside it.
    `undo()` gives the kept photo back to the engine, and the state takes it back in place with `BoardState.restore()`.
    **The command executes its move (#838).**
    `GameEngine.tryPlay()` creates the `MoveCommand` before the turn and calls `execute()`.
    `execute()` calls `playTurn()` of its receiver, which plays the move and gives the two photos of an accepted move to the command.
    `tryPlay()` then gives the command of an accepted move to the history, and nobody keeps the command of a rejected move.
    Until #838 the engine built the command after the turn, and the command had no `execute()`.
    The engine is the Command receiver: it gives each command a private object of type `ReversibleGame`, with `playTurn()` and `restore(memento)`.
    `MoveCommand.undo()` calls `restore()` with `before`, so `undo()` returns `void` and no public member of the engine replaces its state (#159).
    `MoveCommand.redo()` calls `restore()` with `after` (#178).
    A redo does not call `execute()` again: a second execution would record the events of the move again, so an achievement could count twice, and it would add a second `PlayedMove` to the saved actions.
    `UndoableCommand`, the command as the history knows it, has no `execute()`, because the engine executes a command before the history gets it.
    An `undo()` or a `redo()` of a command with no photos throws a `RangeError`, and no path of the app reaches it.
    A paused game refuses the undo and the redo.
    A finished game and a new game forget their moves.
    Merge undoes through the same path (#179): `GameEngine.undo()` asks the `MoveHistory` of one move, the command gives back `before`, and `MergeState.restore()` takes back the board, the tile source, the target flag, the merged tiles and the score of the photo.
    No code outside the domain reads a field of the photo or copies its board.
    So the same slide draws the same new tile again, and an undone slide adds no points to the final score of the `GameEnded` event, which the high score keeps (APP-FR-04).
    Memento is not one of the fourteen patterns of §3.3, so it adds no row to the patterns table.
    The Command row names it.
    The photo is also one of two places where a method may return a stored value (#716).
    A method whose only statement is `return this.<field>;` gives the field to any caller, whatever its name.
    So it may exist only in the photo of a state, which `restore()` reads and which the rules, the scoring and the mappers read, and in the answer of a use case (rule R-no-delivery-call).
    No other method returns a field.
    The list `test/docs/stored-value-readers.ts` names each method of this shape that exists today, with its place and its reason, and the gate `test/docs/domain-private-fields.test.ts` fails on a new one.
    Team decision D18.
    View 3.
35. **No Visitor and no Mediator.**
    D3 allows a Visitor only inside the shape Composite, where the node types are closed and the operations grow.
    Today `ShapeNode` declares each operation (`cells()`, `area()`, `rotated()` and `translated()`), and no class implements a Visitor.
    A Visitor over the variants would make every new variant edit every visitor, and that breaks the extensibility test (APP-NFR-06).
    So the design discards Visitor, and the reasoning of D3 stays as its record.
    `GameEventBus` is an Observer: it implements `GameEventPublisher` and sends each event to its listeners.
    It does not coordinate classes that call each other, so the design does not claim Mediator.
    Team decision D19.
    Views 2 and 4.3.
36. **Composite only for shapes, and stars are data.**
    Composite stays in `ShapeNode`, `CellNode` and `ShapeGroup`, because a piece and a Fit figure are trees of cells (piece shape row of §8).
    The tree has one level today: each `ShapeGroup` that `src/` builds holds `CellNode` leaves only, in the three geometry families, `fit-level.ts`, `fit-level-builder.ts` and `registered-games.ts`.
    A group would nest in a shape made of smaller shapes, for example a Fit figure that a level gives as a group of sub-figures; no source asks for that case today.
    An `EndCondition` composite and a `StarRule` composite were proposed and discarded: no source declares a variation in end conditions or star rules, and D5 asks for a written reason for each abstraction.
    Fit stars are data.
    Each level file holds two thresholds per star: a move count and a time.
    `FitSectionReader` reads them from the section of the level file and builds one `FitStarThreshold` per star (decision 24).
    Since #166 the `FitLevel` holds them as `readonly FitStarThreshold[]` in a private field, from the first star up, and `starsFor(moves: Moves, elapsedMs: ElapsedTime): Stars` counts the stars of a play with `starsOf()`.
    Since #156 `LevelProgress` asks the level for the stars of each result through a star rule of `src/domain/progress/`.
    The two variants count their stars in two ways (D20, D22), so since #424 each way has its own interface: `IStarsByMoves` (`starsFor(moves)`), which `SortLevel` implements, and `IStarsByMovesAndTime` (`starsFor(moves, elapsedMs)`), which `FitLevel` implements.
    Until #424 one interface, `ILevelStars`, took `starsFor(moves, elapsedMs: ElapsedTime | undefined)`: Sort ignored the time, and Fit threw a `RangeError` when the time was missing.
    Each variant factory picks its model in `createProgressModel()`: `LevelProgress.byMoves(level)` for Sort and `LevelProgress.byMovesAndTime(level)` for Fit, and the constructor of `LevelProgress` is private.
    The engine names no variant, and the result gives its moves, and the time of a timed level, with `GameResult.starsByMoves()` or `GameResult.starsByMovesAndTime()`, so no model reads a field.
    A timed level always gives its time, so `starsByMovesAndTime()` throws a `RangeError` for a result with no time, and its message names no value.
    Neither interface is a `StarRule` composite: each one is the one question that the engine asks a level of its kind.
    `SortLevel` holds a list of `SortStarThreshold` values.
    A factory method gives an empty list, and since #167 `SortLevelBuilder` gives the level its thresholds with `SortLevel.withStars()`.
    Since #525 `SortSectionReader` reads one move count per star from the Sort level file.
    `starsOf()` counts them, and a Sort play has no time.
    The stars are cumulative: star N needs star N-1, so `starsOf(play, thresholds)` in `src/domain/progress/star-count.ts` counts the leading thresholds that the play meets, for Fit and for Sort (gap G110.5).
    Until #424 `fitStars()` and `sortStars()` had the same body in the two variant folders.
    A variant never imports another variant, so the one count lives in the folder of `Stars`: each threshold implements `IStarThreshold<TPlay>` with `isMetBy(play)`, and only the play and the threshold differ.
    It lives in `src/domain/progress/` and not in `src/domain/engine/`, because it returns `Stars` and the engine imports only the type `IProgressModel` of that folder (decision 64).
    A play holds a `Moves` and an `ElapsedTime`, and each threshold is an immutable class that tells whether a play meets it (decision 42).
    So `starsOf()` checks nothing: `Moves.of()` throws a `RangeError` for a move count that is not a safe integer of 0 or more, and `ElapsedTime.ofMs()` throws one for a time that is not a safe integer of 0 or more (gaps G110.1 and G110.2, issue #137).
    It returns `Stars`.
    `FitState.moves` counts the moves of the game: `FitRules.apply()` adds one for every accepted place, rotate and remove, and a rejected move counts nothing (issue #60).
    The count lives in the state, so `clone()` keeps it.
    The photo before the move, which `MoveCommand` keeps, therefore holds the count before the move, and undo gives it back (decision 34).
    Team decision D20.
    View 2 and the Fit view.
37. **The `Logger` port takes a log entry, not a message.**
    `Logger.log(entry: UseCaseLogEntry): void` receives the name of the use case, the outcome (`"success"` or `"failure"`), the duration of the call in `elapsedMs`, and the `UseCaseError` of a failed `Result`.
    `LoggingAspect` builds the entry, and `LoggingAspect(inner, logger, name, clock)` rejects an empty or blank `name` with `RangeError("A logging aspect needs a name.")` (G118.4).
    `LoggingAspect` reads the engine `Clock` before and after the inner call, and `ClockReading.elapsedSince()` gives the duration as an `ElapsedTime` (#343).
    The entry keeps one shape for a success and for a failure: the use case, the outcome, the duration and the error of a failure.
    The composition root gives each `LoggingAspect` the `Clock` of its drivers.
    There is no separate timing aspect: statement §3.5 asks the log aspect for the entry, the exit and the duration of a call, so the duration is data of the log aspect.
    A second aspect that writes would leave two entries per call, with nothing that joins them (product owner, 2026-11-23).
    `LoggingAspect` is the only writer of the log for a use case: it writes one entry per call, and no use case takes the `Logger` (#342).
    Since #384 each failed save of the counters reaches the log too.
    Since #557 the use case `CountMoveEvent` saves the counters and answers `save-failed` in its `Result`, and its `LoggingAspect` writes the one `"failure"` entry with its duration (decision 57).
    So the field `useCase` always names a use case, and no listener takes the `Logger` port.
    A success can carry failed deliveries, as `ApplyMove` does when its publisher throws (decision 29).
    Then the one entry is a `"success"` entry that also carries them in `failedDeliveries`.
    `logEntryOf()` copies the field `failedDeliveries` from the value of any success, so `LoggingAspect` names no use case and no response type.
    Since #529 a success can also carry a failed save of a saved game in `saveFailure`, and `logEntryOf()` copies it the same way. `ConsoleLogger` writes it after the failed deliveries.
    `ConsoleLogger`, the adapter in layer 3 (#437), writes the text through its `LogSink`, and it ends the line of a measured call with ` in <n> ms`.
    In the class of 2026-11-02 the professor said that a message parameter makes the caller build the message, and that the message belongs in the implementation of the port, a secondary adapter.
    So no use case and no aspect formats a message.
    View 3.1 and the map of Part 3.
38. **No `Range<T>` until a limit needs one, and `GoalCount` for the Sort goal.**
    The app has no `Range<T>` since #418 (option A, decided on 2026-11-26).
    Every comparison between two objects in the app domain is one-sided, such as `isAtLeast()` and `isBelow()`, and `FitPlay.isWithin()` checks two upper limits: no limit between two domain objects has a minimum and a maximum.
    A class that wraps one number checks both sides of that number in its own factory method, as `Chance.of()` does for a number from 0 to 1 (#702).
    Until #418 `Range<T extends Ordered<T>>` in `src/domain/engine/range.ts` was a closed interval `[min, max]` with `contains(value: T): boolean` and `equals()`, and only its tests built one.
    A class with no client is still read, tested and drawn, so #418 removed it with its tests.
    A future interval limit between two domain objects uses `Range<T>` as hexablock-api does (`src/domain/shared/range.ts` there, APP-NFR-25): `T` implements `Ordered<T>`, so the range orders its bounds with `isBefore()` and no order is a number.
    The bound `Ordered<T>` in `src/domain/engine/geometry/ordered.ts` stays, because `Distance` and `CoordKey` implement it.
    It holds only `isBefore(other: T): boolean`, so the order answers with a boolean, and no public signature of `src/domain/` takes or returns an order as a number (#239).
    Before #239 a `Compare<T>` function gave the order as a negative number, zero or a positive number, and `Range.ofNumbers(min, max)` built a range of `number`.
    The class of 2026-11-14 asks for a range whose `T` is a comparable class, and the class of 2026-11-09 forbids a primitive in the domain model, so both left with #239.
    A private field may hold a primitive, so a class that wraps one number checks that number in its own factory method, as the professor's example `Cantidad` does.
    `Seed` (an integer from 0 to 4294967295), the `Chance` of a 4 of Hexa Merge (a number from 0 to 1) and `GoalCount` (below) each compare their number in `of()`.
    They accept the same values and throw the same messages as before #239, and `Seed` and `Chance` keep the messages that `Mulberry32Random` and `mergeTileSource()` gave before decision 48.
    The place of a Merge `NewTile` checked its number in the same way until #232 made it a `Draw` (a number from 0 up to 1, with 1 left out).
    Since #243 the place is the engine `RandomDraw`, and `RandomDraw.of()` compares its own number (decisions 48 and 54).
    A business limit between two domain objects brings `Range<T>` back with that class.
    `GoalCount.of(n)` in `src/domain/variants/hexa-sort/goal-count.ts` holds the goal of a Sort level: a safe integer of 1 or more, with no upper bound (decision on issue #129).
    A goal of 0 won before the first move, so the goal of `SortLevel` and `SortState.goalsNeeded` are a `GoalCount`, not a bare number (gaps G108.1 and G116.5).
    `GoalCount.isReachedBy(goalsDone)` tells if a count of cleared stacks reaches the goal, so `SortRules.evaluate()` does not read the number of the goal.
    The count of cleared stacks is a `ClearedStacks` (decision 42).
    `RegionSize`, `Radius` and `Turns` keep their own checks, because each one is already a class with one bound.
    `Turns.normalized(topology)` reduces a count to one full turn of a topology, so the three topologies and `Placement` do not repeat that calculation.
    `Turns` keeps its number private.
    `plus(other: Turns): Turns` adds two counts.
    `applyTo(start, step, topology)` runs `step`, one rotation step of the topology, once for each step of the normalized count.
    `shorter(): Iterable<Turns>` gives each count from 0 up to the count, without the count.
    `GridTopology.fullTurn(): Turns` gives the full turn of a topology, 6 steps for a hexagon and 4 for a square, so no topology shows a number of rotation steps and `FitRules.validMoves()` reads `fullTurn().shorter()`.
39. **The space of the board has identity, and `TCell` stays a value.**
    The class of 2026-11-09 models the place on the board as an object with identity, because it «puede pasar de libre a ocupada».
    `BoardSpace<TCell, TCoord>` in `src/domain/engine/board/board.ts` is that place.
    The topology key of its coordinate is its identity, and `equals()` compares that key.
    Its state is the `TCell` that occupies it, or none when it is free.
    Only `occupy()` and `vacate()` change that state, and `vacate()` throws a `RangeError` for a free space.
    `Board` gives no caller a space: `occupantAt()`, `occupy()` and `vacate()` speak in cells and coordinates, `freeSpaces()` names the coordinate of each free space (#170), and `clone()` copies each space and shares the cell objects (decision 7).
    A space exists from its first write, so `occupiedCells()` keeps the first-write order.
    A vacated space is free, and a cell that occupies it again moves it to the end of that order.
    The two forms of a free cell stay: a coordinate with no space, and `ColorStack.empty()` in Sort.
    `occupiedCell()` tells `Board` the coordinate and the cell of a space (#234).
    The method is public because TypeScript has no module visibility and the tests read the state through it.
    No other code in `src/` calls it.
    How a domain object shows its state is closed for HexaBlock (design decisions of 2026-11-10, 2026-11-12 and 2026-11-15): it has no getter and no public field, a reader in the domain or in a use case asks a query with a business name, and an adapter of the edge receives a value through `deliverTo(receiver)` (`valueOf()` for one value) (rule R-no-delivery-call).
    Gate `test/docs/domain-private-fields.test.ts` checks every `.ts` file under `src/domain/`, and a method that returns a stored field needs an entry in the list of decision 34 (#716). The two baseline lists of `test/docs/domain-baseline.ts`, of the public fields and getters and of the primitive types, are empty today (#231).
    Since #520 a public `readonly` field counts as a getter outside the domain too: the gate also checks the field of every class under `src/application/`, but not the interfaces of requests and answers.
    A short list inside the gate excuses the error and failure classes, `UseCaseError`, `AccountFailure`, `SyncFailure` and `LeaderboardFailure`, with one reason for each entry, because the presenter, the log and the use cases read their code.
    So `Session` and `ProgressOwner` keep their fields private (decisions 65 and 66), and `UseCaseAspect` keeps its inner use case in a private field: an aspect runs it through `super.around()` (decision 9).
    Only the name `deliverTo` still waits for the professor.
40. **`GameFactory` creates the whole game.**
    `GameFactory<TCell, TCoord, TMove, TState>` in `src/domain/engine/factory/game-factory.ts` is the factory of a whole game: it creates the root with all its parts as one piece.
    It takes the `GameId` of the game, an `IVariantFactory` and a `MatchIdGenerator`.
    The composition root finds the variant factory of the chosen game with `isFor(gameId)` and gives both, so the variant factory keeps its id private (decision 30, #234).
    It takes no publisher, because the root records its events and `ApplyMove` delivers them (#233).
    Only the root has global identity (decision 52): the generator gives the `MatchId`, and `GameFactory` builds the local ids of the first state and of its board from it, with `GameStateId.of(matchId)` and `BoardId.of(matchId)`.
    The design decision of 2026-11-15 (#236) replaced the generators of the internal ids that the decision of 2026-11-10 asked for: the factory builds each internal id without a collaborator from outside the domain, and each part with identity still has its own id and its `equals()`.
    **The generator guarantees uniqueness** (decision of 2026-11-10 on #212): each `next()` of `MatchIdGenerator` gives an id that the generator did not give before.
    `GameFactory` does not check it and keeps no list of the ids that it gave: such a list would live only as long as one `GameFactory`, and no code compares two games of different matches.
    Each internal id keeps the `MatchId` of its match, so the states, the boards and the timers of two matches are different.
    A generator that repeats an id gives two equal engines, and their states, boards and timers are equal too; the test `should_give_equal_games_states_and_boards_when_the_match_id_generator_repeats_an_id` in `test/domain/engine/entity-ids-regression.test.ts` pins that behaviour for the engines, the states and the boards.
    `SequentialMatchIds` in `src/infrastructure/sequential-match-ids.ts` is the generator of layer 4 (#162), and it must keep this contract.
    It joins the clock reading of its creation to a counter.
    `createGame(draw: RandomDraw): GameEngine<TCell, TCoord, TMove, TState>` asks the generator for one new `MatchId`, asks the variant factory for the timer with that `MatchId`, the rules, the scoring, the history and the first state with its three ids and the draw, wraps the rules of a timed game in `TimedRulesDecorator` with the timer, gives the same timer to the root (decision 19), and returns the started `GameEngine`.
    `createProgressModel(): IProgressModel` gives the progress model of its variant factory, for the played copy of the level (#523).
    `IVariantFactory` stays the Abstract Factory that creates the family of parts of one variant (decision 31), and it has no `createGame()`: to put the parts together is the same work for every variant, so one engine class does it once, and a fifth variant writes no assembly.
    `StartGame` keeps the `GameFactories` port and the `GameRepository`: it asks the port for the `GameFactory` of the chosen level (decision 59), asks that factory for the started game and for the progress model of the play, and saves them with the played copy (decision 61), so no use case builds a domain object part by part.
    An error of the generator or of the variant factory leaves `createGame()` as it is thrown, and `StartGame` answers `start-failed`.
    The root of the game keeps the draw (decision 26, #530).
    The composition root gives the generator to the `GameFactory` and the publisher to `ApplyMove` (#162).
    The timer of a timed variant takes its local id the same way: `IVariantFactory.createTimer(matchId)` takes the `MatchId`, and `FitFactory` builds the `LevelTimerId` from it (decision 50).
    Views 5 and 3.2, and flow 3.
41. **`Score` replaces the number of every score (#203).**
    The class of 2026-11-09 forbids primitives in the domain model, except the boolean, and gives the score as the example of a class for a value.
    `Score` in `src/domain/shared/score.ts` is an immutable class: `Score.of(value)` checks the value, `equals()` compares two scores by value, and the object is frozen.
    One rule holds for the score of a game and for the points of a turn: a safe integer of 0 or more, the rule of the backend `Score` (hexablock-api#87).
    Any other number throws a `RangeError`, and `-0` counts as 0.
    So the app never keeps a score that the backend refuses.
    Before #203 the app took any finite number.
    `add()` gives the sum of two scores as a new `Score`, and a sum above `Number.MAX_SAFE_INTEGER` throws a `RangeError`.
    `times(factor)` gave the product of a score and a whole factor until #232, which removed it with its number (decision 54).
    `isHigherThan()` tells which of two scores is higher, and an equal score is not higher.
    `BoardSnapshot.score`, `BoardState.addPoints()`, `IScoringPolicy.score()`, `ScoringDecorator.score()`, the five scoring policies, `GameEnded.finalScore`, `GameResult.score` and `ProgressRecord.score` take or return a `Score`, and each variant state keeps one in a private field.
    The checks of a finite score in `GameEngine`, `GameEnded`, `GameResult`, `ProgressRecord` and the four states are gone: a `Score` is valid when it exists.
    The state still changes in place (decision 7): `addPoints()` replaces its `Score` with the sum.
    A policy that gives no valid score throws inside the turn, and so does a total above the largest safe integer.
    Both leave the turn unsaved, with the board, the score and the phase as they were.
    A use case never opens a domain object, so `MoveResult.score` carries the `Score`, and the presenter of layer 3 receives the number.
    The counters of #204 and the outcome of #207 follow the same rule.
    `Score.value` is private since #228.
    The rule of the class of 2026-11-09 says that the attributes of a class for a value are private, and the design decision of 2026-11-10 says that such a class delivers its datum to a receiver and that no operation returns it.
    `ValueReceiver<T>` in `src/domain/shared/value-receiver.ts` is the receiver, with `receive(value: T): void`.
    `Score.deliverTo(receiver)` gives it the number and returns nothing.
    Both names are the names that hexablock-api#90 fixes for the backend.
    An adapter of the edge implements the receiver, because a screen and a request need the number.
    Since #408 layer 3 reads each value with one helper, `valueOf()` of `src/adapters/delivered.ts`, and a domain object that delivers several parts at once with `onlyValue()` of the same file.
    A source that delivers no value, or more than one value, throws one `Error`.
    The state mappers, the presenters and the local repositories keep no copy of the helper, and only the screen layouts keep `valuesOf()` for the two values of a coordinate (decision 17).
    No line of `src/domain/` or `src/application/` calls `deliverTo()`: the domain compares with `equals()` or calls a business operation (rule R-no-delivery-call in `AGENTS.md`, gate `pnpm lint`).
    The table «Primitive types» of [generic-engine.md](generic-engine.md) keeps a row for `Score.deliverTo`, because its signature names `number`.
    `MergeTile.points()` returns a `Score` too, and so does the private `LinesScoring.lineBonus()` (#427), so no class of `src/domain/` has a score of type `number` in a public signature.
    `MergeScoring` adds the points of the merged tiles with `add()`.
    Since #232 a count of the game gives its own points as a `Score`, as `MergeTile.points()` does: `CellCount.points()`, `LineCount.bonus()` and `TileCount.points()`.
    `ComboMultiplierDecorator` adds the combo bonus that `LineCount.comboBonus(factor)` gives for the `ComboFactor` that `Streak.comboFactor(lines)` builds, the line bonus `factor - 1` more times, and a placement that clears no line adds nothing (decision 54, #427).
    APP-NFR-25 now states the rule of the class.
    Views 1, 4 and 5 draw the `Score` box.
42. **Counters are classes (#204).**
    `Moves` and `ElapsedTime` in `src/domain/shared/` and `Stars` and `LevelId` in `src/domain/progress/` (decision 64) replace the numbers and the text of the move count, the time of play, the stars and the level id, with the names of the backend twin (hexablock-api#88).
    Each one is an immutable class: its factory checks the value, `equals()` compares two values, and the object is frozen.
    The rule is the rule of the backend, so the app never keeps a value that the backend refuses.
    `Moves.of()`, `ElapsedTime.ofMs()` and `Stars.of()` take a safe integer of 0 or more, throw a `RangeError` for any other number, and store `-0` as 0.
    `LevelId.of()` keeps the text as it arrives and throws a `RangeError` for an empty or blank id.
    Before #204 a time and a star count could have a fraction: `GameResult` took any finite time of 0 or more, and `ProgressRecord` took any finite star count of 0 or more.
    `Moves.plusOne()` gives the next count, `Moves.isFewerThan()` and `ElapsedTime.isShorterThan()` compare two values, with the names of the backend.
    Since #428 `ElapsedTime.plus()` gives the sum of two times, and `ElapsedTime.minus()` gives the time that is left, or 0 when the other time is longer: `LevelTimer` leaves the paused spans out of the time of play with them (decision 19).
    `checkMoveCount()` and its file `move-count.ts` are gone: the check lives in `Moves.of()`.
    `GameResult` holds a `Moves`, an optional `LevelId` and an optional `ElapsedTime`, and `ProgressRecord` holds an optional `LevelId`, optional `Stars`, an optional `Moves` and an optional `ElapsedTime` (#156).
    Neither has a check of its own, and `equals()` asks each counter.
    Their fields are private since #240.
    `GameResult.recordWith(stars?)` gives the `ProgressRecord` that a progress model keeps: the game id, the score and the level id of the result, with the stars that the model counts.
    With stars the record is the result of a level, and it also keeps the moves and the time of the play (#156), the fields of a level result in DS-5.
    `ProgressRecord.improves(other)` tells whether a record is better than the stored record, by the order of DS-4 and DS-12: a game with no levels ranks by its score with `Score.isHigherThan()`; a level ranks by its stars with `Stars.isMoreThan()`, then by fewer moves with `Moves.isFewerThan()`, then by less time with `ElapsedTime.isShorterThan()`.
    A record with no moves or no time ties on that step.
    Since #46 a Sort game has a timer too, so a new Sort result keeps its time, and the time breaks a tie on equal stars and equal moves (DS-4).
    A tie keeps the stored record.
    `isForSameLevelAs(other)` tells whether two records are results of one level, and since #372 `isOfGame(gameId)` tells whether a record is of a game (decision 56).
    Since #574 `hasTime()` tells whether a record holds the time of its play, and `GameProgress.withTimedResultsOnly()` asks it (SYN-05, decision 66).
    `ITimed.elapsedMs()` and `LevelTimer.elapsedMs()` return an `ElapsedTime`.
    `LevelTimer` still gives 0 for a clock that goes back, and it drops a fraction of a millisecond, because an `ElapsedTime` is a whole number.
    `LevelTimer` stayed a plain class here: it got an identity of its own in #214 (decision 50).
    `FitState` keeps a `Moves` in a private field, its photo carries it as `FitSnapshot.moves`, and `FitState.countMove()` still changes the state in place (decision 7): it replaces the `Moves` with `plusOne()`.
    `FitState.restore()` no longer checks the count of a photo, because a `Moves` is valid when it exists.
    The count of cleared Sort stacks is a counter too: `ClearedStacks` in `src/domain/variants/hexa-sort/cleared-stacks.ts`, with `plusOne()` and `isAtLeast()`.
    `SortState` keeps one, `SortSnapshot.goalsDone` and `SortView.goalsDone` carry it, and `GoalCount.isReachedBy()` takes it.
    `FitPlay`, `FitStarThreshold`, `SortPlay` and `SortStarThreshold` are immutable classes built on the counters, each with a factory method and `equals()`.
    A threshold keeps its limits private and `isMetBy(play)` tells whether a play meets it: a play that equals a limit meets it, and a play that passes a limit by one move or by one millisecond misses it.
    A play keeps its counters private too (#240): `isMetBy(play)` gives the limits to `FitPlay.isWithin(maxMoves, maxElapsedMs)` or `SortPlay.isWithin(maxMoves)`, and the play answers.
    `starsOf()` counts the leading thresholds that the play meets and returns `Stars`, so the stars of a play are the same as before (#424).
    A use case never opens a domain object, so `MoveResult.elapsedMs` carries the `ElapsedTime` (decision 41).
    The `value` of `Moves`, `ElapsedTime`, `Stars`, `LevelId` and `ClearedStacks` is private since #228, as `Score.value` is (decision 41).
    Each class has `deliverTo(receiver)`, which gives the number or the text to a `ValueReceiver` and returns nothing, because the screen and the sync request need it.
    No line of `src/domain/` or `src/application/` calls it (rule R-no-delivery-call), and the table «Primitive types» of [generic-engine.md](generic-engine.md) keeps a row for the `deliverTo()` of the four engine classes.
    The seed stayed a number until decision 48.
    `SortSnapshot.clearedTiles` stayed a list of numbers until #232: it is a fact of the last turn for the scoring, not one of the counters of #204, and now it holds a `TileCount` for each cleared stack (decision 54).
    Views 3 and 4, Fit and Sort, and the `MoveResult` and `GameResult` boxes of flows 1 to 4 and of view 3.5.
43. **Every move is an immutable class (#205).**
    `PlacePiece`, `Slide`, `PlaceFitPiece`, `RemoveFitPiece`, `RotateFitPiece` and `PlaceStack` each have `equals()` and only private fields.
    The constructors and `Slide.of()` keep their signatures, except the tray index of `PlacePiece`, which is a `TrayPosition` since #232 (decision 54).
    `PlaceStack` is a class in `src/domain/variants/hexa-sort/place-stack.ts`, with a private constructor and the factory method `PlaceStack.on(slot, at)`: an object literal is no longer a move.
    Since #353 the move names the slot of the Sort tray with a `TraySlot`, which checks its index as `TrayPosition` does, and the cell that takes the stack.
    `SortState` asks the move for the stack of its slot (`stackIn()`), for the tray with that slot empty (`trayWithout()`) and for the error of an empty slot (`emptySlot()`).
    The tray keeps three slots, and a used slot stays empty until the three slots are empty: then `SortState` fills the tray with the next stacks of the source.
    A finite source can give fewer stacks, so the other slots stay empty (option A of #353, decided on 2026-11-27, D29 in [`../REQUIREMENTS.md`](../REQUIREMENTS.md)).
    The photo, `restore()` and `clone()` keep the whole tray, the empty slots included.
    A move checks what it can check alone: `PlacePiece` throws a `RangeError` for a tray index that is not a safe integer of 0 or more, so `LinesRules.isValid()` has no check of the index.
    Since #232 `TrayPosition.of(index)` makes that check, with the same message, so a `PlacePiece` with a wrong index cannot exist.
    Before #205 the rules refused such a move, and now the move does not exist.
    The rules and the state keep the checks that need the board or the topology, such as the axis of a `Slide`, and they read no field of a move: they ask the move, or they pass it to a business method of the state.
    `LinesState` asks a `PlacePiece` for its tray piece (`pieceIn()`), for the tray without it (`trayWithout()`) and for the cells that the piece covers (`cells()`), and the move builds the two errors of a refused placement (`missingPiece()`, `misfit()`), so the messages stay the same.
    The `TrayPosition` of the move finds the piece in the tray and names its index in the two messages, because only it reads the index (#232).
    `MergeState` asks a `Slide` whether it lies on an axis of the topology (`isAlong()`), for the line through a cell (`lineThrough()`) and for the order of a line (`fromLeadingEdge()`).
    The three Fit moves have no `kind` field, and `FitMove` stays a closed union.
    Each Fit move holds its own check and its own change (#244): `isValidOn(state, photo)` tells whether the move is valid on a `FitState` and the photo of that state, and `applyTo(state)` changes the state only through its business methods `place()` and `remove()`.
    A move asks the photo for its board, so it still holds no figure: a `PlaceFitPiece` builds its placement on that board, and a `RotateFitPiece` turns its placement on it.
    `RotateFitPiece.applyTo()` throws a `RangeError` that carries the piece as its `cause` for a piece off the figure, before any change.
    Since 2026-12-03 `RotateFitPiece.isValidOn()` also rejects a rotation of no net turn: a step count that normalizes to zero on the board, such as zero steps or a full turn (FIT-08 of section 12 and D22 in [`../REQUIREMENTS.md`](../REQUIREMENTS.md), [#560](https://github.com/Hexablock-Suite/hexablock-app/issues/560)).
    Such a rotation changes nothing, so it counts no move, and `FitRules.validMoves()` does not yield it either.
    `FitRules` calls the two operations and never tells the moves apart by their class, so a new kind of move adds a class and changes no function that checks or applies a move.
    `validMoves()` takes one photo for every move that it checks.
    A value outside the union reaches the rules only through a cast: it has no move operation, so `FitRules` refuses it with a `RangeError` before it calls an operation of the value.
    The message names the class of the value, such as `Unknown Fit move: JumpMove.`, or its type for a value with no named class, such as `Unknown Fit move: null.` (#425): no Fit move has a `kind` field.
    The `equals()` of a Fit move compares its parts only with a move of its own class: a private helper of `fit-move.ts` compares the prototypes of the two objects and names no move class.
    So two moves of two kinds are never equal, and no file of `src/domain/variants/hexa-fit/` uses `instanceof` on a Fit move.
    A `PlaceFitPiece` gives its `Placement` (`placement()`), and a `RotateFitPiece` turns a placement (`turn()`).
    A Fit move keeps its piece private: only `deliverTo()` gives it, to an adapter of the edge. #789 removed the piece queries `pieceToPlace()`, `pieceToRemove()` and `pieceToRotate()` of #234, because only tests called them.
    `SortRules` asks a `PlaceStack` for its cell (`cell()`).
    These queries and `cell()` return an immutable object or a coordinate of the domain, never a primitive.
    A Fit move compares its rotation count as the player gave it, and `Placement` still normalizes the count.
    `TCoord` has no bound (decisions 16 and 44), so a move compares its coordinate through `GridTopology.key()`, as `Placement` does, and the `equals()` of `PlacePiece`, `PlaceFitPiece` and `PlaceStack` takes the topology.
    `SlideSense` stayed a union of two texts until decision 45 (#207).
    Now it is a class with two instances, and `Slide.fromLeadingEdge()` asks its sense for the order.
    The four variant views draw the six moves as class boxes, and `FitMove` as a box with no kind word, the box of a type alias.
    Since 2026-12-08 the six move boxes carry no stereotype (decision 73).
    Until 2026-11-24 the `FitMove` box carried «type».
    The Fit view draws `isValidOn()` and `applyTo()` in each Fit move box.
44. **Coordinates are classes (#206).**
    `HexCoord`, `SquareCoord` and `TriangleCoord` are classes in the files of their topologies, each with a private constructor, the factory method `of()`, private numbers, `equals()` and a frozen instance.
    `of()` holds the check of the values: a value that is not a safe integer throws a `RangeError`, and a negative zero is stored as 0.
    `hex()`, `square()` and `triangle()` keep their signatures and call `of()`, and `GeometryFactory.createCoord()` keeps its list of numbers, because a level file has no types.
    A coordinate does the calculations on its own values, and no loose function of a topology module does them.
    `HexCoord` has `plus(other)`, `opposite()`, `distanceTo(other)` and `turned()`, a sixth of a turn.
    `SquareCoord` has `plus(other)`, `opposite()`, `distanceTo(other)` and `turned()`, a quarter turn.
    `SquareCoord.distanceTo()` exists since #243: it counts the steps through the four neighbors.
    `TriangleCoord` has other operations, because a sum of one value at a time flips its orientation (decision 16): `isUp()`, the four steps `left()`, `right()`, `above()` and `below()`, `translated(offset)`, which counts lattice cells, and `turned()`.
    Until #628 the exported function `isUp(c)` was a second name for `TriangleCoord.isUp()`. It had no caller, so it is gone, and the method is the one name of the question.
    Each coordinate has `key()`, its two values as a `CoordKey`, and no `toString()` (#237).
    Its topology gives that key to the engine in its own `key()` and reads no text, and another topology can build another key (`coord-key.ts`).
    Does a branded text count as a primitive?
    The team answered on 2026-11-16 (#246, option A, Oscar): yes.
    So `CoordKey` is no longer `string & { brand }`.
    It is a class of the engine in `src/domain/engine/geometry/coord-key.ts`, with a private constructor, a private `readonly` text and a frozen instance: `CoordKey.of(text: string): CoordKey` makes a key and checks no format, because each coordinate class owns the format of its keys, `equals(other: CoordKey): boolean` compares two keys by value, `isBefore(other: CoordKey): boolean` orders them by plain string order (the bound `Ordered` of decision 38, for the tie of Hexa Sort, #56), `CoordKey.sameKeys(left, right): boolean` tells if two lists hold equal keys in any order, and `deliverTo(receiver: ValueReceiver<string>): void` gives the text to an adapter of the edge only (rule R-no-delivery-call).
    A `Map` and a `Set` compare an object by reference, and each call of `key()` gives a new object.
    So `CoordKeyMap<TValue>` in `src/domain/engine/geometry/coord-key-map.ts` keys a value by a `CoordKey` and compares the keys with `equals()`: `has()`, `find()`, `set()`, `delete()`, `values()` and `entries()`.
    It keeps the order of the first write, as a `Map` does, so `Board.occupiedCells()` keeps its order.
    `Board` keeps the keys of its shape and its spaces in two `CoordKeyMap`, `BoardSpace.equals()` compares the identities with `equals()`, and the states of Hexa Lines and Hexa Merge, the rings of `TriangleTopology`, the witness check of Hexa Fit and the slide ways of layer 4 use it in place of a `Set` or a `Map`.
    Hexa Lines names a line by the list of its keys and compares two names with `sameKeys()`.
    `CoordKey` guards two rules (decision 73, #776): `isBefore()` orders two keys the same way on every device, which the tie rule of Hexa Sort in `sort-rules.ts` uses (#56), and `sameKeys()` compares two key lists in any order.
    The scan of `CoordKeyMap` is linear.
    This is the simplest design that compares by value and reads no text in the domain: a board holds less than one hundred cells, and the test suite takes no longer (#246).
    An index by the text would need the text in the domain, and an index by a hash would add an operation with no business meaning.
    An error that names a coordinate carries its key as its `cause`, and the edge delivers the text (#237).
    The primitive gate keeps no entry for `CoordKey` or `coordKey`, and the table «Primitive types» of [generic-engine.md](generic-engine.md) keeps only the row of `CoordKey.of` and `CoordKey.deliverTo`.
    The topology keeps what belongs to the grid: the neighbors, the lines, the rings and the regions.
    This changes decision 16 in one point: a coordinate does the calculation on its own values.
    `TCoord` gets no bound (decision on #206, 2026-11-10).
    A bound with `equals()` would reach 64 to 68 declarations of `src/` for two pure comparisons, and the other uses of `key()` key a value (a `CoordKeyMap` since #246).
    So `Board`, `Piece`, `BoardShape`, `Placement` and the moves still compare and key a coordinate through `GridTopology.key()`, and the guard of decision 16 holds.
    `Radius` and `RegionSize` keep their number private, and a topology asks them through operations.
    Since #243 these operations take and give cells and a `Distance`, never a number.
    `Radius` has `offsets(origin, axis)`, the cells of an axis from the radius before `origin` to the radius after it, `measures(distance)`, which tells if a `Distance` is the radius, and `expand(start, step)`, which runs a step once for each unit.
    `RegionSize` has `indexes(start, axis)`, one cell for each index of a side, `offsets(origin, axis)`, the cells of an axis that are nearer to `origin` than the size, and `holds(distance)`, which tells if a `Distance` is below the size.
    An axis is any object with `forward(from)` and `backward(from)`, such as `HexAxis.q`, so a topology walks the cells and builds no coordinate from a number.
    The cells and their order are the same as before #243.
    `Distance` in `src/domain/engine/geometry/distance.ts` is the count of steps between two cells: an immutable class with a private constructor, `Distance.of(value)`, which takes a safe integer of zero or more and stores `-0` as 0, a private count, `equals()` and `isBefore()` (the bound `Ordered` of decision 38).
    `HexCoord.distanceTo()` and `SquareCoord.distanceTo()` give it.
    The table «Primitive types» of [generic-engine.md](generic-engine.md) has no row for these operations.
    Since #165 each coordinate has `deliverTo(receiver: ValueReceiver<readonly [number, number]>): void`: it gives its two values, `[q, r]` or `[col, row]`, to a receiver of the edge and returns nothing (decision 41).
    Only the screen layouts of layer 3 call it (decision 17).
    The domain and the use cases never call it (rule R-no-delivery-call), and they still compare with `equals()` and key with `GridTopology.key()`.
    View 6.
45. **Closed unions are classes (#207).**
    Seven closed unions of texts are classes with a closed set of instances: `Outcome` (`playing`, `victory`, `gameOver`) in `outcome.ts`, `TopologyId` (`hex`, `square`, `triangle`) in `topology-id.ts`, `LevelStatus` (`completed`, `open`, `locked`) in `level-status.ts`, `SlideSense` (`forward`, `backward`) in `slide.ts`, and the axis of each topology in the file of that topology: `HexAxis`, `SquareAxis` and `TriangleAxis`.
    Until #416 the direction of each topology, `HexDirection`, `SquareDirection` and `TriangleDirection`, was a class of this kind too.
    Since #416 (option A, decided on 2026-11-26) each direction class is private to the file of its topology, holds only its step, and serves only `neighbors()`, because no caller asks a topology for a direction (decision 16).
    Each class has a private constructor and one shared, frozen instance per value in a static member.
    The constructor throws a `RangeError` after the last instance, because `private` holds only at compile time, so no instance exists outside the set.
    `equals()` compares the private name of the value (`this.name === other.name`), so it holds without the one instance (#703).
    An axis also checks that the other value is an axis of the same class, because the `GridAxis` interface names no field.
    The set stays closed and the instances stay unique, and the two `Map` lookups by `TopologyId` in `composition-root.ts` still work through the unique instance, not through `equals()`.
    `Resolution.equals()` and `Slide.equals()` call the `equals()` of their parts.
    Each class has an operation of its own.
    `Outcome.endsTheGame()` is true for `victory` and `gameOver`, and `GameEngine` and `TimedRulesDecorator` ask it.
    `SlideSense.fromLeadingEdge(line)` orders a line for a slide.
    Since #426 the frozen list `SlideSense.all` is the one list of the two senses: `MergeRules.validMoves()` and the slide ways of layer 3 read it, and the copy `SLIDE_SENSES` is gone.
    An axis has `forward(from)` and `backward(from)`, and a private direction has `neighborOf(c)`: each one holds its step, so the three topologies keep no table of steps by name, and they use the operations of the coordinates of decision 44.
    `TopologyId` has only `equals()`, `of()` and `deliverTo()`: no caller needs more.
    No domain code compares a text to know an outcome, a topology, a sense or an axis.
    `GamePhase.after()` asks each outcome of the set with `equals()`, and `FitFactory` asked `geometry.id.equals(level.topology)` until decision 46, where it asks the level.
    A level file and a JSON body keep the texts: `Outcome.of(text)` and `TopologyId.of(text)` give the shared instance and throw a `RangeError` for an unknown text.
    The axes and the senses have no `of()`, because no file names them today.
    Each class keeps its name private and gives it with `deliverTo(receiver)` to a `ValueReceiver<string>` of an adapter of the edge, and no operation returns it, `toString()` included (#237, rule R-no-delivery-call).
    An error that names one of these values carries the object as its `cause`, and the edge delivers its text: the error of an axis of another topology, and the error of a Fit level of another family (decision 46).
    `MoveResult.outcome`, `Resolution.outcome` and `GameEnded.outcome` carry the `Outcome` itself, by the rule of #203.
    `GridAxis` in `grid-topology.ts` is the bound of `TAxis`, in place of `string` (decision 16).
    It holds only `equals()`.
    The parameter defaults to its bound on `GridTopology`, `Board` and `ReadonlyBoard`.
    `GridDirection`, the bound of `TDirection`, left with #416.
    A cast still passes the compiler, so `line()` checks the class at runtime and throws a `RangeError`.
    Since #237 its message names no value, and the error carries the cast value as its `cause`.
    Before #207 a `switch` with a `never` branch checked the `Outcome` union at compile time.
    A class has no such check: `phaseOf()` throws a `RangeError` for an outcome with no phase, with the cast value as its `cause` since #237.
    The gate `test/docs/primitive-types.test.ts` now counts a literal type as a primitive (APP-NFR-25).
    View 1 draws `Outcome`, view 6 draws `TopologyId`, the three axis classes and the three internal direction classes, the Merge view draws `SlideSense`, and views 2 and Merge write the bound `GridAxis` in the corner boxes.
    Views 1, 2, 6 and Merge.
46. **`FitLevel` is a class (#208).**
    `FitLevel` in `src/domain/variants/hexa-fit/fit-level.ts` is an immutable class that guards its own invariant, by the rule of the class of 2026-11-09: a class for a value validates itself when it is created.
    It has a private constructor, the factory method `FitLevel.of(topology, figure, pieces, stars)`, four private fields, `equals()` and a frozen instance.
    An object literal is no longer a level.
    `of()` makes every check that needs only the level.
    A level with two pieces of one id throws a `RangeError`, with the message that `FitState.start()` gave before (since #237 the message names no id, and the error carries the id as its `cause`), and so does a piece list that holds `undefined`, with the message of `FixedListPieceSource`.
    Since #419 the engine function `frozenListOf()` in `src/domain/engine/random/frozen-list.ts` copies a list, freezes the copy and refuses `undefined` with that message, and `FixedListPieceSource`, `FitLevel`, `SortLevel` and `LinesSettings` call it, so no immutable class builds a piece source to copy a list.
    So such a level cannot exist.
    Before #208 the first error came when the game started and the second when the factory created the piece source.
    `of()` copies the piece list and the list of star thresholds and freezes each copy, so a change to an array of the caller does not change the level, and the level never lets a list out that a caller can write.
    `FitState.start()` no longer checks the ids: `FitFactory` gives it only the pieces of a level.
    A caller that gives `start()` a loose source with a repeated id gets a state that keeps the last piece of that id.
    Only tests call `start()` with a loose source.
    The level cannot check its figure, because only a topology finds a repeated coordinate (decision 44), so `Board` still refuses that figure when the game starts.
    `FitFactory` keeps the one check that needs its geometry, and it reads no field of the level: it asks `runsOn(geometry)`: the level asks the geometry `isOfFamily()`, because the geometry keeps its family private (#234), and the level builds the error with `wrongFamily(geometry)`.
    The error carries the topology of the level and the geometry as its `cause`.
    Since #237 its message names no topology, and the error carries the topology of the level and the family of the geometry as its `cause`.
    The factory asks `figureTree()` for the figure as a tree of cells for `BoardBuilder`, and `trayPieces()` for the frozen list of the pieces for its `FixedListPieceSource`.
    `equals(other, topology)` compares the family, the figure, the pieces in their order and the star thresholds in their order, because the tray keeps the order of the level.
    It takes the topology, because `TCoord` has no bound (decisions 16 and 44).
    `FitLevelBuilder` creates the level from the parts of a level file through `of()` (#166, decision 15).
    Since #166 the level holds the thresholds of its stars and answers `starsFor()` (decision 36), and since #424 it implements `IStarsByMovesAndTime`, so `FitFactory.createProgressModel()` gives the level to `LevelProgress.byMovesAndTime()`.
    The planned fields `header` and `witness` of the Fit view are gone.
    The level keeps no header, because no reader of a level needs its id, its order or its version: the list of levels reads them from the `LevelDefinition` (decision 24).
    It keeps no witness, because only `build()` checks the witness (A5).
    The Fit view.
47. **`SortLevel` holds the data of its source (#209).**
    `SortLevel` in `src/domain/variants/hexa-sort/sort-level.ts` is an immutable class in the form of decision 46: a private constructor, three factory methods, private fields, `equals()` and a frozen instance.
    An object literal is no longer a level.
    The level holds the size of its board region, its goal and the data of its piece source, and it holds no `IPieceSource`.
    A level is a specification: two levels with the same data are the same level, so `equals(other)` compares the size, the goal and the source data.
    Since #215 a piece source is immutable too (decision 51), so the level could hold the source itself.
    The team chose the data on 2026-11-10 (the decision comment of #209): a seeded source holds its draw function, and two functions do not compare by value, so a level that holds a source has no honest `equals()`.
    A level picks one of three kinds of source (A4).
    `SortLevel.seeded(size, goalsNeeded, seed, colors)` holds a seed and the colors that a draw picks from.
    Since #417 `SortLevel.seededEachMatch(size, goalsNeeded, colors)` holds only the colors: the default Sort game of the first content takes it, and its factory draws a new seed in each match.
    `SortLevel.fixed(size, goalsNeeded, stacks)` holds the stacks in the order of the level.
    The level guards its own invariant.
    Since decision 48 `seeded()` takes a `Seed`, which refuses a number that is not a whole number from 0 to 4294967295 when it is created, with the `RangeError` and the message that the seeded source gave before.
    So the level makes no check of the seed.
    It refuses a list with no color.
    The three factory methods refuse a list that holds `undefined`, with the message of `FixedListPieceSource`: since #419 each one copies its list with `frozenListOf()` (decision 46), which freezes the copy, so a change to the array of the caller does not change the level.
    The seed was a number until decision 48 turned it into a `Seed`.
    `SortFactory` reads no field of the level.
    It asks `boardSize()` for `BoardBuilder` and `goal()` for the first state.
    `SortFactory.createPieceSource(draw)` builds a new source from the data for each game and clones nothing: it calls `sourceWith(builders)`, and the level gives its seed and its draw to the `seeded` builder, its draw alone to the `seededEachMatch` builder, or its frozen list of stacks to the `fixed` builder.
    So the factory builds a `SeededPieceSource` or a `FixedListPieceSource` and asks no question about the kind.
    The `seededEachMatch` builder takes the seed that the draw of the game picks (#417, #530).
    Two games of a level with a seed or a fixed list draw the same stacks, and a draw of one game does not move the source of another.
    Since #352 a draw of a seeded level follows the team prototype (decision of 2026-11-24, A4): the random source draws a height of 2 to 6 tiles, a count of 1 to 3 runs, never more than the height or the colors of the level, the run of each tile after the first tile of each run, and then a color for each run, other than the color of the run below it.
    So two runs next to each other never join, and the last run is the top run that a transfer moves (D21).
    The draw reads every number from the random source, so one seed gives the same stacks (APP-NFR-07).
    Until #352 a draw gave a stack of one tile, and the complete Sort example of the shared level format of #167, `sort-01`, needed 38 draws or more to clear its 3 goals.
    A stack has no coordinate.
    Since #423 the source gives the stack itself, because the player names the cell of a placement (decision 6).
    `SortLevel` has no type parameter, because it holds no coordinate.
    Since #167 `SortLevelBuilder` creates the level from the parts of a level file through a factory method and gives it the thresholds of the file with `SortLevel.withStars()` (decision 15).
    The level keeps no header: the list of levels reads the common part of the file (#168).
    Since #156 the level also holds the thresholds of its stars in a private list, empty when a factory method creates it.
    `withStars(stars)` gives the same level with a frozen copy of `stars`, so a level stays immutable, and `equals()` compares the thresholds in their order.
    The level implements `IStarsByMoves`: `starsFor(moves)` counts with `starsOf()` (#424), so a level with no threshold gives 0 stars (decision 36).
    `SortFactory.createProgressModel()` gives the level to `LevelProgress`.
    The Sort view.
48. **Settings are classes and the seed is an immutable class (#210).**
    `Seed` in `src/domain/engine/random/seed.ts` is the seed of a match (#417): an immutable class with a private constructor, the factory method `Seed.of(value)`, a private value, `equals()` and a frozen instance.
    It holds a whole number from 0 to 4294967295, and `of()` is the only place that checks the range: any other number throws a `RangeError` with the message that `Mulberry32Random` gave before, and `-0` counts as 0.
    Since #239 `of()` compares the number itself, with no `Range` (decision 38).
    `IRandomSeeded.isSeededWith()`, `SeededPieceSource`, `SortLevel.seeded()`, `SortSourceBuilders.seeded()`, and `mergeTileSource()` take a `Seed`, so no public signature of `src/domain/` takes a seed as a number.
    Since #417 the two settings hold no seed, and `RandomDraw.pickSeed()` gives the `Seed` of a draw: the draw times 4294967296, rounded down.
    `Mulberry32Random` has a private constructor and the factory method `Mulberry32Random.from(seed)`.
    `Seed.generatorState()` gives the generator its first state, and no other code asks for it.
    Since #243 that state is a `GeneratorState` in `src/domain/engine/random/generator-state.ts`, not a number: an immutable class with `GeneratorState.of(value)`, which takes a whole number from 0 to 4294967295, `equals()`, `advanced()`, the next state, and `draw()`, the draw of a state.
    The Mulberry32 arithmetic works on the private number of the state, so `Mulberry32Random` holds a `GeneratorState` and the same seed gives the same draws as before.
    `RandomSource.next()` gives a `RandomDraw` (`src/domain/engine/random/random-draw.ts`): an immutable class with `RandomDraw.of(value)`, which takes a number from 0 up to 1 and throws a `RangeError` for any other number, `equals()`, `isBelow(other)`, which tells if the draw falls below another draw, `pick(items)`, the item at the place of the draw, and `deliverTo(receiver)`.
    Hexa Merge takes the `RandomDraw` as it is: `NewTile.of()` keeps it as the place, and `Chance.hits()` compares it with the chance, so the Merge `Draw` of #232 is gone (decision 54).
    Until #417 the composition root of layer 4 called `deliverTo()` to draw the seed of a game.
    Since #417 a variant factory asks `pickSeed()`, so the number of a draw leaves it only through `deliverTo()` to an adapter of the edge (rule R-no-delivery-call).
    The seed rows of the table «Primitive types» of [generic-engine.md](generic-engine.md) are gone, and only `Seed.of` keeps a row.
    `LinesSettings<TCoord>` in `lines-factory.ts` and `MergeSettings` in `merge-factory.ts` are immutable classes in the form of decision 46: a private constructor, the factory method `of()`, private fields, `equals()` and a frozen instance.
    An object literal is no longer the settings of a game.
    `LinesSettings.of(size, shapes, colors)` copies its two lists with `frozenListOf()` (#419), and it throws a `RangeError` for a list with no item, because a draw needs a shape and a color to pick, and for a list that holds `undefined`, with the message of `FixedListPieceSource`.
    `LinesFactory` reads no field: it asks `boardSize()` and `drawPiece(random)`, which reads two draws, the first for the shape and the second for the color, as the factory did before.
    The settings held the seed until #417; since #530 `LinesFactory` picks the seed of each match from the draw of the game (decision 25).
    `equals(other, topology)` compares the size, and the shapes and the colors in their order; two shapes are equal when they cover the same coordinates, and the topology compares them (decision 16).
    `MergeSettings.of(size, target, fourChance?)` holds three objects that check themselves, so it makes no check of its own, and `MergeFactory` asks `boardSize()`, `targetTile()` and `chanceOfFour()`.
    The settings held the seed until #417; since #530 `MergeFactory` picks the seed of each match from the draw of the game (decision 25).
    `Chance` in `src/domain/variants/hexa-merge/chance.ts` is the chance that a new tile is a 4 (the decision comment of 2026-11-10 on #210): `Chance.of(value)` takes a number from 0 to 1 and throws the `RangeError` that `mergeTileSource()` threw before, `equals()` compares two chances, and `hits(draw)` says whether a `RandomDraw` is below the chance (#243).
    Since #232 the draw was a `Draw` of Hexa Merge, and since #243 it is the engine `RandomDraw`, which falls below a chance with `isBelow()`: one draw of a random source has one type (decision 54).
    It lives in the Merge folder, because no other variant has a chance.
    `DEFAULT_FOUR_CHANCE` is a `Chance`, and `mergeTileSource(seed, fourChance?)` takes a `Seed` and a `Chance` and makes no check.
    So a wrong seed or a wrong chance throws when the `Seed` or the `Chance` is created, before any settings or factory exists.
    Before #210 it threw when the factory created the piece source.
    `NewTile<TCell extends IMergeable<TCell>>` in `new-tile.ts` is one draw of the tile source: `NewTile.of(place, tile)` threw a `RangeError` for a place that is not a number from 0 up to 1 until #232, which made the place a `Draw` that makes that check (decision 54).
    Since #243 the place is the engine `RandomDraw`, which checks its own number, and Hexa Merge takes it as the random source gives it.
    Both fields are private, and the instance is frozen.
    `Chance.of()` also compares its number itself since #239, as `RandomDraw.of()` does (decisions 38 and 54).
    `appearsOn(empty)` gives the empty cell that the place picks with `RandomDraw.pick()` and the tile, and it throws a `RangeError` for a list with no cell; `MergeState.addNewTile()` calls it and reads no field.
    `equals()` compares the place and the tiles, and it compares the tiles with `equals()` of the bound (decision 8, #524).
    `TurnReport` and `PublishFailure` are gone from `src/domain/`: a publisher failure is not a concept of the game.
    `GameEngine.tryPlay(move: TMove): Resolution` returns the `Resolution` of the turn (decision 26), which already says whether the rules accepted the move and gives the outcome.
    Until #233 the engine published `GameEnded` itself and gave a publisher failure to a handler `onPublishFailure` of type `PublishFailureHandler`.
    Since #233 both are gone from `src/domain/`: the engine records the event, and `ApplyMove` delivers it and returns each failed delivery with the code `publish-failed` in `MoveResult.failedDeliveries` (decision 29, #342).
    So `ApplyMove` still answers success with the saved turn when the publisher throws (#132).
    No type replaces `TurnReport` in `src/application/`, because `ApplyMove` needs none.
    The games that `StartGame`, `ApplyMove` and `UndoMove` play are the same as before for every seed.
    It comes after decisions 46 and 47.
    View 4, the Lines and Merge views, the Sort view, flow 1 and the sequence view of `ApplyMove`.
49. **The board and the piece close their fields (#211).**
    The rule of the class of 2026-11-09 says that the attributes of an object with identity and of an immutable object are private.
    `BoardShape.cells`, `Board.shape`, `Board.topology`, `Piece.shape`, `Piece.content` and `PieceId.value` are private, and `ReadonlyBoard` shows no field.
    Each reader asks an operation with a business name or passes the object on, and no code of `src/` holds the topology of a board.
    `Board` and `ReadonlyBoard` answer for the shape with `coordinates()`, every coordinate of the board in the order of its shape as a new list, `isFull()`, which is true when a cell occupies every coordinate, and `freeSpaces()`, the coordinate of each free space in the order of the shape as a new list (#170).
    A space that a cell occupies is not free, whatever the cell is.
    They answer with the topology through `key(c)`, `axes()` and `fullTurn()`, and they work on a piece with `turned(piece, turns)` and `moved(piece, offset)`, which return a new piece and change nothing.
    The board does not cut a moved piece: a cell of it can lie outside the board, and `contains()` tells it.
    So a board has `key()` and `fullTurn()`, and a caller passes the board where an operation asks only for one of them: `PlacePiece.misfit()`, `Placement.of()`, `Placement.turned()`, `PlaceFitPiece.placement()` and `RotateFitPiece.turn()`, whose parameter is now `{ fullTurn(): Turns }` and not a whole `GridTopology`.
    `Placement.cells(piece, board)` and `PlacePiece.cells(piece, board)` take the board, which turns and moves the piece.
    `BoardShape` has `coordinates()`, every coordinate of the shape, and `keys(topology)`, the key of each coordinate.
    `BoardShape` and `FitLevelBuilder` ask `keys()`, and `Board` finds a repeated coordinate by its topology key.
    `Piece` has `coveredCoordinates()`, the coordinates that it covers, and `occupant()`, the cell that it puts on each of them: a color in Lines, a stack in Sort and the id of the piece in Fit (#234).
    A cell is a value, so the piece shares it.
    `occupant()` returns the content, because the three variants need the value itself: the Lines and Sort states give it to `Board.occupy()`, and a Fit move names its piece by it.
    `PieceId` keeps no readable `value`: it gives its text with `deliverTo(receiver)` to an adapter of the edge, as `TopologyId` does, and an error that names a piece carries the id as its `cause` (#237).
    `PieceRegister<TEntry>` in `src/domain/variants/hexa-fit/piece-register.ts` is the domain collection of `FitState`: an immutable class with a private constructor, the factory method `empty()`, a private frozen list, `find(id)`, `has(id)`, `with(id, entry)`, `without(id)`, `entries()` and `equals(other, sameEntry)`.
    It finds an entry with `PieceId.equals()`, so an equal id that is another object finds the same entry, and no `Map` of `src/domain/` is keyed by the text of an id.
    `with()` and `without()` return a new register.
    It keeps the order that the `Map` kept: an id that it holds keeps its place when it takes a new entry, and an id that left goes to the end when it comes back.
    `FitState` holds one register of its pieces and one of its placements, replaces the second on each placement and removal, and shares both with its clone.
    `FitLevel.of()` finds two pieces of one id with `PieceId.equals()`.
    The board keeps its `BoardId` (decision 7): no new operation changes the identity, and `clone()` keeps it.
    The messages of every error stay the same, and the games that `StartGame`, `ApplyMove` and `UndoMove` play are the same as before for every seed.
    `Score` and the counters kept a readable `value` until #228, which makes it private and adds the delivery to a receiver (decisions 41 and 42).
    It comes last, after decisions 43, 44 and 48, because they rewrote most of its readers.
    Views 2, Lines and Fit.
    The `Board` boxes of flows 1, 3 and 4 already drew no field.
50. **`LevelTimer` has its own id (#214).**
    The rule of the class of 2026-11-09 says that every object with identity has an id that identifies it, and the rule of 2026-11-10 says that each such object has an id of its own, as `Board` has `BoardId` and the states have `GameStateId`.
    The timer changes in place through `start()` and `stop()`, so it has identity and is not immutable, and the team decided on 2026-11-09 that it lives inside the game of `GameEngine` (decision 26).
    `LevelTimerId` in `src/domain/engine/turn/level-timer-id.ts` is a typed id in the form of `BoardId`: a private constructor, the factory method `LevelTimerId.of(matchId)`, a private `MatchId` and `equals()`, which compares the two matches.
    It guards the two rules of `BoardId` (decisions 7 and 73, #776): the timer has an id of its own, and the compiler refuses a `BoardId` or a `GameStateId` in its place.
    The id is local (decision 52): it has a meaning only inside the game of its match, so no generator gives it (#236).
    `LevelTimer` takes its `LevelTimerId` and its `Clock` in its constructor, and it keeps the start and the stop of the game as two `ClockReading` values (#238).
    The id never changes, and `LevelTimer.equals(other)` compares two timers by that id only: a started timer and an idle timer with one id are equal, and two timers with different ids that read one clock are different.
    The id reaches the timer through `FitFactory`: `IVariantFactory.createTimer(matchId)` takes the `MatchId` of the game, because the timer needs it when it is born, and `FitFactory` builds the `LevelTimerId` from it in each call (#234).
    The variants with no timer, Lines and Merge, return `undefined`; since #46 `SortFactory` gives a `LevelTimer` too.
    `ITimed` does not change and shows no id: the root keeps the timer as `ITimed`, and no code outside the engine reads the id or calls `equals()` today.
    The root keeps the timer as an optional part and reads it in `elapsedTime()` (decisions 19, 26 and 27).
    The time of a Fit game through `StartGame`, `ApplyMove` and `UndoMove` is the same as before, also with the readings as `ClockReading` values (#238).
    The composition root gives `FitFactory` only the `Clock` (#162).
    Views 3, 5 and Fit, and the map of Part 1.
51. **The piece sources are immutable and return the next source (#215).**
    The rule of the class of 2026-11-09 says that an immutable object never holds an object that changes.
    Before #215 a source moved forward on each `next()`, so every state, every photo and every Sort level kept its own copy through `clone()`.
    Now no operation of `IPieceSource<TPiece>` changes the source.
    `nextPiece()` gives the next piece and `afterDraw()` gives the next source (decision 32), and the source stays at its position: two calls of `nextPiece()` on one source give the same piece.
    `hasNext()` stays, and `next()` and `clone()` are gone.
    `IPieceSource` no longer extends `Cloneable`.
    `[Symbol.iterator]()` is a pure read: `for...of` gives the pieces from the position of the source and changes nothing, so a second `for...of` gives the same pieces.
    The engine function `piecesFrom(source)` is that iterator for any source: it follows `afterDraw()` from draw to draw.
    `SeededPieceSource` and `FixedListPieceSource` keep their constructors for a new source.
    The first call of `SeededPieceSource.nextPiece()` or `afterDraw()` clones the `RandomSource`, draws once from the clone and keeps the piece and a new source that holds the clone, with no draw counter and no replay; a later call gives the kept piece and source, so the draw function runs once for each piece (#520).
    `FixedListPieceSource` copies its list once and freezes the copy; `afterDraw()` returns a new source at the next index that shares the frozen list, and `nextPiece()` or `afterDraw()` at the end throws a `RangeError`.
    The two classes have no `equals()`: the draw function of a seeded source is a function, and no code compares two sources.
    `RandomSource` and `Mulberry32Random` stay `Cloneable`, because a generator changes on each `next()`.
    The three states that draw keep the source in a private field and replace it with the source of `afterDraw()`: `LinesState.drawTray()`, `SortState.fillTray()` and `MergeState.addNewTile()`.
    A state, its photo and its copy share one source, so `snapshot()`, `restore()` and `clone()` call no `clone()` on it, and the photo types hold `IPieceSource` itself.
    A reader that draws from the source of a photo changes nothing.
    With #215 `SortFactory.createPieceSource()` returned the source of the level, which every game shared; since #209 the level holds data and the factory builds a source for each game (decision 47).
    `FitState.start()` still reads the whole source with `for...of`, and the source of the level stays as it was.
    The rollback of a turn is still the copy of the state (decision 21): a draw replaces the source only in the copy.
    The pieces that each game draws through `StartGame`, `ApplyMove` and `UndoMove` are the same as before, for every seed.
    `seed` of `SeededPieceSource` stayed a readable number until decision 48, and it is a private `Seed` now: `isSeededWith(seed)` tells whether the source draws from a seed (#234).
    View 4, and view 1 of [extensibility.md](extensibility.md).
52. **The rules of the game boundary and of a service of layer 1.**
    They come from the classes of 2026-11-13 and 2026-11-14, and the team took them on 2026-11-15.
    Since #501 they use the words of the game, not the words of Domain-Driven Design, and «value object» stays (option C of #497): each rule stays, and only its words changed.
    Since 2026-12-08 «value object» stays no more: no box of the views carries it (decision 73).
    Since #631 each rule gives its reason in design terms: a SOLID principle, the Facade of statement §3.3 or the dependency rule (proposal).
    #631 drops no rule and relaxes none, so rule R-game-boundary of `AGENTS.md` keeps its text.
    A boundary is a group of objects that code outside reaches only through one object, its root.
    The rules hold for every boundary of the app: the game of decision 26, the progress of decision 56, the counters of the achievements of decision 57 and any later one.
    Where the code of today does not follow a rule yet, the rule names the issue that changes the code.
    The decision that describes the code of today stays as it is until that issue lands.
    - **One unit of change.**
      A boundary is a group of objects with identity and immutable objects that changes as one unit.
      It is not a collection.
      After each operation on the boundary, all its invariants hold, and the boundary is also the limit of one transaction.
      Reason (SRP, Facade): one object, the root, guards the invariants, so each invariant has one place that checks it.
    - **Only the root is reachable.**
      Code outside the boundary talks only to the root, and the root is the Facade of its parts (statement §3.3).
      `GameEngine` is the root and the Facade of a game: code outside changes a game only through `start()`, `tryPlay()`, `undo()`, `redo()`, `replay()`, `goOnFrom()`, `pause()`, `resume()` and `takeEvents()` (decision 26 says when each one runs), and asks about a move with `accepts()` (#291) and `spacesClearedBy()` (#825), which change nothing.
      No public method returns a part with identity or another boundary: data leaves the boundary as summary data, never as a part.
      Reason (Facade, §3.3): a caller that reaches a part can change it with no check of the root.
      The check of the phase before a turn, an undo and a redo (decision 26) holds only while the root is the one way in.
    - **Global identity only in the root.**
      The root has identity, and its identity is unique in the whole system: the `MatchId` of the game.
      A part with identity has a local identity: its id has a meaning only inside its boundary.
      So `GameFactory` builds the `GameStateId` and the `BoardId` from the `MatchId`, and a timed variant factory builds the `LevelTimerId` from it (decisions 7, 26, 40 and 50).
      Reason (Facade): an id of a part that means something in the whole system lets code outside name that part and keep a reference past the root.
      With local ids, `GameFactory` is also the only class of layer 1 that takes a `MatchIdGenerator`.
    - **Objects with identity and immutable objects.**
      An object with identity compares with `equals()` by its id only, whatever its other fields hold.
      An immutable object has no identity: it compares with `equals()` by all its attributes, and it never changes, so each operation returns a new object.
      This is the rule of the class of 2026-11-09, and the code follows it.
      Reason (Facade): an immutable object never changes, so the root can hand it out, and no holder can change the inside of the boundary through it.
      An object with identity changes in place, so only its id still says which one it is: a state takes back a photo only when `isPhotoOf()` matches its `GameStateId` (decision 7).
    - **One repository per boundary.**
      Each boundary has its repository in the design, also when its implementation keeps the data in memory.
      The repository saves and gives back the whole root, and no part has a repository.
      The repository of the running game is `GameRepository` (decision 10).
      Reason (Facade, dependency rule): a repository of a part would be a second way in, past the root.
      The port belongs to layer 2, so a use case does not depend on where the root stays: `InMemoryGameRepository` and `LocalGameRepository` fit the same `GameRepository` port (DIP).
    - **One boundary per transaction.**
      One transaction changes one boundary.
      Another boundary takes the change later, so the design accepts eventual consistency between two boundaries.
      An operation that must change two boundaries at once shows a boundary in the wrong place.
      Reason (SRP): each root guards its own invariants and its repository saves only that root, so one save of two boundaries would need an owner of both sets of invariants.
      Where one step writes two of them, the order makes a failed second write lose nothing: `SavedGameScore` saves a left score in the progress before it removes the saved game, and `LocalProgressRepository.mergeAnonymousInto()` saves the merged progress before it removes the anonymous one.
      A change that travels by an event has no such order: when the save of the counters fails, the move stays and that count is lost (ACH-10).
    - **References by identity.**
      A boundary refers to another boundary only by the system id of its root, never by the object and never by a business key that can change.
      A boundary can keep a local view with only the data that it needs from another boundary.
      Reason (Facade, SRP): a kept object of another boundary is a way into it past its root, and it ties the load and the save of that boundary to the keeper.
      With an id, each boundary loads and saves alone.
      `GameId` is not such a reference: it names a variant of the catalogue (decision 30), and the catalogue is not a boundary.
      If the catalogue becomes a boundary, a reference to it uses a system id.
      `GameProgress` is the root of a boundary whose identity is the `GameId` of its game, and its `equals()` compares only that id.
      `GameId` is a business key, but the reason of the rule holds: the team fixes each `GameId` in the code, and no user changes it.
      Since an account owns progress (D27 in [REQUIREMENTS.md](../REQUIREMENTS.md)), a progress belongs to an owner in a game. #46 added no typed id for that identity: the identity stays the `GameId`, and the owner lives in the key of the repository (decision 66).
    - **Events, not questions.**
      A boundary never asks another boundary.
      It tells its changes through a game event: it only emits the event, to nobody in particular, and each listener reacts (Observer).
      `GameEngine` records its `GameEnded` event and tells nobody, and `ApplyMove` takes the event after the turn and delivers it to the publisher port (decisions 25, 26 and 29).
      Reason (dependency rule, OCP, Observer of §3.3): the root names no other boundary and no listener, and a new reaction is a new listener that changes no root.
    - **Small and cohesive.**
      An immutable object is never a root.
      Two concepts of the business never share one boundary.
      Cohesion decides the size of a boundary, not a count of classes.
      An object with identity becomes a boundary of its own only with a written reason.
      Reason (SRP): two concepts change for different reasons and at different moments, as one match and the progress of the player do (decision 26).
      An immutable object is never a root, because a repository saves a root and finds it again by its identity.
      A new boundary costs a repository and a save that can fail alone, so it needs its reason in writing.
      The game holds the parts of one match, and the history and the timer are optional parts that the variant factory gives (decision 3).
    - **The boundary in the diagram.**
      The class diagram shows the game boundary.
      The form of the line does not matter.
      Reason (Facade, §3.3): the Facade is a pattern of the delivery, so the diagram shows which class is the one way into the game.
      View 1 shows it with the filled diamond of `GameEngine` (decision 23), and the text of view 1 names `GameEngine` the Facade of a game.
      No box carries the role label of the Facade, by the rule on role labels (decision 23).
      Until #501, view 1 and the map of Part 1 drew a dark dashed frame around the game, and #501 removed that frame (option C of #497).
      The game boundary holds `GameEngine`, its `BoardState`, the `Board` of the state and the `LevelTimer` of a timed game.
      Each part with identity has a local id.
      View 1 shows the timer as a reference box, and the map gives the four classes a group of their own.
      In view 1 the root joins the state with a filled diamond and the timer with a use `timer 0..1`, because the factory creates the timer and the root only receives it (decision 23).
      The state keeps the board, not the root, so the Hexa Lines view joins `LinesState` to `Board` with a use `board 1`. `BoardState` declares no board member, so view 1 draws no `Board` box.
      The `GamePhase`, the optional `MoveHistory` and the two Strategies are parts of the game too (decision 26), and each one is a piece of a pattern: it stays in the frame of its pattern, and the root keeps it with a use.
    - **Services of layer 1.**
      A service of layer 1 is a business operation that belongs to no object with identity, no immutable object and no boundary.
      First give the responsibility to a boundary.
      The operation leaves the boundary only when the code must load other boundaries or create objects of another boundary.
      A service of layer 1 exposes one public method that validates or computes, and it can use private methods.
      It takes and returns domain objects.
      It keeps no state, and it guarantees a result, not an invariant.
      It receives the objects already loaded and never calls a repository.
      It never touches the infrastructure: a message to a player is the work of a use case.
      Its name and its method are verbs of the business, never a `Helper` or a `Manager`.
      It can work with another service of layer 1.
      It replaces no object with identity: the rules of each boundary stay inside the boundary.
      Reason (SRP, dependency rule): a rule that a root can guard stays with the data that it guards.
      One public method with a verb of the business gives a service one job that its name says, and a `Manager` or a `Helper` says none.
      A service keeps no state, so it holds no invariant that a root should hold.
      The repository ports belong to layer 2, so layer 1 cannot call them, and a service takes loaded objects of the domain.
      A use case is a service of layer 2, not a service of layer 1.
      A Strategy that the root holds is a piece of the game, not a service of layer 1 (decision 26).
      Since #564 layer 1 has one such service: `ChooseLevelCopies` in `src/domain/progress/` chooses the copy of each level (decision 68).
53. **The home screen and the game selector map (#169, proposal).**
    The home screen and the game selector map follow MVP ([layers.md](layers.md)).
    `HomePresenter` in `src/adapters/home-presenter.ts` is the presenter of both views, and it imports no React.
    It takes the ids of the registered games from `GameRegistry.gameIds()` and the texts of one language of the text catalog.
    `home()` returns a `HomeViewModel`, and `gameSelector()` returns a `GameSelectorViewModel` with one `GameChoice` for each registered game, in the order of the registry.
    Each view model holds plain texts only.
    The list of games is a query of the composition root, not a business operation, so the presenter takes it with no use case.
    Since #519 the presenter calls one use case, `LoadProgress`, through the `UseCase` port (decision 9).
    When the map opens, `onOpen()` calls it once for each registered game and keeps the `ProgressSummary` of each load that succeeds.
    The choice of a game whose summary has a high score carries the record text: the `map.highScore` text of the catalog and the score, which the presenter receives with `deliverTo()`.
    A failed load shows no record for its game, because the `LoggingAspect` of the root already logged the failure (decision 28).
    The map attaches as the `GameSelectorView` of the presenter with `attach(view)`, sees the map at once and again when the loads end, and detaches with `detach()`.
    `useGameSelector(figure)` in `src/infrastructure/ui/use-home-presenter.ts` keeps the presenter that the root builds in React state, and no other state (#411).
    The route gives the map a new key for each figure, so a new figure gets a new presenter.
    The game selector is a map screen on its own route after the home screen: `GameSelectorScreen` in `app/map.tsx` (S3-11 in #151, confirmed on 2026-12-12; C11 of §11 of [REQUIREMENTS.md](../REQUIREMENTS.md) records that the team counts it as that screen, #184 and #632).
    The settings stay on the home screen: the language is there since #163, and the board figure since #171.
    `HomePresenter` also takes the `TopologyId` of each figure of `CompositionRoot.figures()`, and `HomeViewModel` gains the label `figure` and one `FigureChoice` for each figure, in the order of the root.
    A `FigureChoice` holds the text of the `TopologyId` as `id` and the name of the figure from the catalog key `figure.<id>`.
    A presenter is an adapter of the edge, so it takes that text with `TopologyId.deliverTo()`, and a figure that the catalog does not name throws a `RangeError`.
    `FigureSelector` in `src/infrastructure/ui/figure-selector.tsx` shows the figures as a radio group on a wood sign, and the hexagon, the first figure, is chosen when the screen opens.
    The play button passes the text of the chosen figure to the map in the `figure` parameter of the route, and the map passes it on to the game route, so a link names its figure.
    `useRouteFigure()` reads that parameter: a route with no figure takes the hexagon, and a text that names no figure of the root goes back home.
    The map lists the games of the registry of its figure, and the map button of the game screen goes back to the map of that figure.
    The catalog keeps the texts of a game under `game.<id>.name` and `game.<id>.place`, where `<id>` is the text of its `GameId`.
    `GameId` keeps its text private (decision 30) and gives it to an adapter of the edge with `deliverTo()` (decision 57, #164).
    Since #635 the presenter takes that text as the id of the game, with `valueOf()` of `src/adapters/delivered.ts`, as it takes the text of a figure, and finds the texts of the game under `game.<id>.name` and `game.<id>.place`.
    No code reads a game id out of a key of the catalog: until #635 `namedIds()` read the ids out of the keys `game.<id>.name` with a regular expression and compared each one with the registered id.
    `TUTORIAL_STEP` stays: it takes the id that is already known and only compares it with the id in the key of a step.
    A registered game that the catalog does not name throws a `RangeError`, now with the text of `text()` for the missing key `game.<id>.name`.
    So a fifth variant adds one registry entry and its two texts in each language, and the presenter and the routes do not change.
    A tap on a world opens `app/game/[gameId].tsx` with the text of the id and of the figure, and that route shows `GameScreen` (decision 55).
    Since #173 a tap on Fit or Sort opens the level selector `app/levels/[gameId].tsx` instead (decision 63): the `GameKind` of `RegisteredGame` gives the route of the game, and `useGameRoutes(figure)` reads it (#808), so the map does not branch on the game id.
    Since #298 the stone of a world takes the colors of its game, not of its place in the list.
    Each entry of the registry declares them: `RegisteredGame.tone: WorldLook`, a required argument of `registered(gameId, factory, screen, tone, kind, parts?)`, so the type checker makes a fifth variant declare its colors in its one registry entry.
    Since #679 a `WorldLook` extends the two colors of `WorldTone` with the `landmark` of the world, a `LandmarkKind` (`'train'`, `'hive'`, `'towers'` or `'fountain'`), and an optional `nervousBelow`, the share of free spaces below which Hexi turns nervous.
    `registeredGames()` gives Lines, Fit, Sort and Merge the four colors of the prototype, `worldTone(0)` to `worldTone(3)`, and each one its landmark, on every figure.
    `useGameTones(figure)` in `src/infrastructure/ui/use-home-presenter.ts` reads the `WorldLook` of a `GameChoice` from the entry of its id in the registry of the figure, and the map passes the colors to the stone and the landmark to the world.
    So Hexa Sort and Hexa Merge keep their colors on the square and on the triangle, where Fit has no entry.
    The colors and the landmark stay in layer 4: `GameChoice`, `HomePresenter` and the domain hold no color and no landmark, and no code branches on the game id.
    `worldTone(position)` keeps its signature for the parts that name no game: the stones of the home screen, the Fit pieces and the Merge tiles.
    The side of a world on the path still follows its place in the list, so the path keeps its zig-zag when a figure has no entry for a game.
    The map of Part 4 and the notes of view 4.1 in [view-notes.md](view-notes.md#ad-1-presenter).
    Since #297 the decoration stones of the home screen, the stone of each world on the map and the glyph of each choice of `FigureSelector` take the shape of the figure (APP-FR-16, decision A of 2026-11-17).
    They read it by the path of the board (decision 17), as the map reads the colors of a game: the composition root keeps the `BoardFigure` of each figure that it offers, and `CompositionRoot.figureShape(figure: TopologyId, size: number): CellShape` gives `originShape(figure, size)` of `src/infrastructure/registered-games.ts`.
    That function asks the layout of the figure for the outline of the origin cell, the coordinate `createCoord([0, 0])`, with `cellBoxOf()`, and scales the box so that its longer side is `size`.
    A figure that the root does not offer throws a `RangeError`.
    `useFigureShapes()` in `src/infrastructure/ui/use-home-presenter.ts` gives the screens `(figure: string, size: number) => CellShape` over the root.
    `FigureOutline({ shape, layers, below?, testID? })` in `src/infrastructure/ui/figure-stone.tsx` draws the layers of that shape with `CellOutline`, and `FigureStone({ shape, colors, pressed? })` draws a shade, the stone and its light face on it.
    So the home screen, the map and the selector hold no `if`, `switch`, conditional expression or table lookup on the figure, and the selector lost its table of glyphs by figure id.
    A triangle points up at the origin.
    The stones stay hidden from the screen reader.
    `HexStone` stays for the achievements screen and the Merge controls, which name no figure.
    The notes of view 4.1 in [view-notes.md](view-notes.md#ad-1-presenter).
    Since #188 `HomeViewModel` also holds `achievements`, the label of a side button below the play button, from the catalog key `home.achievements`.
    The button opens the achievements screen, `app/achievements.tsx` (decision 60).
54. **The variants give their primitives classes of the game (#232).**
    The rule of the class of 2026-11-09 forbids a primitive in a public signature of the domain, except a `boolean`, and a written reason does not allow one (design decision of 2026-11-15).
    Each number that crossed a public signature of a variant is an immutable class now, with a private constructor, a factory method `of()` that refuses an invalid value with a `RangeError`, a private and `readonly` value, `equals()` and a frozen instance.
    No operation returns the value, and none of them has `deliverTo()`, because no adapter of the edge reads it yet.
    In Hexa Lines, `Streak`, `LineCount` and `CellCount` are the three counts of the last placement that `LinesState` keeps and that `LinesSnapshot` shows: the streak, the lines that the placement cleared (its combo) and the cells that it put on the board.
    Each one is a safe integer of 0 or more, and the public constructor of `LinesState` takes the three counts.
    `TrayPosition` is the tray index of a `PlacePiece`: it finds the piece in a tray (`pieceIn()`, `trayWithout()`) and builds the two messages that name the index (`missingPiece()`, `misfitAt()`).
    In Hexa Sort, `TileCount` is the height of a stack: `ColorStack.tileCount()` returns it, and `SortSnapshot.clearedTiles` holds one for each stack that the last turn cleared.
    Since #524 the goal run of the Sort rules is the class `GoalRun`, not a `TileCount`: a threshold is not a height, so it gives no points and no stack keeps it as its height.
    `GoalRun.of()` refuses a value below 1, `equals()` compares two goal runs, and `isReachedBy(run: TileCount)` tells if a top run reaches the goal; `SortRules` keeps `GOAL_RUN = GoalRun.of(10)`.
    `ColorStack.topRunReaches(goal: GoalRun)` asks the goal run, so `SortRules` compares no length (SOR-12).
    Since #629 `SortState.clearStack(at, goal: GoalRun)` asks the same method and throws a `RangeError` before any change when the top run does not reach `goal`. `SortRules` keeps the one `GOAL_RUN` and passes it, so the value has one home.
    In Hexa Merge, a draw is one number of the tile source, from 0 up to 1 with 1 left out. #232 made it the Merge class `Draw`, and #243 replaced that class with the engine `RandomDraw`, which `RandomSource.next()` gives, so one concept has one type (decision 48): `NewTile.of(place, tile)` takes it as the place, `pick(items)` picks the empty cell, and `Chance.hits(draw)` compares it with the chance.
    The chance of a 4 can be 1, and a draw is always below 1.
    The Merge `Draw` therefore compared as a `Chance` with `isBelow(chance)`.
    The engine `RandomDraw` cannot know a class of a variant, so since #243 `Chance.hits()` gives the chance of 1 a hit with no comparison and compares any other chance as a `RandomDraw` with `RandomDraw.isBelow()`.
    `Score.times(factor)` is gone.
    An object reads only the value of its own class, so a `Score` cannot read the number of a factor, and a factor cannot read the number of a `Score`.
    So each count of the game gives its own points as a `Score`, as `MergeTile.points()` does since #203: `CellCount.points()` gives `POINTS_PER_CELL` for each cell, `LineCount.bonus()` gives `POINTS_PER_LINE` for each line, and `TileCount.points()` gives `SORT_POINTS_PER_TILE` for each tile.
    The combo multiplier `lines + streak - 1` adds two counts.
    Until #427 `Streak.comboBonus(lines)` gave its length to `LineCount` as a count of the same kind, and `LineCount.comboBonus(streak)` gave the line bonus `lines + streak - 2` more times, so no class named the multiplier, and a streak was typed as a count of lines.
    Since #427 the class `ComboFactor` in `src/domain/variants/hexa-lines/combo-factor.ts` is the multiplier, with one private number of 0 or more.
    A clearing placement has a streak of 1 or more, so its factor is 1 or more.
    Only a photo that no game makes, one line with a streak of 0, gives 0, and, since #634, `LineCount.comboBonus()` refuses it with a `RangeError` of its own that names the factor, in place of the negative `Score` that made `Score.of()` throw. No move through `ApplyMove` reaches that branch, so it has no test case (rule R-rule-tests).
    `Streak.comboFactor(lines)` builds it from the lines: `LineCount.comboFactor()` gives the factor of the combo in a streak of 1, the count of lines, `ComboFactor.of(streak)` is the factor of one line in the streak, and `inStreak()` joins the two into `lines + streak - 1`.
    Each count gives its number only to the factory of `ComboFactor`, as `Radius.measures()` gives its number to `Distance.of()`.
    `LineCount.comboBonus(factor)` applies it: `ComboFactor.extraOn(bonus)` adds the line bonus `factor - 1` more times, because a `Score` has no product with a number.
    `ComboMultiplierDecorator` adds that bonus to the base score for a placement that clears a line.
    It reads no member of `LinesScoring`, so it keeps no field of its own, and since #427 it binds no inner type: it extends `ScoringDecorator<LinesState<TCoord>>` with the default `IScoringPolicy`.
    `LinesScoring.lineBonus()` is private, because only `score()` reads it.
    The points per unit stay private to the file of their count, because a count multiplies them.
    `TRAY_SIZE`, `GOAL_RUN`, `START_TILES` and `MERGE_UNDO_LIMIT` stay private to the one file that reads them, and `FIT_POINTS_PER_TURN` is a `Score`.
    Every result of a game stays the same: the photos keep their fields, and only the type of a field changes, so #245 closes them later.
    The 17 entries of #232 left the baseline list of the gate, and the table «Primitive types» of [generic-engine.md](generic-engine.md) lost the row of `Score.times`.
    Views 1, 4 and 5 drop `times()`, and the Lines, Sort and Merge views draw the six classes.
    Since #243 the Merge view draws the engine `RandomDraw` in place of `Draw`.
55. **The game screen (#170, proposal).**
    The game screen follows MVP ([layers.md](layers.md)), as the home screen does (decision 53).
    `GamePresenter<TCell, TCoord, TMove, TView, TCellView, TPayloadView, TIntent>` in `src/adapters/game-presenter.ts` imports no React and names no variant.
    It keeps `StartGame` and `ApplyMove` behind the `UseCase` input port (decision 9), the `StateMapper` of the game (decision 14) and the texts of one language of the catalog (APP-FR-11).
    `onStart(levelId?)` opens a game, `onMove(intent)` plays one move, and `viewModel()` gives the last `GameViewModel`.
    Since #172 `onStart()` takes the optional `LevelId` of the chosen level and passes it in `StartGameRequest`.
    It never reads the id, and a game with no levels starts with none (decision 59, flow 3).
    So the presenter imports one more value of the engine, `LevelId`.
    Since #405 the presenter also keeps the `MoveMapper` of the game (decision 14): `onMove(intent)` takes the plain intent of the move controls, asks the mapper for the domain move and gives that move to `ApplyMove`.
    The generic interface of `src/adapters/move-mapper.ts` names no variant either.
    It reads only the plain `MoveResult` (decision 29) and never calls a method of `Board` or of a photo (#234).
    It asks the `Score` for its number with `deliverTo()`, because a presenter is an adapter of the edge, and it compares the `Outcome` with `equals()` to find its text.
    The presenter gives each view model to its view: `GameStage` attaches as a `GameView` with `attach(view)`, sees the current view model at once and each later one, and detaches with `detach()`.
    A failed `Result` never throws (decision 28): the presenter keeps the last board and puts the text of the failure in `GameViewModel.error`.
    A rejected move has its own text, so do `nothing-to-undo` and `nothing-to-redo` (#178) , `level-locked` (#397) and `level-not-found` (#706), every other failure has one general text, and the next success clears it.
    `GameViewModel` holds the label of the back button, the accessible name of the board, the pairs of `cells`, the score label and its number, the text of the outcome, the optional error, the optional payload view and, since #529, the optional request to sign in, `signIn`.
    Since #178 the presenter also keeps `UndoMove` and `RedoMove` behind the `UseCase` port: `onUndo()` and `onRedo()` call them, and the view model of a variant with undo holds `undo` and `redo`, each with the label of the catalog and `enabled`, from `MoveResult.hasUndo`, `canUndo` and `canRedo`.
    A variant with no undo has neither.
    An undo or a redo that finds no move left, after a quick second tap, has its own text, so the screen does not show the general error.
    Since #175 `GameViewModel.time` holds the time of play of a timed game in minutes and seconds, such as `1:05`, with its label: the presenter reads `MoveResult.elapsedMs`, which `moveResultOf()` takes from `GameEngine.elapsedTime()` of the root, so the screen reads no clock and never sees the `LevelTimer`.
    Since #685 the presenter also keeps `ReadPlayTime` behind the `UseCase` port: `GameStage` calls `onTick()` each second while a timed game is in play, and the presenter gives `time` the answer of the use case, which reads `GameEngine.elapsedTime()`, so the time goes up between two moves and the screen still reads no clock.
    The pause sign, the end of the game, the loss of the focus and the app in the background stop the ticks.
    When the app leaves the foreground, `GameStage` also calls `onPause()`, the path of the pause button, so the level clock stops (TIM-04) and the player comes back to the pause sign.
    An untimed game has no `time`.
    Since #295 the presenter also keeps `PauseGame` and `ResumeGame` behind the `UseCase` port, in `PauseUseCases`: while a game of its screen is in play, the view model holds `pause`, the label of the pause button, and `onPause()` opens `pauseSign` after a successful `PauseGame`.
    `onResume()` calls `ResumeGame` and closes the sign, `onRestart()` starts a new game of the opened level as «new game» does, and «exit» is the map button, so the screen keeps the saved game when it closes.
    While the sign is open, `onMove()`, `onUndo()` and `onRedo()` do nothing, because a key of the web can still send a move; the engine refuses it too (GEN-09).
    A failed pause or resume shows the general text and keeps the sign as it was.
    `GameStage` in `src/infrastructure/ui/game-stage.tsx` is the view.
    It keeps the presenter, the cell renderer, the move controls and the figure layout that it receives as props, starts the game when it opens, and shows `BoardView`, the score, the time of a timed game, the outcome and the move controls of the game with the scene, the wood signs and the buttons of the home screen.
    `fittedCellSize()` in `src/adapters/board/board-fit.ts` gives the widest cell, up to 48 points, at which the board fits the width of the screen: it reads only the layout, so it fits every figure.
    The route `app/game/[gameId].tsx` finds the game of its id among the games of the figure of the route (#171), keeps the session of the game on that figure with `useGameSession()` of `src/infrastructure/ui/game-session.ts`, whose presenter and screen parts the composition root builds (decision 18, #411), and renders `GameStage`.
    The route itself is `GameScreen`.
    An id that names no game of the figure goes back to the map of the figure.
    Since #175 the stage renders the `MoveControls` of the game from its registry entry (decision 14) and gives them `play(intent)`, which calls `onMove()`.
    Since #178 it also gives them `undo()` and `redo()`, which call `onUndo()` and `onRedo()`, so the undo path of the stage and of the presenter names no variant.
    The controls of each game choose which buttons they show: `FitControls` show both, `MergeControls` show the undo only since #179, because Merge never redoes (decision 4), and `LinesControls` and `SortControls` show none, because Lines and Sort have no undo (APP-FR-08).
    `FitControls` play Hexa Fit, `LinesControls` play Hexa Lines (#174) and `SortControls` play Hexa Sort (#176).
    `MergeControls` play Hexa Merge since #177 (decision 14).
    Since #173 the route also reads the optional `levelId` parameter that the level selector passes, and `GameStage` takes it as an optional `LevelId` prop and passes it to `onStart(levelId)`, so the game starts at the chosen level (decision 63).
    A route with no level id starts the game with none.
    Views 4.1 and the class views of flows 1, 3 and 4.
56. **The local progress of a game is one `GameProgress` (#156, S3-04).**
    S3-04 of #151, confirmed on 2026-12-12, keeps the local progress of one game as one object with the high score and the list of per-level results, the shape of DS-5 and DS-12, so a later sync maps it one to one.
    `GameProgress` in `src/domain/progress/game-progress.ts` is that object.
    It has identity, and it is the root of a boundary of its own, because `ProgressRepository` saves it whole and an immutable object is never a root (decision 52).
    Its identity is its `GameId`: the device keeps one progress per game, and two progresses of one game are equal whatever they keep.
    Its three fields are private: the game id, the high score as a `ProgressRecord` [0..1] and the best `ProgressRecord` of each level, one per level in the order of the first result.
    `start(gameId)` gives a progress with no high score and no level result.
    `recordScore(record)` and `recordLevel(record)` change it in place, and each one keeps the new record only when `record.improves(stored)` says so, so a tie and a worse result keep the stored record (DS-4, DS-12).
    `recordLevel()` finds the record of the same level with `isForSameLevelAs()`.
    Since #372 the progress takes only the records of its own game (APP-FR-09): `recordScore()` and `recordLevel()` ask `record.isOfGame(gameId)` first, and a record of another game throws a `RangeError` and leaves the progress as it was.
    A record with no level id, as in Lines and Merge, has a game too, so both operations check it.
    `ProgressRecord` keeps its `GameId` private and has no getter of it: the record answers the query, and the progress asks it.
    The rule lives in the root, so each use case that records gets it: `SaveProgress` turns the error into a `save-failed` failure, so the repository saves nothing (decision 28), and the use cases of #180 and #46 need no check of their own.
    The check is the same for every game, so it is no branch on the game id (APP-NFR-08).
    Since #522 `recordScore()` also refuses a record with a level id, and `recordLevel()` a record with no level id or no stars, with a `RangeError` that leaves the progress as it was.
    The progress asks the record with `hasLevelId()` and `isLevelResult()`.
    A saved entry that breaks one of these two rules makes the load fail, and the repository does not write over the saved text (decision 57).
    #46 kept this check on the game id: the owner is not a part of the progress, and it lives in the key of the repository (decision 66).
    `keeps(record)` tells whether the progress keeps a record as its high score or as the result of its level.
    Since #574 `withTimedResultsOnly()` gives a new progress of the same game with the same high score and only the level results that hold a time, and `SyncProgress` sends it (decision 66).
    It gives no record and no list, and the progress that it reads does not change.
    Since #168 `starsOf(levelId: LevelId): Stars | undefined` gives the stars of the best result of a level, or `undefined` when the progress keeps no result of it.
    It asks each level record with `ProgressRecord.starsOf(levelId)`, which gives the stars only for the level of the record, and `ListLevels` asks it (decision 58).
    Since #519 `bestScore(): Score | undefined` gives the score of the high score, or `undefined` when the progress keeps no high score.
    It asks the high-score record with `ProgressRecord.scoreOfPlay(): Score`, and `LoadProgress` asks it (decision 57).
    `IProgressModel` is the Strategy that turns a result into progress: `record(result, progress)` records the `GameResult` in the `GameProgress` of its game in place, as `BaseGameRules.apply()` changes a state in place.
    Since #294 `recordScore()` and `recordLevel()` answer whether the record is a new record, and `record()` passes that answer on: a high score is new when its score is higher than the stored one, or above 0 when the progress has none, because the score sign shows a best of 0 then (#678); a level result is new when it is the first result of its level or improves the stored one. `mergeWith()` and `withTimedResultsOnly()` ignore the answer. `SaveProgress` answers it as `SavedProgress.newRecord`, so its answer is no longer empty, and `FinishGame` passes it on as `FinishedGame.newRecord` for the result sign. The images of view 3.3 and flow 2 draw the new answer: `SaveProgress` answers `Result<SavedProgress>`, and the three record operations return `boolean`.
    `HighScoreProgress` records the score of a game with no levels with `recordScore()`, and `LevelProgress` records the result of a level, with the stars of the star rule of its level (`IStarsByMoves` or `IStarsByMovesAndTime`, #424), with `recordLevel()`.
    No model reads a field of `GameResult` or `ProgressRecord`, and no model compares a number: the immutable objects answer.
    `ProgressRepository`, `SaveProgress` and `LocalProgressRepository` exist since #164 (decision 57).
    D27 in [REQUIREMENTS.md](../REQUIREMENTS.md) (#325) puts the user in the local key, so the device keeps one progress per game and user, and the progress played without an account merges into the first account that signs in with the rule of DS-12 inside `GameProgress`. #45 keeps the user id of the account in the `Session` (decision 65), and #46 builds the key and the merge.
    View 4 and view 3.3.
57. **The repository of the progress and its saved shape (#164).**
    `ProgressRepository` in `src/application/ports/progress-repository.ts` is the output port and the repository of the progress boundary of decision 56.
    It has `owner()`, `load(owner, gameId)` and `update(owner, gameId, change)` (decision 66).
    `load()` gives back the whole root of the owner, or `undefined` when the game has no saved progress, and `update()` loads or starts the progress, gives it to `change` and saves it.
    `SaveProgress` in `src/application/progress/save-progress.ts` implements `UseCase<GameResult, void>`.
    It reads the owner once with `owner()` and calls `update()`: the repository loads the progress of the game, or starts one with `GameProgress.start()`, the `IProgressModel` of the played copy records the result in it, and the repository saves it.
    It changes one boundary, the progress (decision 52).
    A `GameResult` keeps its game id private, so `SaveProgress` takes the `GameId` of its game in its constructor, as `GameFactory` takes the id of its game (decision 40).
    Since #523 it takes the model from the played copy of the running game, through the `PlayedCopies` port (decision 61).
    Since #619 `saveFor(owner, result)` saves in the progress of an owner that the caller read already, and `SaveOwnedProgress` implements `UseCase<OwnedResult, SavedProgress>` over it: `SavedGameScore` reads the owner once per step and gives it to the save of a left score, so the record and the progress that gets its score belong to one owner.
    Its response is empty: `record()` returns nothing, so the use case has no record to return.
    `LoadProgress` in `src/application/progress/load-progress.ts` gives the read of the saved progress back (S3-16 of #151, #181): it implements `UseCase<LoadProgressRequest, ProgressSummary | undefined>`, its request names the `GameId` of the game, as the request of `ListLevels` does (#410), it takes the `ProgressRepository` port in its constructor, and `execute({ gameId })` returns the `ProgressSummary` of the saved progress, or `undefined` when the game has none; it starts no progress.
    `ProgressSummary` in `src/application/progress/progress-summary.ts` is the plain read record of one game (#519), in the form of `LevelSummary` (decision 58).
    Its optional `highScore: Score` exists only when the progress keeps a high score, and `GameProgress.bestScore()` gives it.
    So layers 3 and 4 hold no object that can change the progress (decision 29), and `HomePresenter` receives the number of the score with `deliverTo()`.
    Since #529 the score of the summary is the higher of the high score of the progress and of each pending score of the saved games of the owner and the game, which the optional port `PendingScores` gives (SAV-06).
    So a game with only a game in progress has a summary too. A failed read of the saved games adds no score and gives no failure, and `LoadProgress` writes nothing.
    A port or a model that throws in `SaveProgress` gives the failure `save-failed`, and a port that throws in `LoadProgress` gives the failure `load-failed` (decision 62).
    `LocalProgressRepository` in `src/adapters/local-progress-repository.ts` implements the port over `KeyValueStore`.
    It keeps one JSON text per game under the key `progress:<game id>`, for example `{"version":1,"levels":[{"score":0,"levelId":"fit-01","stars":2,"moves":12,"elapsedMs":3000}]}` for Hexa Fit and `{"version":1,"highScore":{"score":36},"levels":[]}` for Hexa Lines.
    The JSON holds plain numbers and texts, and a missing value has no field.
    A level record keeps its score too, so each loaded object equals the saved one.
    The key names the game, so a record saves no game id.
    The adapter reads each value with `deliverTo(receiver)` (rule R-no-delivery-call) and never asks a domain object for its text: `GameProgress.deliverTo(receiver: GameProgressReceiver): void` gives the game id, the high score [0..1] and the level records in a new list, `ProgressRecord.deliverTo(receiver: ProgressRecordReceiver): void` gives its six immutable objects, `GameId.deliverTo(receiver: ValueReceiver<string>): void` gives the text of the key, and each other immutable class gives its value.
    No domain or application code calls them.
    On a load, each factory method checks its value again, and the adapter builds the progress again with `start()`, `recordScore()` and `recordLevel()`, so the progress keeps its rules: a saved list with two results of one level keeps the best one.
    A saved text that is not JSON throws a `SyntaxError`.
    Another `version`, a part of the wrong type and a value that its class refuses throw a `RangeError`, and `SaveProgress` then writes nothing over the saved progress.
    The repository owner confirmed the saved shape and its `version` field on 2026-12-12, with S3-04 of #151.
    The composition root builds one `SaveProgress` per game and figure (#523), `FinishGame` calls it (#180, #518), and the root builds one `LoadProgress` over its one `LocalProgressRepository`, which `loadProgress()` gives and `HomePresenter` calls (decision 18, #410, #519).
    D27 in [REQUIREMENTS.md](../REQUIREMENTS.md) (#325) keeps `SaveProgress` on the local repository with no session, gives the path to the backend to `SyncProgress` and its gateway port in place of the planned `ApiProgressRepository`, and adds the user to the key `progress:<game id>`. #45 and #46 change the code: since #46 the port has `owner()`, `load(owner, gameId)` and `update(owner, gameId, change)`, and `save()` is gone (decision 66).
    Since #363 (part 3 of #277) the counters of the achievements have a repository of their own.
    `AchievementCounters` in `src/domain/achievements/achievement-counters.ts` has identity and is the root of a boundary of its own, with the `GameId` of its game as identity.
    It keeps two `AchievementCount` values: `best`, the highest count of one move, which `recordBest(count)` keeps only when the count is above it, and `total`, which `addToTotal(count)` adds to.
    `bestReaches(count)` and `totalReaches(count)` answer a goal, and `deliverTo(receiver: AchievementCountersReceiver): void` gives the game id and the two counts to a repository of the edge.
    `AchievementCount` is an immutable class: a safe integer of 0 or more, with `of()`, `equals()`, `isAtLeast()`, `plus()` and `deliverTo()`.
    The engine names no variant, so the counts say nothing of what they count.
    Since #406 each event of a variant records its own count through `CountsForAchievements` (decision 60): `LinesCleared` keeps its lines and `TileMerged` its tile as a best count, and each `StackCleared`, one goal of Hexa Sort, adds one to the total.
    Since #557 the use case `CountMoveEvent` in `src/application/achievements/count-move-event.ts` loads the counters of the game of one event, or starts them with `AchievementCounters.start()`, lets the event record its count and saves them.
    Since #467 it reads the owner of the progress once, through `ProgressRepository.owner()` as `ListAchievements` does, and loads and saves the counters of that owner (ACH-11, decision 66).
    `AchievementCounterListener` of layer 3 only calls it: the listener loads and saves no domain object.
    `AchievementCounterRepository` in `src/application/ports/achievement-counter-repository.ts` is its port, with `load(owner, gameId)` and `save(owner, counters)` since #467.
    `LocalAchievementCounterRepository` implements it over the same `KeyValueStore`, under its own key `achievement-counters:<user id>:<game id>` for a user and `achievement-counters:<game id>` for the anonymous owner (decision 66), for example `{"version":1,"best":3,"total":0}`.
    It shares the JSON helpers of `src/adapters/saved-json.ts` with `LocalProgressRepository`, so both read and check a saved text the same way: another `version`, a part of the wrong type and a count that `AchievementCount.of()` refuses throw a `RangeError`, a text that is not JSON throws a `SyntaxError`, and a load never writes, so the store keeps the old text.
    The counters do not go into the saved progress: the shape of `progress:<game id>` and its `version` 1 do not change, one repository serves one boundary (decision 52), and the writer of the counters and `SaveProgress` never write the same saved text.
    The listener runs after each move and the bus waits for nothing, so the listener queues each call of the use case after the call before it, and `saved()` waits for the queue.
    A failed save writes nothing, and the saves after it still run.
    A failed save gives a `save-failed` `Result` whose `UseCaseError` keeps the thrown value as its `cause`, and the `LoggingAspect` of `CountMoveEvent` writes one `"failure"` entry at once (#384, #557, decision 37).
    The listener keeps no list of failures, `saved()` never throws, and a logger that throws stops no save, because `LoggingAspect` drops that failure.
    With the store of its drivers, the composition root builds one `LocalAchievementCounterRepository` and gives it, with its one `LocalProgressRepository`, to `CountMoveEvent`, which it wraps through `decorate()` and gives to the listener (#557), and, since #364, to `ListAchievements` (decision 60).
    A root with no store subscribes no counter listener.
    Views 3.3, 4 and 4.2 and flow 2.
58. **The list of levels: `LevelRepository`, `BundledLevelRepository` and `ListLevels` (#168, proposal).**
    `LevelRepository` in `src/application/ports/level-repository.ts` is the output port of the levels.
    `list(gameId: GameId): Promise<LevelDefinition[]>` gives the definition of each level of one game in a new list, in no fixed order, and an empty list for a game with no levels.
    A level is data of the catalogue that the player never changes, so the port only reads.
    The catalogue is not a boundary (decision 52), and the port keeps the name that the views gave it since decision 22.
    `BundledLevelRepository` in `src/adapters/bundled-level-repository.ts` implements it over the level files of `src/adapters/levels/<game>/` (A6).
    It imports each file as a JSON module: TypeScript reads it through `resolveJsonModule` of the Expo base configuration, Metro bundles it and Jest loads it.
    So the device needs no file system, and rule `adapters-imports-only-inner-layers` holds, because the files live in layer 3.
    The adapter gives the files whose `gameId` names the game, each one through `levelDefinitionOf()` (#525), and `GameId.of()` checks the `gameId`.
    A new level file adds one import, and the test of the adapter reads the folders, so a file that the list misses fails it.
    The constructor takes other files for a test, for example a square level.
    Since #48 `ApiLevelRepository` implements it over the levels of the backend, and `CombinedLevelRepository` joins the two: the domain service `ChooseLevelCopies` applies the rule of DS-11 (decision 68).
    `ListLevels` in `src/application/levels/list-levels.ts` implements `UseCase<ListLevelsRequest, LevelList>` (`LevelSummary[]` until #307).
    `ListLevelsRequest` holds the `GameId` of the game and the chosen figure as a `TopologyId`: the level selector of #173 passes the `TopologyId` of the `BoardFigure` that the player chose (#171).
    The use case loads the definitions and the progress of the game, asks `LevelStatus.ofFigure()` for the levels of the chosen figure with their status, and gives one `LevelSummary` per level.
    `ofFigure()` keeps the levels that answer `isPlayedOn(figure)` (S3-08), orders them with `comesBefore()` and asks the private `ofEach()` for the status of each level (#326, #524).
    Since #524 the filter and the order live in layer 1, next to the rule of the status (LVL-04), and `StartGame` reads the same list since #397 (decision 59), so no use case holds a copy of the filter, the order or the rule.
    A level is completed when `GameProgress.starsOf()` gives its stars, zero stars included (decision 56): the progress keeps a result of a level only for a won level, because the victory screen saves it (flow 2).
    The first level of the list is open, the level after a completed level is open, and every other level is locked (S3-12, option A).
    So a win with zero stars opens the next level, as D22 allows.
    The order counts only the levels of the chosen figure, so a level of another figure never locks a level of this figure.
    A figure with no level gives an empty list, the answer of S3-08.
    Sort follows the same filter, because `SortLevelBuilder` also refuses a level of another family (decision 15).
    Since #354 the square and the triangle each have 3 bundled Fit levels and 3 bundled Sort levels in the same folders.
    Their ids name the figure, such as `fit-square-01` and `sort-triangle-01`, and each figure numbers its levels from 1, so a new level of one figure changes no id of another figure: an id is the key of a saved result (decision 57).
    A game with no saved progress has no completed level.
    A port that throws gives the failure `list-failed`.
    `LevelSummary` in `src/application/levels/level-summary.ts` is the plain response model of the use case, in the form of `MoveResult` (decision 29): `levelId: LevelId`, `status: LevelStatus` and, only for a completed level, `stars: Stars`.
    Since #576 it also holds `offersLeaderboard: boolean`, row LEA-05 of section 12 of [REQUIREMENTS.md](../REQUIREMENTS.md): `ListLevels` sets it only for a completed level, also for a level won with zero stars, because the use case already knows the status of each level.
    It carries the immutable objects, and a presenter receives their values with `deliverTo()`.
    `LevelStatus` has a closed set of three instances, `completed`, `open` and `locked`, in the form of decision 45: a private constructor that refuses every call after the last instance, one frozen instance per value and `equals()` by name.
    It has no `of()` and no `deliverTo()`, because no file names a status and no reader needs its text yet.
    Since #326 it lives in layer 1, in `src/domain/progress/level-status.ts`, with the one rule of a won, open and locked level: `LevelStatus.ofEach(levels: readonly LevelDefinition[], progress: GameProgress | undefined)` gives each level with its status, in the order of the caller.
    A level is won when the progress keeps its stars, the first level is open, the level after a won level is open, and every other level is locked.
    `ofEach()` reads no figure and keeps the order of its caller. Since #524 it is private, so no caller outside `LevelStatus` gets `open` or `locked` without the filter and the order of a figure.
    The order changes only `open` and `locked`.
    Since #524 `LevelStatus.ofFigure(levels, figure, progress)` keeps the levels of one figure, orders them by the `order` of their files and asks `ofEach()` for their status (LVL-04).
    `ListLevels` and `StartGame` call `ofFigure()`.
    The goals of the levels call `LevelStatus.completedOf(levels, progress)`, which gives the completed levels of every figure in the order of the caller, because completion reads no order (#524).
    None of them holds a copy of the rule.
    The goals of the counters of #364 read no level (decision 60).
    `LevelSummary` stays in layer 2 as the plain response model.
    Since #173 the composition root builds `ListLevels` once, and the level selector calls it through `listLevels()` (decision 63).
    Since #172 the port also had `levelOf(gameId: GameId, levelId: LevelId)`, which gave the definition of one level of a game, or `undefined`.
    Until #523 `LevelGameFactories` asked it when a game started. Since #523 `StartGame` takes the chosen copy from `list()` (decision 59), and no code of `src/` or `app/` called it after that.
    #628 removed it from the port and from its three adapters, so the port holds `list()` and `unavailable()`. A test that needs one level reads `list()` and picks it by its level id.
    Since #307 the port also has `unavailable(gameId: GameId): Promise<LevelId[]>`, and `LevelList` in `src/application/levels/level-summary.ts`, the response of `ListLevels`, holds the summaries of the figure in `levels` and the unavailable levels of the game in `unavailable` (decision 68). Since #679 it also holds `stars`, the sum of the stars of those levels, and `completed`, the count of the completed levels.
    The repository owner confirmed S3-12, S3-08 and S3-04 of #151 on 2026-12-12.
    Views 4, 5 and 3.3 and the map of Part 3.
59. **A level starts from its `levelId`: the `GameFactories` port and `LevelGameFactories` (#172).**
    S3-13 of #151 picks option D.
    `StartGameRequest` in `src/application/game/start-game.ts` has one optional member, `levelId: LevelId`: a game with levels names the chosen level, and a game with no levels, such as Hexa Lines and Hexa Merge, starts with none.
    `GameFactories<TCell, TCoord, TMove, TState>` in `src/application/ports/game-factories.ts` is an output port of layer 2.
    `factoryFor(level?: LevelDefinition): GameFactory<TCell, TCoord, TMove, TState>` gives the factory of a whole game (decision 40) for the given copy of a level, and with no level the factory of the game that the composition root registered.
    Until #523 it took the `LevelId` and read the level from the repository.
    `StartGame` takes the port in its constructor in place of a `GameFactory`: it gives the port the chosen copy of the level of the request, then asks that factory for the started game and for the progress model of the play, and keeps both with that copy in `GameRepository` (decision 61).
    So the use case keeps the choice of the level, and no file of `src/application/` names a variant (decision 31).
    A port that rejects the level gives `start-failed`, and the repository keeps its old game.
    Since #397 `StartGame` refuses a locked level, so a link or a deep link cannot skip the progression of APP-FR-02: every caller passes through the use case, and the route has no check of its own.
    It also takes the `LevelRepository` port, the `ProgressRepository` port, the `GameId` of its game and its figure as a `TopologyId` in its constructor.
    Since #530 it also takes a `RandomSource` and gives `createGame(draw)` its next draw (decision 25).
    The root builds one `StartGame` per game and figure, so the request keeps one member, and `GamePresenter` and `GameStage` do not change.
    For a request with a level id, it lists the levels of the game once, loads the saved progress and asks `LevelStatus.ofFigure()` for the levels of its figure with their status, the list of `ListLevels` (decision 58, #524).
    The lock check and the factory take the chosen copy from that one list, so a newer copy that arrives during a start changes nothing in that start, and the next start uses it (STA-06, #523).
    A locked level gives the failure `level-locked`, and the repository keeps its old game.
    A completed level and an open level start, as on the level selector (decision 63).
    A level that the list of the figure does not hold passes the lock check. A level id that the list of the game does not hold gives `level-not-found` (#706), and `StartGame` throws nothing to reach it. A level of another figure fails in its level builder and gives `start-failed`.
    A root with no store gives `StartGame` no progress repository: the game has no saved progress, so only the first level of each figure is open.
    A port that throws during the check gives `start-failed`.
    A request with no level id reads no level and no progress.
    `LevelGameFactories` in `src/adapters/level-game-factories.ts` implements the port in layer 3.
    It takes the `GameId` of the game, the registered variant factory, the one `MatchIdGenerator` of the root and an optional `LevelVariant`, and it builds the `GameFactory` of the registered variant factory once.
    `LevelVariant` lives in `src/domain/engine/factory/level-variant.ts`, because it names only domain types (#407).
    It reads no level: `StartGame` gives it the definition (#523).
    Its `LevelVariant` turns the definition into a variant factory: `factoryOf(definition)` creates the level builder of the variant, gives it with the section reader of the variant to `LevelDefinition.buildWith()`, the Director of decision 15, and creates the variant factory of the built level.
    Then `LevelGameFactories` creates a `GameFactory` over that variant factory with the same id generator.
    A game with no `LevelVariant` has no levels.
    A game with no `LevelVariant` throws a `RangeError` for a level, with the level id as its `cause`. `StartGame` throws the same error for a level id that its list does not hold, and a level of another figure fails in its level builder (S3-08).
    Since #407 (option D, decided on 2026-11-26) each variant folder holds its own level function: `fitLevelVariant(geometry, clock, reader)` in `src/domain/variants/hexa-fit/fit-level-variant.ts` and `sortLevelVariant(geometry, clock, reader)` in `src/domain/variants/hexa-sort/sort-level-variant.ts`.
    Since #525 `reader` is the `ILevelReader` of the level builder, and `registered-games.ts` passes the section reader of layer 3.
    Each one pairs the level builder of its variant with its variant factory, so `IVariantFactory` does not change.
    A variant folder already holds its factory and its level builder, and the level function changes for the same reasons (Common Closure Principle, Martin, Clean Architecture, ch. 13).
    The function names only domain types, so it belongs in layer 1.
    `LevelGameFactories` stays in layer 3 as the adapter of the `GameFactories` port, because it implements that port of layer 2.
    It names no variant, and rule `level-game-factories-no-variants` of `.dependency-cruiser.cjs` keeps it so.
    `registered-games.ts` only picks the function of each game.
    The body of #407 proposed the two functions in `registered-games.ts`, which gives layer 4 one more piece of variant knowledge, and its alternative kept one file of layer 3 with two reasons to change.
    The composition root builds one level repository, and one `StartGame` for each game and figure with its aspects, over that repository and one `LevelGameFactories`.
    `registered()` takes the `LevelVariant` of Fit and Sort next to their variant factory, so `FactoryUse.use()` gets both with one state type.
    A start with no level id keeps the first-content level of Fit and Sort that the registry holds.
    Since #173 the level selector passes a level id, and a game route with no level id still starts that level (decision 63).
    Since #531 `ContinueSavedGame` also gives `factoryFor()` the level copy of its saved record, so a continued level reads no level repository and passes no lock check (SAV-12).
    `LevelDefinition.deliverTo(receiver)` gives the edge the five parts of `of()`, and the section gives the edge a new copy of its data, so the edge saves the whole copy and builds it again (proposal).
    The rejected option: save the level id and the version, and read the level again. A newer copy, or a level that no source gives, then changes or loses the level that the player was playing.
    `GamePresenter.onStart(levelId?)` passes the id on and never reads it (decision 55).
    Options A to C of S3-13 stay out: A adds a method to `IVariantFactory`, B builds a new `StartGame` in the composition root for each level, and C builds it in a class of layer 3 that must wrap it in the aspects outside the root.
    The repository owner confirmed S3-13 of #151 on 2026-12-12.
    Views 3.2, 3.3, 4.1 and 4.4, the maps of Parts 3 and 4, and flow 3.
60. **The achievements screen: `ListAchievements` and its goals (#188, proposal).**
    The team prototype names the achievements, and #188 lists seven of them: clear 3 lines at once, reach 256 and reach 2048 in Hexa Merge, win 3 levels of Hexa Fit and of Hexa Sort, win every Hexa Fit level, and complete 10 goals in Hexa Sort.
    No requirement of `docs/REQUIREMENTS.md` asked for them until #467 added APP-FR-17, a derived requirement that a person of the team confirms after the merge.
    `ListAchievements` in `src/application/achievements/list-achievements.ts` implements `UseCase<ListAchievementsRequest, AchievementSummary[]>`.
    Its request has no member, and it gives one `AchievementSummary` per achievement, in the order of its list: the `id` of the achievement and `completed: boolean`.
    `Achievement` in `src/application/achievements/achievement.ts` is plain data: an `id` and an optional `AchievementGoal`.
    The id of an `Achievement` and of an `AchievementSummary` is text, while a level has a `LevelId`.
    A `LevelId` is a typed id of the domain: the progress keeps results under it, and rules of layer 1 compare it.
    No domain class and no goal takes an achievement id: it only names the achievement for the edge, where `AchievementsPresenter` finds its name under `achievement.<id>` in the text catalog.
    Since #326 `AchievementGoal`, `LevelsWon` and `EveryLevelWon` live in layer 1, in `src/domain/achievements/achievement-goal.ts`, and import nothing from layer 2: a goal such as «win 3 levels of Hexa Fit» holds on paper, with no software, and a domain object calls no repository (decision of the product owner of 2026-11-23).
    `AchievementGoal` is a Strategy with two queries.
    `gameId(): GameId` names the game whose data the goal reads, an identity query in the form of `LevelDefinition.levelId()`.
    `isReachedBy(levels: readonly LevelDefinition[], progress: GameProgress | undefined, counters: AchievementCounters): boolean` decides with the levels, the progress and the counters that the use case loaded.
    One Strategy serves every goal, not a second interface for the goals that read counters, so the use case asks every goal the same way (option 1 of #364).
    Since #406 (option 1b, decided on 2026-11-26) `counters` is required, and the four goals declare the same three parameters: `ListAchievements`, the only production caller, passes `AchievementCounters.start(gameId)` when a game has no saved counters, so no goal keeps a silent default.
    Option A of #406, one parameter object, changed every goal and every test of a goal for no new rule.
    `LevelsWon.of(gameId, count)` is reached when the game has `count` won levels, and `EveryLevelWon.of(gameId)` when every level of the game is won; a game with no levels never reaches it.
    Since #406 (option 1c) the four goals are built the same way: a private constructor and a static `of()`, and no public signature takes a bare `number`.
    `LevelsWon.of()` takes an `AchievementCount`, as the two goals of the counters do.
    APP-NFR-25 does not change: its gate still accepts the parameters of any static factory method, and a stricter gate is a separate issue.
    A level is won when `LevelStatus.completedOf()` gives it (#524): the one rule of decision 58 (S3-12), so no goal holds a copy.
    A goal counts the levels of every figure.
    `ListAchievements` loads the levels, the saved progress and the saved counters of each game once per call, through `LevelRepository`, `ProgressRepository` and `AchievementCounterRepository`, and passes them to each goal of that game.
    Since #635 the file keeps them together in a local interface `GameGoalData`, which was named `SavedGame` and shared its name with the port of decision 61.
    So `src/` declares one interface named `SavedGame`, the port, and the data that the goals read is no saved game.
    A count of won levels below 1 throws a `RangeError` with the count as its `cause`, and two achievements with one id throw a `RangeError`, because one id names one text.
    A port that throws gives the failure `list-failed`.
    The achievements read the saved progress of #164, so they need no store of their own: the saved shape of S3-04 stays as it is, and a completed achievement stays after a restart.
    `registeredAchievements()` in `src/infrastructure/registered-achievements.ts` lists the seven achievements and names the game of each goal, so the use case never names a variant, as `SaveProgress` takes the `GameId` of its game (decision 57).
    The other four achievements read the move events `LinesCleared`, `TileMerged` and `StackCleared`, which the engine records since #361, through the counters that #363 saves (#277).
    Since #364 they have a goal of the counters, in the same file.
    The engine names no variant, so a goal reads a generic count, and `registeredAchievements()` names the game and the number (option 1 of #364, not a goal in each variant folder): `BestCountReached.of(gameId, count)` is reached when the best count of the game is `count` or above it, with `AchievementCounters.bestReaches()`, and `TotalCountReached.of(gameId, count)` when its total is, with `totalReaches()`.
    So no goal holds a copy of the rule of the counters.
    Both take an `AchievementCount`, so they have a private constructor and a static factory method, and a count below 1 throws a `RangeError` with the count as its `cause`.
    A game with no saved counters reaches neither goal.
    `lines-combo` is `BestCountReached` of Hexa Lines with 3, `merge-256` and `merge-2048` are `BestCountReached` of Hexa Merge with 256 and 2048, and `sort-goals` is `TotalCountReached` of Hexa Sort with 10.
    One Sort goal is one cleared stack, as decision 26 says, and the total adds the goals of every Sort game, so «10 goals» counts the goals of all the games of the device, not of one game.
    The target tile of Hexa Merge does not end the game (A3), so `merge-2048` reads the counters and not the end of the game.
    No variant names an achievement.
    Since #406 (option 1a, decided on 2026-11-26) each event of a variant gives its own count its meaning.
    `CountsForAchievements` in `src/domain/achievements/counts-for-achievements.ts` is the capability of an event that counts: `recordIn(counters: AchievementCounters): void` applies the count, and `deliverTo(receiver: ValueReceiver<GameId>): void` gives the game id to the listener, because the receiver of each event takes the game id first.
    `LinesCleared` keeps its `LineCount` as the best count, `TileMerged` keeps the count of its tile as the best count, and `StackCleared` adds one goal to the total.
    `LineCount.asAchievementCount()` and `MergeTile.asAchievementCount()` give the count, so no number leaves either class.
    Since #524 the bound `IMergeable` declares `asAchievementCount()`, so `TileMerged` asks its tile for the count with no `instanceof` (decision 8).
    The rule «a cleared line is a best count, a merged tile is a best count, a cleared stack is one more goal» holds on paper, so it lives in layer 1 (class of 2026-11-23), and §12 of `docs/REQUIREMENTS.md` has its row.
    `AGENTS.md` keeps `deliverTo` calls out of the domain and the use cases, and the domain has no getters, so only the event can apply the rule to its own data.
    `AchievementCounterListener` of layer 3 asks `countsForAchievements(event)` and queues one call of `CountMoveEvent` for the game of the event, and the use case lets the event record its count in the counters of that game (#557).
    It imports nothing from `src/domain/variants/`, and rule `achievement-listener-no-variants` of `.dependency-cruiser.cjs` keeps it so.
    So a fifth variant whose event counts for an achievement changes no shared file (step 7 of `docs/EXTENSIBILITY.md`).
    The variants import the achievements for it (decision 64).
    Option B of #406, a rule that each variant registers in `registered-games.ts`, moved three branches to layer 4.
    Option C kept the listener and wrote the rule in §12 only.
    The counters keep their own store, so a completed achievement of the counters also stays after a restart.
    Since #172 `StartGame` starts a bundled level by its id (decision 59).
    The test of the Done when plays the three bundled Fit levels with the moves of their witness through `StartGame` and `ApplyMove`, and saves each result through `SaveProgress`, as #180 does.
    `AchievementsPresenter` in `src/adapters/achievements-presenter.ts` is the MVP presenter of the screen, in the form of `GamePresenter` (decision 55).
    It imports no React, keeps `ListAchievements` behind the `UseCase` port and the texts of one language, and gives each `AchievementsViewModel` to its view with `attach(view)`, `detach()`, `viewModel()` and `onOpen()`.
    The view model holds the title, the label of the back button, two `AchievementSection` values, in progress and then completed, each with a title, `completed`, the `AchievementItem` values (an id and a name) and the text of an empty section, and an optional loading text and error text.
    The name of each achievement lives under `achievement.<id>` in the catalog, and an id with no text throws a `RangeError`.
    A failed `Result` never throws (decision 28): the presenter keeps its sections and shows the error text.
    The route `app/achievements.tsx` is the view: The composition root builds the presenter (decision 18, #411), and `useAchievements()` of `src/infrastructure/ui/use-achievements.ts` keeps it for the life of the screen and reads the achievements when the screen opens.
    It shows the two sections as wood signs, with a sun stone for a completed achievement and a wood stone for one in progress, and the header of each section says its status.
    The back button goes to the screen before, or home.
    A side button below the play button of the home screen opens the route (decision 53).
    `RootDrivers` gains an optional `store: KeyValueStore`.
    With it, the root builds one `LocalProgressRepository` and keeps it as `progress` for every consumer of the saved progress (#323).
    Over it and its one `BundledLevelRepository` (decision 59), the root builds `ListAchievements` once, through `decorate()` (decision 18), and `listAchievements()` gives it.
    The store stays optional.
    A root with no store throws a `RangeError` there, as for a board figure that the root does not offer (#323).
    `CompositionRootProvider` passes `SystemClock`, `ConsoleLogger` and `DeviceKeyValueStore`.
    Since #363 the counters that the four goals of the counters read are saved through `AchievementCounterRepository` (decision 57): the most lines at once and the highest tile as the best count of their game, and the Sort goals as the total of Hexa Sort.
    Since #364 the root gives its one `LocalAchievementCounterRepository` to `ListAchievements` too.
    View 3.6, views 4.3 and 4.4 and the maps of Parts 3 and 4.
61. **The moves and the level of a saved result (#321).**
    The product owner decided it on 2026-11-19 on #321, and the keeper of the level id on 2026-11-22 on the same issue (D26 in [REQUIREMENTS.md](../REQUIREMENTS.md)).
    Fit and Sort count their moves inside their own state: the state that owns the rule keeps the count.
    `FitState` does today (D22, #60), and #176 adds the Sort counter in the same way.
    Every level photo offers `moveCount(): Moves`.
    Lines and Merge count no moves, because no rule reads a move count for them: their score comes from cells, lines and merges (D22), they rank by `highScore` (S3-03), and `ProgressRecord` already drops the moves of a game with no levels.
    `GameResult` has two ways to build.
    A level result takes a `LevelId` and `Moves`, and the `ElapsedTime` of a timed game.
    An endless result takes a `Score` only.
    In `src/domain/progress/progress-model.ts`, `GameResult.of()` builds the level result and requires `moves`, and `GameResult.endless()` builds the endless result.
    The saved format does not change: `ProgressRecord` already keeps only the game id and the score for a game with no levels (decision 57), so only the construction of `GameResult` changes.
    One read path serves both games.
    `MoveResult` in `src/application/game/move-result.ts` carries the optional move count and the optional level id to the presenter, as it carries `score` and `elapsedMs`: as immutable objects that no use case opens (rule R-no-delivery-call).
    `moveResultOf()` is the one place that fills them.
    The root of the game keeps the level id.
    The level of a match is a fact of the match, and it never changes while the match lives.
    So `GameEngine` keeps the optional `LevelId` of its match, as it keeps the `GameId` of its variant: `LevelGameFactories.factoryFor(level)` gives the id of the level to the `GameFactory` that it creates for it, and `GameFactory` gives it to the root.
    A game with no levels has none.
    A `LevelId` is not an identity of the game: like `GameId`, it names an entry of a catalogue.
    So the rule «global identity only in the root» of decision 52 holds, and the states keep only local ids (decision 26).
    The root answers one query with a business name for the level id, and `moveResultOf()` asks it, as it asks `elapsedTime()`.
    `GameRepository` saves the whole root, so the level id of the running game is saved with it, and undo and redo never touch it.
    Decision 55 stays: `GamePresenter.onStart(levelId?)` passes the id on and never reads it.
    Decision 59 stays: `StartGame` still gets the factory of the level through the `GameFactories` port.
    Three keepers of the level id stay out.
    The presenter does not keep it: the fact of a running game would live in an adapter of layer 3, outside the game, next to the game that the repository holds (decisions 52 and 55).
    The level photo does not offer it next to `moveCount()`: each state with levels would keep and clone a value that none of its rules reads, once per variant with levels.
    A use case or a new session object of layer 2 does not keep it: the match and its level would live in two stores that `StartGame` must replace together, and the four use cases that build a `MoveResult` (`StartGame`, `ApplyMove`, `UndoMove` and `RedoMove`) would each need it. #176 added the Sort counter and `moveCount()` of the Sort photo.
    Since #180 the rest is code.
    `GameEngine` takes the optional `LevelId` last in its constructor and answers `levelOfMatch()`.
    `GameFactory` takes it last too, and `LevelGameFactories.factoryFor(level)` gives it.
    `BoardSnapshot.moveCount()` gives `undefined`, and the Fit and the Sort photos give their `Moves`, as `eventsOfLastMove()` gives the events of a variant (#361).
    So `moveResultOf()` asks one query of every photo and names no variant, and it adds `moves` and `levelId` only when they exist.
    `GameResult.endless({ gameId, score })` builds the endless result, and its `starsByMoves()` and `starsByMovesAndTime()` throw a `RangeError` (#424), because no level counts the stars of a play with no moves.
    `GamePresenter` gives the response of the move that ends a game to its `GameEndListener`, and the composition root gives it the `ResultPresenter` of the same session (`GameSession.result`).
    `ResultPresenter.onFinish(response: MoveResult)` takes the place of the planned `onFinish(result: GameResult)`.
    Since #518 the presenter only shows the answer of the use case `FinishGame` of `src/application/game/finish-game.ts`. It calls it through the `UseCase` port with the response as the request.
    `FinishGame` builds the `GameResult` from the immutable objects of the response, so layer 4 builds no domain object, and layer 3 decides nothing about what is saved.
    The kind of the game comes from the game: the root asks the `GameKind` of the registry entry of the game for its `GameEnd` and gives that `GameEnd` to `FinishGame` (#808), so no reader tells the two kinds apart by two missing fields of the response.
    Since #704 `FinishGame` holds no flag. `GameEnd` is an interface of `finish-game.ts` with `resultOf()`, `highScore()`, `choiceOf()` and `showsRecordRibbon()`. `EndlessGameEnd` holds the steps of a game with no levels, and `LevelGameEnd` those of a game with levels, as `SavedGameScore` and `SavedLevelGame` do for the saved game. A game with levels and a high score at the same time adds one class of `GameEnd` and its line in the root, and `FinishGame` stays.
    It saves a won level and every end of a game with no levels (SAV-03, SAV-04).
    A lost level saves nothing: a saved level result completes the level and opens the next one (S3-12).
    A level counts its stars with its own star rule, and the player plays one copy of the level, so the save counts the stars with that copy (STA-06, #523).
    `StartGame` keeps the played copy, a `PlayedCopy`, with the running game in `GameRepository`: the `LevelDefinition` of the level and the progress model that `GameFactory.createProgressModel()` gives.
    `SaveProgress` takes it through the port `PlayedCopies`, which `GameRepository` extends, before its first `await`. It asks for the level of `GameResult.levelOfPlay()`, and it reads no level repository.
    A result of a level that the running game does not play, or a result with no running game, fails with `save-failed` and stores nothing.
    The `LevelDefinition` stays with the running game, because the saved game of #531 stores that copy.
    **The saved game of a game with no levels (#529, D30).** Since #531 a level has a saved game too (see below).
    A game with no levels saves its result only at an end of a game, so a closed app lost a new high score.
    It now keeps the pending score of the game in progress in a saved game on the device, apart from `GameProgress`: `UndoMove` lowers it, and no stored high score ever goes down.
    There is one record per owner, game and board figure. Its key is `saved-game:<figure>:<game id>` for the anonymous owner and `saved-game:<user id>:<figure>:<game id>` for a user. Its text is `{ "version": v, "pendingScore": n, "draw": d, "actions": [...], "score": n, "occupiedSpaces": n, "moves": n, "level": {...}, "elapsedMs": n }` since #531, where `v` is the `version` of the `MoveCodec` of the game (#705) and each of `pendingScore`, `moves`, `level` and `elapsedMs` exists only when the game has it. A later version keeps `pendingScore` for a game with no levels; version 1 held only the pending score.
    The port `SavedGame` in `src/application/ports/saved-game.ts` runs each step in a turn, one after the other. A call takes its place at once, so the writes of a record keep the order of the actions, and a turn is about the game that runs at the call.
    Why the port gives out this queue (#631): one step of the saved game reads the record, decides and writes, and for a game with no levels it saves a left score through `SaveProgress` between the read and the removal.
    `SaveProgress` is a use case of layer 2, so the adapter cannot run that step alone (dependency rule): the use case runs the step, and the port lends it the turn, so no other turn of the same repository comes between.
    The costs: the port shows how the writes are ordered, and the work of a turn must not call `inTurn()` or `savedPlayOf()` of the same repository, because each one waits for the running turn, so neither would end.
    `SavedGameScore` in `src/application/game/saved-game-score.ts` holds the steps of the saved game of a game with no levels (SAV-05 and SAV-08). Since #531 it implements `SavedGameKeeper` in `src/application/game/saved-game-keeper.ts`, as `SavedLevelGame` does for a game with levels, so no use case asks which kind of game runs.
    Since #627 the two classes are collaborators of the decorated use cases, not application services: they implement no `UseCase`, and no aspect wraps them, so a step has no log entry of its own, and the entry of the use case that calls it carries the failure of the step. They have three operations because six use cases take the keeper, and each one needs one step that depends on the kind of game: `after()` for `ApplyMove`, `UndoMove`, `RedoMove` and `KeepSavedGame`, `endLeftGame()` for `EndSavedGame` and `saveEnded()` for `FinishGame`. The other option, one decorated use case for each operation, changes those six use cases and adds use cases that nobody asked for, so the team keeps the three operations.
    After each accepted action, `ApplyMove`, `UndoMove` and `RedoMove` write the saved game before they answer. A rejected action writes nothing, and the move that ends a game writes nothing.
    A failed write does not fail the action: `MoveResult.saveFailure` carries a `save-failed` error, and the logging aspect copies it into the log entry (decision 37). The screen shows no new text. A known limit: after a failed write of an undo, the record keeps the higher score.
    Each game has a saved game since #531, and one place picks its keeper: `buildGameUseCases()` asks the `GameKind` of the registry entry for it (#808). A root with no local store has no saved game.
    `FinishGame` removes the record of the ended game after `SaveProgress` saves its result, and a failed save keeps it. The record of a left game that still waits for its score stays.
    Since #530 a saved game ends when the player chooses a new game over it. The use case `EndSavedGame` records its pending score through `SaveProgress`, removes the record and hands back the pending sync (APP-FR-13). Since #627 `StartNewGame` calls it after `StartGame` (see below), and `GamePresenter` shows the board and then runs the sync, so the new game waits for no network.
    A sync of a left score that answers `session-expired` puts `GameViewModel.signIn` in the view model, with the texts of the result screen, so the game screen asks the player to sign in as the result screen does (SYN-07). Later answers keep it while the screen stays open. `GameStage` shows its text and a button that calls `onSignIn`, which opens the account screen.
    It runs after `StartGame`, because `SaveProgress` takes the progress model of the running game.
    `LocalGameRepository` remembers in memory which game wrote each record, and `SavedGameTurn.wroteRecordOf()` tells it (#627). Layer 2 decides what that fact means: a record that the running game did not write or continue, also each record of an earlier run of the app, is the record of a left game. No step removes it or writes over it before its score is in the progress. When that save fails, the new game plays, and its next accepted action tries again.
    The port gives the record and the fact, and layer 2 decides which record goes (#627). `recordOf()` gives a `StoredRecord` with the parts that the rules read, its pending score and its `RecordedLevel`, whatever the version of the record, and `wroteRecordOf()` reads no store, so a record that the game wrote needs no read. `SavedGameScore` reads the pending score of a record that the running game did not write. `SavedLevelGame.endLeftGame()` removes a record only when the running game did not write it and it names the level of that game, and `removeOwnRecord()` of `saved-game-keeper.ts` removes only the record that the game of the turn wrote. A record that names no readable level stays. `SavedLevelGame` takes the `GameRepository` of the running game, as `KeepSavedGame` does, and reads the running game before the turn, as the port does: the turn is about the game that runs at the call. So another storage adapter copies no policy: it stores, reads and translates. The persisted record does not change.
    A record that cannot be read never blocks the game: the reader takes a valid `pendingScore` from a record of any version, a text with none can be written over, and a store that cannot read the record gives `save-failed` and writes nothing. No bad record changes a `progress:` key.
    **Continue a saved game (#530).**
    The record keeps how the game was played, not a photo of the board: the draw of the game and its accepted actions. The same draw and the same actions give the same board and the same next pieces, also after an undo (D23).
    The check values `score`, `occupiedSpaces` and, when the game counts them, `moves` tell a replay that gives another game. One write keeps them with `pendingScore`. A game with no accepted action has no saved game.
    From #531 to #705 one version, 3, served the four variants. Since #705 each `MoveCodec` holds the version of the record of its game, and each codec started at 3, so no saved game of a player became unreadable. A change of a rule, of a draw or of the data of a move of one variant raises its version only, and the other variants keep their records readable. Each variant with a saved game has a fixture record in `test/fixtures/saved-games/` that replays to a known board, and the fixture of the changed variant fails first.
    A `MoveCodec` of layer 3 turns each move of one variant into plain data and back, holds the version of the record of its game, and stands next to the move mapper of the variant. `LocalGameRepository` names no variant.
    When a screen opens what has a saved game, a game with no levels on its figure or the saved level, `GamePresenter` calls `OpenGame`, which asks `FindSavedGame`, and asks the player to continue or to start a new game when one waits (#531, #627). Leaving the question changes nothing. This question replaces the step of #529 that ended a left game at once.
    `ContinueSavedGame` builds the game of the saved draw with the factory of the saved level copy, when the record has one, replays the actions, compares the check values and keeps the game with `continueWith()`. It publishes no event, so a replay counts nothing for the achievements.
    A record that cannot be continued, such as a text that is not JSON, an unknown or older version, a level copy that the builder refuses, a refused action or a check value that differs, starts a new game with no error screen. The log keeps the failure, and the score rule of #529 applies to its `pendingScore`.
    A failed read is not such a record (#620, SAV-15). `savedPlayOf()` of `ContinuableSavedGame` rejects only when the record cannot be read, and it gives a `ReadRecord`: a step that gives the saved play, or throws for a record that this app cannot continue. So `FindSavedGame` and `ContinueSavedGame` give `read-failed` for a rejected owner or record read, and `load-failed` for a bad record.
    On `read-failed`, no use case starts a game, because a new game ends the record (SAV-08, SAV-14), and `GamePresenter` asks the player to try again or to start a new game. After a failed search, «try again» searches again; after a failed continue, it continues again. Since #627 `read-failed` is the one failure that the presenter takes for a saved game that stays unknown, because the start of a new game has its own codes.
    The owner of the saved game can fail too. `LocalProgressRepository.owner()` answers the anonymous owner when the session cannot be read, and every other caller keeps that. The root gives `FindSavedGame` and `ContinueSavedGame` `readableOwner()` instead, which rejects when the read of the secure storage fails, because the next read can work. A kept session that cannot be parsed gives the anonymous owner there too, as before #620, because no later read can parse it. `SecretStore.isAvailable()` keeps a device with no secure storage, such as the web build, with no owner and no failure.
    The presenter plays no move, undo or redo before its screen shows a game that it started or continued (SAV-16), because until then the repository can still hold the game of another screen. Rejected: a new game after a failed read, and an error text with no way to start a new game when the read keeps failing.
    **The sequence of the saved game (#627).** Three use cases of `src/application/game/` hold the order of the steps, and `GamePresenter` calls one of them for each answer of the player and chains none. Before #627 the presenter held it: `onOpen()` asked `FindSavedGame`, `onContinue()` started a new game when the record could not be continued (SAV-11), and `onStart()` called `EndSavedGame` after `StartGame`, so another screen that started a game could forget the left score.
    `StartNewGame` takes the decorated `StartGame` and `EndSavedGame`. It starts the game and then ends the saved game that the new game replaces (SAV-08, SAV-14), and it answers the `MoveResult` of the start with the pending sync and the `saveFailure` of that end. A failed start ends nothing, and a failed end never fails the start.
    `ContinueOrStartGame` is the answer «continue»: it takes the decorated `ContinueSavedGame` and `StartNewGame`, and a `load-failed` gives a new game of the opened level with no error (SAV-11). Any other failure answers as it is, so a `read-failed` starts no game (SAV-15).
    `OpenGame` is the open of a screen: it takes the decorated `FindSavedGame` and `StartNewGame`. A saved game that can be continued answers `saved` and changes nothing. No saved game, or a `load-failed`, gives a new game through `StartNewGame`. Any other failure answers as it is.
    The root builds the three through `decorate()` over the decorated use cases below them, so the log keeps every step, and the presenter takes `StartNewGame` as its `startGame` on a root with a local store, so each start ends the left game: `onStart()`, «new game» and «restart» use it too.
    The cost of the answer: the board shows after the end of the left game, which is one write of the local store, and not before. The gain: the end takes its turn before any move of the new game, so no screen can forget it.
    The rule of the turn stays (see the costs above). None of the three calls the port. Each one awaits a decorated use case, and that use case takes its own turn and ends it before the next one starts. So a use case that chains `FindSavedGame`, `ContinueSavedGame` or `EndSavedGame` never calls one of them from inside the turn of another, and `inTurn()` stays as it is. A method of the port for each composed step is not needed: no composed step runs in a turn.
    The record does not keep the chosen tray piece or an open prompt. A saved game never goes to the server.
    A known limit: the achievement counters are saved apart, so a move whose record was not written can count twice.
    **The saved game at a sign-in (#532, SAV-17).**
    A saved game that the player played with no account is the record of the anonymous owner. A sign-in or a sign-up moves it to an account with the progress (MRG-05), so the player continues the game and sees its pending score after the sign-in.
    `SavedGameTurn.copy(from, to)` is the one new method of the port. It writes the text of the record of `from` as the record of `to`, and it keeps the record of `from`. The stored format does not change.
    `copy()` also gives the fact «this game wrote the record» to the new key. So the running game that wrote the anonymous record goes on as the writer of the moved record, and no later step takes the moved record for the record of a left game. Without that fact, the next move of that game would save the moved pending score into the progress.
    `AnonymousAdoption.whenASessionOpens()` decides and sequences (decision 66). For each saved game of the device, it reads the anonymous record and the record of the target owner in one turn. When the target owner has a record of that game and figure, it leaves both. Else it copies the anonymous record and then removes it, so a failed copy keeps the anonymous record and a failed removal leaves both: the player never loses a record. The port only stores, as in #627.
    The service reaches the saved games through the port `DeviceSavedGames`, which `CompositionRoot` implements: it wires the use cases of each game and figure, so the `LocalGameRepository` of each one exists, and it gives the repositories in their `SavedGame` role. The repository that a game uses is the repository that the move uses, so the one queue of a record orders the move and the writes of the running game. The work of the turn calls neither `inTurn()` nor `savedPlayOf()` (see the costs above).
    The target is the previous owner when one exists, and else the new owner, as for the progress and the counters (MRG-05, #476, ACH-11). The move runs after the merges of the progress and the counters of every game, so it stops no merge.
    A failed move never fails the sign-in. It adds one `save-failed` error to `failedDeliveries`, which `LoggingAspect` writes, and each saved game moves in its own `try`. This differs from the merge into the previous owner on purpose: no sync reads a saved game (SAV-07), so a record that stays anonymous gives it to no account at once, and a failed sign-in would cost the player more than the move.
    The pending score stays in the record. Nothing of the sign-in calls `SaveProgress`, so the sync after it sends no pending score. `SavedGameScore` saves a left score only when a game is left, as before (SAV-08).
    Another user never reads a saved game of the first user, because the key carries the owner. A refused token keeps the owner, so its saved games stay under the user key. After a sign-out the owner is anonymous, a game saved then is anonymous, and it follows this rule at the next sign-in. The saved games of an account stay under its user key after a sign-out.
    Known limit: when the move into the previous owner fails, the anonymous record waits, and the next sign-in moves it to the owner that is then the previous owner. Without this issue, a player who signs in would lose sight of the saved games played with no account, and of their pending high scores.
    **Continue a saved level (#531, proposal).**
    The record of a level holds the whole copy of the level that the player played, its id, order, version, topology and section, and the time of play. `LocalGameRepository` takes both from the running game at each write.
    There is still one record per owner, game and board figure. `FindSavedGame` takes the opened level id and answers `saved` only for that level, so looking at another level asks nothing and changes nothing, and the first accepted action of that level writes over the record.
    A new game from the question removes the record of that level at once, with `SavedLevelGame.endLeftGame()`, which `StartNewGame` calls through `EndSavedGame` (#627).
    The check values also hold whether the game has a time. After the replay the clock goes on from the saved time (decision 19).
    A lost level removes its record after the move. A won level keeps it until `FinishGame` saves its result. An end removes only the record of the game that ended. A level has no pending high score, so `SavedLevelGame` never writes the progress.
    `FitMove` says its kind to a `FitMoveReceiver`, and `PlaceStack` gives its slot and its cell to a `PlaceStackReceiver`, so `FitMoveCodec` and `SortMoveCodec` ask for no class.
    `KeepSavedGame` writes the record again when the game screen closes and when the app goes to the background, so the record holds the time of that moment. Only layer 4 reads the platform: `GameStage` listens to `AppState` and calls `GamePresenter.onKeep()`.
    It writes nothing for a game with no accepted action and for an ended game. It writes Lines and Merge too, whose record does not change with the time.
    Known limits: when the system kills the app with no background step, the time since the last write is lost. An app in the background that is not closed keeps the clock running until pause exists (#295).
    The rejected option: one record per level. The player then keeps every level in progress, and the rule of one saved game per game and figure (D30) is gone.
    So `GameUseCases.saveProgress()` gives one `SaveProgress` per game and figure, and `FinishGame` takes it as a `UseCase<GameResult, void>` port.
    Until #523 `GameUseCases.saveProgressOf(levelId)` built `SaveProgress` with the model of `LevelGameFactories.progressModelFor(levelId)`, which read the level repository again at the save, so a newer copy counted the stars.
    A root with no local store throws a `RangeError` from `saveProgress()`, as `loadProgress()` throws one, and `FinishGame` answers the failure `save-failed`.
    After a won level, `FinishGame` asks `ListLevels` for the levels of its game on its figure and offers the level after the won level when that level exists and is not locked, so it holds no copy of the rule of `LevelStatus.ofFigure()` (#326, #524, RES-01).
    After a lost level it offers a retry of the same level, and after each end of a game with no levels it offers a new start (RES-02).
    `FinishedGame.recordRibbon` says that the sign shows a new record as the ribbon «¡Nuevo récord!»: only `EndlessGameEnd` asks for it, so `ResultPresenter` infers no kind of game from a missing `stars` (#704).
    Its answer `FinishedGame` holds that choice, the failure of a failed save or of a failed list, and the pending sync of the game (decision 66). Since #679 it also holds the `stars` that a won level keeps and the `highScore` of a game with no levels, and since #294 `newRecord` for a result that the progress keeps as a record.
    A failed save or list is a part of a successful answer, because the result of the game stays valid (decision 29).
    The presenter maps the failure codes with its own `Record<FailureCode, TextKey>` (decision 62).
    `VictoryScreen` and `DefeatScreen` in `src/infrastructure/ui/result-screens.tsx` open as a modal over the game route, not as routes of their own: the result needs the session of the running game, which a route parameter cannot carry.
    The next level opens the game route with the id of that level, and a retry or a new game closes the result and starts the game again at the same level.
    Views 1 and 4 of the engine, view 3.5, view 4.1, the class views of flows 1 to 4 and the sequence diagram of flow 2 show the change: the level of the root and `levelOfMatch()`, the two new members of `MoveResult`, `GameEndListener` and `ResultPresenter`, which gives the last `MoveResult` to `FinishGame`. Since #518 view 4.1 and the class view and the sequence diagram of flow 2 draw `FinishGame`, which builds the `GameResult`. Since #523 views 4 and 5 of the engine, views 3.2, 3.3 and 4.4, the map of Part 3, the class views of flows 1 to 4 and the sequence diagrams of flows 2 and 3 show the played copy.
62. **The failure codes are one closed list (#322).**
    `FailureCode` in `src/application/result.ts` lists every code of a failed use case: `start-failed`, `no-running-game`, `move-rejected`, `move-failed`, `publish-failed`, `no-undo`, `nothing-to-undo`, `undo-failed`, `nothing-to-redo`, `redo-failed`, `pause-failed`, `resume-failed`, `save-failed`, `load-failed`, `read-failed` (#620), `list-failed`, `level-locked` (#397), `level-not-found` (#706), the seven codes of the account of #45, `username-taken`, `wrong-credentials`, `invalid-credentials`, `backend-unreachable`, `register-failed`, `login-failed` and `sign-in-after-sign-up-failed` (decision 65), `session-not-kept` of a rejected write of the session (#464), `too-many-attempts` of a throttled sign-up or sign-in (#521), `sign-out-failed` of the sign-out (#462), the two codes of the sync of #46, `session-expired` and `sync-failed` (decision 66), the three codes of the leaderboards of #47, `sign-in-required`, `level-has-no-board` and `leaderboard-failed` (decision 67), and `unexpected-failure`.
    It is a frozen object of texts and a union type with the same name.
    A use case writes `FailureCode.noRunningGame`, never the text `'no-running-game'`.
    `UseCaseError.code` and `caughtError(code, thrown)` take a `FailureCode`, so a typo fails the type check.
    The constructor still refuses a blank code, because a cast or a JavaScript caller can pass one (decision 28).
    A presenter maps the codes to its texts with a `Readonly<Record<FailureCode, TextKey>>`.
    `GamePresenter` gives `move-rejected`, `nothing-to-undo`, `nothing-to-redo`, `level-locked` and `level-not-found` their own texts, and it maps every other code to `play.error` by name.
    So a new code goes into `FailureCode` in one place, and the type check then asks every presenter table for its text.
    A table with no fallback cannot hide a typo or a new code behind the general text.
    `AchievementsPresenter` reads no code: it shows one text for every failure of `ListAchievements`, so it has no table.
    `LevelSelectorPresenter` does the same for `ListLevels` (#173, decision 63).
    `FailureCode` is not a class of decision 45: a `Record` needs a key of text, and the code leaves layer 2 as text in the log (decision 37).
    A use case passes a `FailureCode`, so `pnpm typecheck` refuses a misspelled code.
    Each table is a `Record<FailureCode, TextKey>`, so `pnpm typecheck` fails on a table without one code. #342 and #180 build on this list: #342 gives each failed delivery of `ApplyMove` the code `publish-failed` of this list, and `ResultPresenter` of #180 maps the codes with its own `Record`.
    `AccountPresenter` of #45 maps them with a third `Record`: the four codes of a refused or silent backend, `too-many-attempts` (#521), `session-not-kept` (#464) and `sign-in-after-sign-up-failed` have their own texts, and every other code shows `account.error`.
    `GamePresenter` and `ResultPresenter` give the seven codes of the account, `too-many-attempts` and `sign-out-failed` their general text.
    `LeaderboardPresenter` of #47 maps them with a fourth `Record`: `sign-in-required` and `session-expired` ask the player to sign in, `level-has-no-board` and `backend-unreachable` have their own texts, and every other code shows `leaderboard.error`.
    The other three tables give the three codes of the leaderboards their general text.
    View 3.5.
63. **The level selector (#173, proposal).**
    The level selector follows MVP ([layers.md](layers.md)), as the achievements screen does (decision 60).
    `LevelSelectorPresenter` in `src/adapters/level-selector-presenter.ts` imports no React.
    It keeps `ListLevels` behind the `UseCase` input port (decision 9), the `ListLevelsRequest` of its screen, with the `GameId` of the game and the `TopologyId` of the chosen figure, and the texts of one language.
    It gives each `LevelSelectorViewModel` to its view with `attach(view)`, `detach()`, `viewModel()` and `onOpen()`.
    The view model holds the title, the label of the back button, one `LevelChoice` per level in the order of the list, and an optional loading text, text of no levels and error text.
    A `LevelChoice` holds the text of the `LevelId`, the name of the level from its place in the list, such as «Nivel 2», the text of its status, `completed`, `playable` and, only for a completed level, the stars as one text, such as «Estrellas 2».
    Since #482 a `LevelChoice` of the list also holds `levelNumber`, the number that its name shows, and the screen opens the leaderboard of the level with it.
    The presenter reads the `LevelStatus` that `ListLevels` gives and compares it with `equals()`, so it holds no copy of the rule of `LevelStatus.ofFigure()` (decision 58, #524).
    A completed level and an open level are playable, and a locked level is not.
    A `LevelChoice` also holds `leaderboard`, the label of the button of the leaderboard of the level (#47), only when its `LevelSummary` offers that leaderboard.
    Since #576 the presenter reads `offersLeaderboard` and checks no status for the leaderboard: `ListLevels` decides it (LEA-05, decision 58).
    The presenter is an adapter of the edge, so it reads the id and the stars with `deliverTo()` (rule R-no-delivery-call).
    A successful empty list gives the text of no levels, `levels.none`, in place of an empty list: a figure with no levels says so (S3-08).
    A failed `Result` never throws (decision 28): the presenter shows one error text for every failure, so it has no table of codes (decision 62).
    The texts live under `levels.<part>` and `levels.status.<status>` in the catalog.
    The route `app/levels/[gameId].tsx` is the view, `LevelSelectorScreen`.
    The composition root builds the presenter (decision 18, #411), and `useLevelSelector(gameId, figure)` of `src/infrastructure/ui/use-level-selector.ts` keeps it for the life of the screen and reads the levels when the screen opens.
    The screen shows the name of the game and one row per level, with a stone in the shape of the figure (decision 53), the name, the status and the stars of the level.
    A locked row is disabled.
    A press on a playable row opens `app/game/[gameId].tsx` with the id of the game, the figure and the `levelId`, and the game starts at that level (decisions 55 and 59).
    The map button goes back to the map of the figure.
    An id that names no game of the figure goes back to that map, and a figure that the root does not offer goes home.
    `CompositionRoot.listLevels(): UseCase<ListLevelsRequest, LevelList>` gives the one `ListLevels` that the root builds through `decorate()` over its one level repository (decision 68) and its one `LocalProgressRepository`, the repository that `loadProgress()` and `ListAchievements` read (#323).
    A root with no store throws a `RangeError`.
    The map opens the selector for a game with levels and the game route for a game with none.
    `RegisteredGame.kind` is the `GameKind` that `registered()` takes (#808): `LevelGameKind` for Fit and Sort, which also take a `LevelVariant`, and `EndlessGameKind` for Lines and Merge. `useGameRoutes(figure)` reads its route, so no screen branches on the game id.
    `GameKind.takesLevels` says whether a game takes a `LevelVariant`, and `registered()` throws a `RangeError` when the level variant of an entry does not agree with it.
    The web export renders one page of the route for each game with levels, from `levelRouteIds()`.
    Since #307 the view model also holds `unavailable`, an `UnavailableSection` with its title and one `LevelChoice` per unavailable level of the game, only when the game has one.
    A choice of the section names its level by its id, shows the text `levels.status.unavailable` and is not playable, and it has no button of a leaderboard.
    The screen draws the section after the levels, and a failed answer keeps the section of the answer before it (decision 68).
    The repository owner confirmed S3-12 and S3-08 of #151, the rules of this screen, on 2026-12-12.
    Views 4.1 and 4.4 and the map of Part 4.
64. **Four folders in layer 1: `engine`, `shared`, `progress` and `achievements` (#420, option F).**
    Decided on 2026-11-26 on #420.
    Until #420, `src/domain/engine/` held the game loop and also the progress of the player, the level catalog and the achievements, and its README named only the game loop.
    Now the progress and the achievements live in sibling folders of the engine, cut along the measured import graph.
    `src/domain/shared/` holds the leaves that every other folder names: `ValueReceiver`, `GameId`, `ElapsedTime`, `Moves`, `Score` and `TopologyId`.
    `TopologyId` left `geometry-factory.ts` for its own file, `topology-id.ts`.
    `src/domain/engine/` keeps the game loop: the board, the geometry, the pieces and their sources, the turn, the phases, the rule and scoring contracts, the history, the timer and the factories.
    `src/domain/progress/` holds the 9 files of the progress and the levels: `game-progress`, `progress-model`, `high-score-progress`, `level-progress`, `level-status`, `level-definition`, `level-builder`, `level-id` and `stars`.
    `src/domain/achievements/` holds the 3 files of the achievements: `achievement-count`, `achievement-counters` and `achievement-goal`.
    Since #406 it also holds `counts-for-achievements` (decision 60).
    `createProgressModel()` stays in `IVariantFactory` (decision 31), so the engine imports the progress through one type import, in `variant-factory.ts`.
    Since #407 `level-variant.ts` adds a second type import, `LevelDefinition` (decision 59).
    Since #499 `src/domain/engine/` has subfolders by game concern: `turn/`, `board/`, `geometry/`, `history/`, `events/`, `factory/` and `random/`.
    `MatchId`, `Color` and `Cloneable` stay at the root of the folder.
    A subfolder imports only the subfolders after it, so the subfolders form no cycle.
    `events/` is its own subfolder, because `board-state.ts` imports `game-events.ts` and `game-engine.ts` imports `board-state.ts`.
    The rule `engine-folders-no-cycle` of `.dependency-cruiser.cjs` refuses a cycle between two subfolders, and the README of the folder says what each subfolder may import.
    Reasons: the 12 files of the progress and the achievements import only the five leaves and `TopologyId` from the engine, and in the engine only `variant-factory.ts` imports them, as a type.
    `IProgressModel.record()` names `GameProgress`, so the interface cannot stay in the engine without a cycle between two folders.
    The `shared` folder breaks that cycle.
    The Acyclic Dependencies Principle (Martin, Clean Architecture, ch. 14) says that the graph of the components has no cycle.
    Three rules of `.dependency-cruiser.cjs` keep it so: `shared-imports-only-shared`, `progress-imports-only-shared` and `achievements-imports-only-shared-and-progress`.
    The achievements import the progress, and the rules write that direction down.
    Until #406 no folder of the domain imported the achievements.
    Since #406 the variants import them: an event of a variant implements `CountsForAchievements` and records its count in `AchievementCounters` (decision 60).
    The engine, `shared` and `progress` still import no achievement, so the graph keeps no cycle.
    `pnpm arch` checks each rule on `src/` and `app/`.
    The gates that read the engine folder by path read the three new folders too: the game id gate (rule R-engine-no-game-id) and the README table of the type parameters.
    The other options were A, one folder with a README that names its three areas, B, the progress in its own folder with `createProgressModel()` in an interface that the game registry pairs with each game, and C, one folder per view.
    Option A keeps the mix.
    Option B changes four factories and their tests.
    Option C costs the paths of B and gives the progress nothing.
    [`classes.config.json`](classes.config.json) places the three new folders in the part «Engine», so the five pages of `classes.drawio` stay, and [`classes.layout.json`](classes.layout.json) gives each folder its own group.
    The views of Part 1 and of the use cases that draw a class of a new folder name that folder in their band.
    Rule R-domain-folders in `AGENTS.md`.
65. **Sign-up, sign-in and the session (#45, APP-FR-12).**
    The player signs up and signs in on the account screen, and the device keeps the session for the next requests.
    Since #462 the screen shows the kept session when it opens, and the player signs out there.
    `Register` and `Login` in `src/application/account/` implement `UseCase<Credentials, SignedIn>` since #518: `SignedIn` holds the `Session` and the pending sync of every game (decision 66).
    `Credentials` is the plain request with the username and the password that the player types.
    The backend checks both values, so the use cases check nothing.
    `Session` is a class of layer 2 with the bearer token and the user id of the account.
    A blank token or user id throws a `RangeError`.
    Since #462 it also keeps the optional username that the player typed at sign-in.
    `ApiAccountGateway` gives it to the session from the `Credentials`, so the app reads the name with no request and the API does not change.
    The API ignores letter case at sign-in, so the screen shows the typed spelling.
    The fields are private (#520): a use case asks `owner()` for the `ProgressOwner` of the account, and an adapter of the edge receives the token, the user id and the username with `deliverTo(receiver)` (rule R-no-delivery-call).
    `SessionManager` writes both through it, and the function `tokenOf(session)` of `src/adapters/api/session-token.ts` gives the token to `ApiProgressGateway` and `ApiLeaderboardGateway`.
    Each use case asks its operation of the `AccountGateway` port for the session and writes it through the `SessionStore` port (decision 11).
    Both share one function, `keptSession()` of `src/application/account/kept-session.ts`, so their rule has one home.
    Since #517 it lives in the folder of its use cases, because `ports/` keeps the ports, their failures and their types, and no function of `ports/` calls a port.
    A known failure of the gateway is an `AccountFailure` with its failure code: `username-taken`, `wrong-credentials`, `invalid-credentials`, `backend-unreachable`, `too-many-attempts` (#521) or `sign-in-after-sign-up-failed` (decision 62).
    Any other thrown value, from the gateway or from the store, gives `register-failed` or `login-failed`.
    One exception: when the gateway gives a session and `SessionStore.write()` rejects it, both give `session-not-kept` (#464).
    The credentials work and the device did not keep the session, so the screen tells the player to sign in again.
    After a sign-up the account exists, so a failure code of the general text would send the player to sign up again and meet `username-taken`.
    A failure of the gateway writes no session.
    **The gateway.**
    `ApiAccountGateway` in `src/adapters/api/` implements the port over the transport interface `AccountApi` (decision 22): `signUp(body)`, `signIn(body)` and `currentUser(token)`.
    A sign-in sends the credentials to `POST /v1/auth/login`, then asks `GET /v1/auth/me` for the id of the account of the token, with the token in the `Authorization` header.
    The reason: `TokenDto` holds the token only, and D27 needs the user id for the local key that #46 builds.
    That second request is the first request that sends the token, so it proves the check of APP-FR-12 before the sync of #46 exists.
    A sign-up sends `POST /v1/auth/register`, which answers 201 with no body, then signs the new account in.
    `ApiDtoMapper` builds the body and the `Session`.
    `ApiClient` rejects a call that the backend does not answer with success with an `ApiFailure` that keeps the HTTP status, and a call with no whole answer in its limit of 90 s with an `ApiFailure` with no status (#465).
    The message names the call and the status, never a body, a header or a token.
    The gateway maps 409 and 400 of the sign-up and 401 of the sign-in to their codes, 429 of both, the rate limit of the backend, to `too-many-attempts` (#521), and no status to `backend-unreachable`.
    Any other failure goes on as it is.
    One exception: when the sign-up creates the account and the sign-in after it fails for any reason, the gateway throws `sign-in-after-sign-up-failed`.
    The account exists then, so the screen tells the player to sign in.
    A second sign-up would answer `username-taken` for the own account of the player.
    **The session store.**
    `SessionManager` in `src/adapters/session-manager.ts` implements `SessionStore` (decision 18).
    It keeps the session as one versioned JSON text under the key `session` of the driver interface `SecretStore` of layer 3.
    `DeviceSecretStore` of layer 4 implements that interface with `expo-secure-store`: the Keychain of iOS and the Keystore of Android.
    So the token never goes to the plain storage of the progress, and the rule of layers 3 and 4 holds with no exception for the session (#437).
    `SessionStore` offers `read()` and `write()`, and since #46 `owner()` and `clear(refused)`: the token of hexablock-api lives 24 hours and has no refresh, so the token is cleared when the backend refuses it and the store still holds the refused session (since #481 by `SessionAspect`, decision 69, and since #479 only for that session), and `owner()` keeps the user as the owner of the local progress (decision 66).
    Since #462 `signOut()` forgets the whole kept record (decision 66).
    `write()`, `clear()` and `signOut()` of `SessionManager` change the record in turn, so a `clear()` that read the record never writes the owner back over a sign-out.
    The web build of the team has no native secure storage.
    A token in `localStorage` is open to the scripts of the page, and a player must not create an account that the device cannot keep.
    Before #466 a sign-up there created the account in the backend, then the write of the session failed and the screen showed the general failure text, and the leaderboard showed its general failure text too.
    Since #466 (the decision of 2026-11-28, option A) the web build has no session.
    `CompositionRootProvider` gives the root no `secrets` when `Platform.OS` is `'web'`, in layer 4 as rule R-platform-layer asks, so the root builds no `SessionManager`, no account use case, no leaderboard use case and no `SyncProgress`.
    `accountPresenter()` and `leaderboardPresenter()` then give a presenter that holds no use case and the notice `account.web-none`: «The web version has no accounts, because the browser has no secure storage for the session.»
    The account screen shows the notice in place of the form and its buttons, and the leaderboard screen shows it in place of the board, with no sign-in button.
    Both presenters call no backend and write no log entry.
    A player on the web still plays and saves in the anonymous space (D27), and no sync runs, because `ResultPresenter` already saves and syncs only when the root has a `SyncProgress`.
    **The screen and the address.**
    `AccountPresenter` in `src/adapters/account-presenter.ts` calls `Register`, `Login`, `LoadAccount` and `SignOut` through the `UseCase` port, so neither the screen nor the presenter calls a port.
    Since #466 its constructor takes the four use cases as one `AccountUseCases` value, or `undefined` for a root with no secure storage, and then its view model has the `notice` and no form labels (`form` is absent), and no action does anything.
    `LoadAccount` answers the kept session, or `undefined` with no signed-in player, and a store that cannot be read gives `load-failed`.
    When the screen opens, `onOpen()` shows the signed-in player of that session: «Signed in as» and the username, or «Signed in» for a session saved with no username.
    With no session, or after `load-failed`, the screen shows the form.
    A signed-in player sees the sign-out button in place of the form.
    After a sign-up or a sign-in the presenter shows a busy text, then the signed-in text with the username of the form, or the text of the failure code.
    A failed sign-out shows the general text and keeps the signed-in player.
    `app/account.tsx` is its view, and the home screen opens it.
    `apiBaseUrl()` of `src/infrastructure/api/api-url.ts` reads the address of hexablock-api from the build variable `EXPO_PUBLIC_API_URL`.
    With no value, the app uses `http://localhost:3000`.
    A value that is not blank and is not an http or https URL throws a `RangeError` when the app starts (#465).
    **The contract.**
    The pact of `test/contract/` holds the sign-up, the taken username, the sign-up with an invalid body (400), the sign-in, the wrong password and the signed-in user, with the provider states of hexablock-api #151.
    The CI job `contract` verifies them against the provider composition of the API, which sets up each state.
    Views 3.4 and 4.4 and flow 5.
66. **The sync of the progress (#46, APP-FR-13, D27).**
    The local progress stays the store, and `SyncProgress` sends it to hexablock-api.
    **The merge.**
    `GameProgress.mergeWith(other)` merges a progress of the same game into the progress: each record of `other` goes through `recordScore()` or `recordLevel()`, so the best record stays by the rule of DS-12, and a tie keeps the record of the progress.
    A progress of another game throws a `RangeError`, and the progress stays as it was.
    So the merge rule has one home in the boundary of the progress, and it reads no field of another object (rule R-domain-private-fields).
    **The ports.**
    `ProgressGateway` in `src/application/ports/progress-gateway.ts` sends a progress with the `Session` and gives back the progress that the backend keeps after the sync.
    It is no repository: the local progress stays the store.
    A known failure throws a `SyncFailure` with the code `session-expired` or `backend-unreachable`.
    `AnonymousProgress` in `src/application/ports/anonymous-progress.ts` merges the anonymous space, the progress saved with no account, into the progress of an owner with `mergeAnonymousInto(owner, gameId)`, and forgets it only after the merged progress is saved, so a failed save keeps it.
    It is a second role of the one repository of the progress boundary (decision 52), so `SaveProgress` and `ListLevels` do not see it (ISP).
    **The owner (judgment-day round 1, option A).**
    The progress belongs to `ProgressOwner`, a class in `src/application/ports/progress-owner.ts`: the last signed-in user, or the anonymous owner.
    Its user id is private (#520): a use case compares two owners with `equals()`, `Session.owner()` gives the owner of a session, and `LocalProgressRepository` receives the user id for its key with `deliverTo(receiver)`.
    `SessionStore` keeps the user id apart from the token: `owner()` gives it, `clear(refused)` forgets the token only, and only of the session that it names, and `write()` of another session changes the owner.
    So a 401 keeps the levels of the player open.
    Since #462 `SessionManager` writes the version 3 shape `{version, userId, token?, username?}` and still reads version 2, `{version, userId, token?}`, and version 1 of #45, both with no username.
    **The sign-out (#462, OWN-03).**
    `SignOut` in `src/application/account/sign-out.ts` calls `SessionStore.signOut()`, an operation of its own that forgets the whole record: the token and the owner.
    `clear()` keeps its meaning: a refused token keeps the owner.
    The reason: after a sign-out the next person on the device would otherwise play into the account that signed out, and that play would sync to it (D27).
    So after a sign-out the device plays as anonymous.
    `SignOut` touches no progress: the progress of the account stays under its user key and shows again at the next sign-in.
    A store that refuses gives `sign-out-failed`, and the player stays signed in.
    A known case stays: when the merge of the anonymous progress of a game failed before the sign-out, that anonymous progress can merge into the next account that signs in.
    `ProgressRepository` has `owner()`, `load(owner, gameId)` and `update(owner, gameId, change)`.
    A use case reads the owner once and passes it to each call, so one operation never uses two keys.
    `update()` runs load, change and save in one queue per key, so two changes of one progress never overlap.
    `SaveProgress` writes only through it, and `SyncProgress` writes through it and through `AnonymousProgress`, whose merge runs in the same queues.
    **The use case.**
    `SyncProgress` implements `UseCase<SyncProgressRequest, void>`, and its request names the `GameId`.
    It reads the session once through `SessionStore`.
    With no session it sends nothing and succeeds, so play with no account stays offline.
    A session that cannot be read gives `sync-failed` and writes nothing.
    With a session, the owner that `Session.owner()` gives is the owner for the whole sync, even when the session changes during the request.
    It merges the anonymous progress into that owner through `AnonymousProgress` and loads the progress of the owner.
    A game with no local progress sends an empty progress, `GameProgress.start()`, and the use case merges the answer (SYN-03, #468).
    So after a sign-in on a new device, the progress that the backend holds shows there, and one sync path serves both cases.
    The API does not change: `SyncProgressDto` requires only `gameId`, and such a sync reads no level.
    It has a known cost: the backend stores an empty progress row for that user and game, and the app keeps an empty local record.
    That row enters no leaderboard, because its high score is null and it has no level result.
    It sends `withTimedResultsOnly()` of the progress through the gateway, outside the queue of the repository (#574, SYN-05).
    That query gives a new progress of the same game with the same high score and only the level results that hold a time, because the backend asks for the time of each level result (DS-5).
    It gives no record and no list, so every field of `GameProgress` stays private, and its name says what the progress gives, not who asks.
    The stored progress does not change, so a level result with no time, which Sort saved before #46, stays on the device after the merge of the answer.
    It stays local also on every later sync: an invented time would corrupt the ranking, and an optional time would change the API (#468).
    So the choice of what goes to the backend is an application rule in layer 2, with its enterprise part in layer 1.
    Then it merges the answer with `mergeWith()` through `update()`, into the progress that the repository holds at that moment.
    So a result saved during the request stays, and a better result of another device reaches this device.
    A failed sync never loses local progress: every step before a failure keeps its save, and the anonymous progress stays until the merged progress is saved.
    A `SyncFailure` gives its code, `session-expired` among them.
    Any other failure gives `sync-failed` (decision 62).
    `SyncProgress` reads the session itself because the gateway needs its token.
    Since #481 `SessionAspect` wraps it and calls `SessionStore.clear(refused)` on `session-expired`, which keeps the owner (decision 69).
    **The saved game (#529).**
    The pending score of a saved game stays out of the progress (decision 61). `SyncProgress`, the gateway and the merge of the anonymous progress read only the progress keys, so no saved game, its pending score included, goes to the backend (SAV-07). A score goes up only after `SaveProgress` records it.
    The key of a saved game carries the owner too. Since #532 a saved game of the anonymous owner does not stay with that owner at a sign-in: `whenASessionOpens()` moves it to the previous owner, or else to the new owner, right after the merges of the progress and the counters (SAV-17, decision 61). A saved game of that owner for the same game and figure stays. The key of the moved record is the key of its target, and the pending score goes to no progress, so the sync after the sign-in sends none.
    **The key with the owner.**
    `LocalProgressRepository` takes the one `SessionManager` of the root, and `owner()` reads the owner from it.
    The key of a user is `progress:<user id>:<game id>`, and the key of the anonymous owner is `progress:<game id>`, the key of every progress saved before #46.
    An owner that cannot be read gives the anonymous owner. Since #466 the web build has no session manager at all, so its owner is always the anonymous owner (decision 65).
    At sign-in, `keptSession()` asks `AnonymousAdoption` (#565) to merge the anonymous progress of each registered game, locally and before any request, in this order (MRG-05, #476): into the previous owner with `intoThePreviousOwner()`, then the new session is written, then into the new owner with `whenASessionOpens()`.
    The previous owner is `SessionStore.owner()` before the write. When one exists, the anonymous progress goes to it, also when its key already holds progress, so the rule does not depend on the saved version of the session. The merge into the previous owner is the one that keeps another account from getting it.
    A failed merge into the previous owner fails the sign-in with the code of its use case and writes no session, because the next sync would give the rest to the new user. After a sign-up the account exists, and the player signs in.
    Only a kept session that cannot be parsed (a `SyntaxError` or a `RangeError`) counts as no owner, because no later read can parse it. A failed read of the secure storage fails the sign-in and writes no session, because the next read can find the previous owner (as `readableOwner()` does, SAV-15). The risk is the case of a sign-out above: with no owner, the anonymous progress goes to the new account.
    With no previous owner, the merge into the new owner stays as in D27.
    **The merge into the new owner (#473, ACC-04).**
    A failed merge into the new owner does not fail the sign-in.
    The session is written by then, the device is signed in, and later syncs run as that user, so a failure answer would say what is not true.
    `AnonymousAdoption.whenASessionOpens()` merges game by game, each in its own `try`, and `keptSession()` answers `KeptSession`: the session and `failedDeliveries`, one `save-failed` `UseCaseError` for each failed merge.
    `Register` and `Login` pass them on in `SignedIn.failedDeliveries`, as `MoveResult.failedDeliveries` does (#342), and `LoggingAspect` writes them, so no use case calls the logger.
    Since #532 the same method also moves the saved games of the anonymous owner after those merges, and a failed move is one more `save-failed` error in the same list (SAV-17, decision 61).
    The anonymous progress of a failed merge stays, and the next sign-in or a successful `SyncProgress` merges it again before it sends. The app start does so too, but only while the key of the user holds no progress (the limit of #565 below).
    The presenter shows the signed-in player and runs the pending sync, as for any success.
    A device that signed in under #45 kept its progress in the anonymous space, so the app start merges it into the key of the user when that key holds no progress.
    **The place of the adoption (#558, #565).**
    `AnonymousAdoption` in `src/application/progress/anonymous-adoption.ts`, layer 2, is the one entry of the adoption: a user with no stored progress adopts the anonymous progress, and a user with stored progress adopts nothing (MRG-04 in section 12 of [REQUIREMENTS.md](../REQUIREMENTS.md)).
    By the layer rules, a business rule does not live in a repository of layer 3, so `LocalProgressRepository` no longer adopts: `load()` only reads, and `update()` changes only the key of its owner.
    The service is explicit, and no aspect runs it. An aspect holds a concern that crosses the use cases, and the adoption is a business rule with two callers that the code shows.
    It has two moments. When a session opens, `keptSession()` calls `intoThePreviousOwner()` before the new session is written (MRG-05) and `whenASessionOpens()` after it (#473). At app start, `CompositionRoot.adoptAnonymousProgress()` calls `atAppStart()` through `decorate()`: for a signed-in owner and each registered game whose key holds no progress, it merges the anonymous progress into that key. An anonymous owner adopts nothing.
    The root provider runs the app start call once, next to `loadSettings()` and before it shows the screens, so the first screen reads the adopted progress.
    A failure gives a failed result and the log keeps it as it keeps a use case. The app starts all the same, the anonymous progress stays, a failed game stops no other game, and the next start tries again while the key of the owner still holds no progress of that game.
    `SyncProgress` keeps its own merge step, so a failed adoption is not lost.
    The merge keeps the order of the writes of one key that the repository holds: `mergeAnonymousInto()` runs through the queues of the anonymous key and of the key of the user, as before.
    The cost: the anonymous record that cannot be read (MRG-06) is set aside by the first merge that reads it, so a signed-in player gets it set aside at the next sign-in, at a sync, or at an app start while the key of the owner holds no progress, no longer at the first `load()` or `update()`.
    **A limit.** The app start adopts only while the key of the owner holds no progress of the game. After a failed merge at sign-in, a save of the owner fills that key, so a later app start adopts nothing, and the anonymous progress waits for the next sign-in or for a successful sync, which needs the network. Nothing is lost.
    **The achievement counters per owner (#467, ACH-11).**
    The counters of the achievements belong to the owner of the progress, as the progress does, so two players on one device never share them and the goals agree with the progress.
    `AchievementCounterRepository` takes the owner: `load(owner, gameId)` and `save(owner, counters)`. `CountMoveEvent` and `ListAchievements` read the owner once with `ProgressRepository.owner()` and give it to each call.
    The key of a user is `achievement-counters:<user id>:<game id>`, and the key of the anonymous owner is `achievement-counters:<game id>`, the key of every counter saved before #467. So no migration runs and no saved text changes shape.
    A refused token keeps the owner and its key, and after an explicit sign-out (#462) the owner is anonymous, as for the progress, because the counters read the same `owner()`.
    `AnonymousCounters` in `src/application/ports/anonymous-counters.ts` is a second role of the one counter repository, as `AnonymousProgress` is for the progress: `mergeAnonymousInto(owner, gameId)` merges the anonymous counters of a game into the counters of the owner and forgets them only after the merged counters are saved, so a failed save keeps them.
    `AchievementCounters.mergeWith()` is the merge rule: the best count is the higher of the two, the totals add, and counters of another game throw a `RangeError`.
    `AnonymousAdoption` runs the merge of the counters of a game right after the merge of its progress, in both moments of a session: `intoThePreviousOwner()` before the new session is written, where a failed merge fails the sign-in as the one of the progress does (MRG-05), and `whenASessionOpens()` after it, where each failed merge adds one `save-failed` error to `failedDeliveries` and never fails the sign-in (#473). The counters adopt at no app start.
    Limit one: counters saved before #467 are in the anonymous space. They merge at the next sign-in, and until then a signed-in player does not see them.
    Limit two: if the removal of the anonymous counters fails after the merged counters are saved, a later merge adds the totals twice, because the anonymous counters are still there.
    Limit three: the counters are not synced with the backend, so another device starts from zero.
    An anonymous counters text that cannot be read never blocks a sign-in (ACH-12, as MRG-06 does for the progress): `mergeAnonymousInto()` moves it to `unreadable-achievement-counters:<game id>`, one slot for each game, writes that copy first and removes the anonymous key after, and has nothing to merge. `load()` does not set anything aside, so `CountMoveEvent` and `ListAchievements` still fail on an unreadable text and keep it, and the counters of a user that cannot be read are never moved, as the progress of a user is not: the merge fails and both texts stay.
    **The anonymous record that cannot be read (#474, MRG-06).**
    A record of the anonymous owner that cannot be parsed or validated, a text that is no JSON, a version that the app does not read or a value that its class refuses, never blocks a player: `load()`, `update()` and `mergeAnonymousInto()` all read it through one private step, `loadAt()`.
    That step moves the text to the key `unreadable-progress:<game id>`, writes that copy first, removes the old key after, logs one `failure` entry through the `Logger` port, and goes on as if the record did not exist.
    So the player is unblocked and no data is destroyed: the adapter still never writes over a progress that it cannot read.
    There is one slot for each game, so the last record set aside stays.
    An error of the store itself, on a read, a write or a remove, is no broken record: it fails as before, and a failed write of the copy keeps the record where it was.
    A broken record under the key of a user is out of scope: it still throws and stays as it is.
    The log entry has `useCase: 'LocalProgressRepository'`, the name of the adapter class, the code `load-failed`, and the `RangeError` or `SyntaxError` as its cause.
    The root gives the repository the one `Logger` of its drivers, and #484 names the entry of `ApiLevelRepository` in the same way.
    A load of the anonymous key joins the queue of that key, so it never removes a record that a queued save wrote at once.
    `KeyValueStore` and `SecretStore` gain `remove(key)`.
    **The adapters.**
    `ApiProgressGateway` in `src/adapters/api/` implements `ProgressGateway` over the transport interface `ProgressApi` (decision 22): `POST /v1/progress` with the token in the `Authorization` header.
    A 401 throws the `SyncFailure` of `session-expired`, and no answer the one of `backend-unreachable`.
    Any other failure goes on as it is, for example the 400 of a level that the backend does not hold.
    **A level that the backend does not hold (#633).**
    `SyncProgress` sends every timed level result of a game in one request, and the backend checks each result against its stored level before it saves (DS-6).
    The first result with no valid stored level gets the problem `unknown-level`, a 400, and the backend saves nothing of that sync, the high score included.
    The app keeps the progress on the device, so each later sync of that game carries the same result again and gets the same 400.
    So one level that the backend does not hold stops the sync of every result of its game.
    The rule that prevents it is a release step, not code: before players get a release of the app that bundles a new or changed level file, a person runs `pnpm levels:load` and then `pnpm levels:check` against the backend (the bullet «Every level in the backend» of `docs/REQUIREMENTS.md`).
    No route of hexablock-api removes a level, so the known path is a skipped load; a stored row that breaks a rule gives the same 400 (hexablock-api#147).
    `SyncProgress` does not change: the team decided on 2026-12-09 to keep one request per game.
    `ApiDtoMapper.toSyncProgressDto()` maps the high score and each level result with its stars, moves and time.
    It decides nothing about the time: since #574 `SyncProgress` chooses the level results that go.
    Each field of `LevelResultDto` is required, so the mapper skips a record with no moves or no time only to fit the DTO type.
    `toGameProgress()` builds the progress of the answer, and each level result of the answer has the score 0, because the backend keeps no score per level and no reader reads the score of a level result.
    `ApiClient.syncProgress(token, body)` implements `ProgressApi`.
    **The trigger (decided by odjaramillo on 2026-11-27 on #46).**
    The app syncs after each successful save of a result and after each successful sign-up or sign-in, so the progress played with no account goes up.
    Since #518 the use cases own this order, not the presenters (SYN-07, SYN-08).
    `FinishGame` hands back the pending sync of its game after a successful save. It hands back none when nothing is saved or the save fails.
    `Register` and `Login` answer `SignedIn` of `src/application/account/signed-in.ts`: the session, the pending sync of every registered game and, when a merge into the new user failed, `failedDeliveries` (#473). `SignInSync` gives them `SyncProgress` and the id of each game.
    A pending sync is a `PendingSync` of `src/application/progress/pending-sync.ts`. The use case builds it over the decorated `SyncProgress` of the root, so `SessionAspect` still applies, and it does not run it.
    The presenter shows the answer first and then runs the pending sync, so no screen waits for the network.
    The pending sync syncs the games in turn and stops at the first `session-expired`, because the next request sends the same refused token.
    It answers a success or that `session-expired` failure. Any other failed sync answers a success: the local progress keeps every result, and the log keeps the failure.
    A `session-expired` adds the request to sign in to the result, and its button opens the account screen. The account screen shows the text of `session-expired`.
    The pending sync is not an application event: an event needs an event type, a listener and a way back to the screen for `session-expired`.
    **The time of Sort.**
    `SortFactory` takes the `Clock` and gives each game a `LevelTimer`, as `FitFactory` does (decision 19), because `LevelResultDto.elapsedMs` is required.
    Sort gives no star by time (D22), and the API does not change.
    So a Sort game also shows its time, and the time ranks two plays with equal stars and moves (DS-4).
    **The contract.**
    The pact holds `a progress sync`, with the provider states `a signed-in account exists` and `a level is stored` of hexablock-api #151, and `a progress sync with a refused token`, which answers 401.
    Flow 2 and its sequence diagram draw the whole path.
    Views 3.3, 3.4 and 4.2, the Hexa Sort view, the maps of Parts 3 and 4 and the layer view `layers-1-clean` of [layers.md](layers.md) draw the classes and the members of #46.
    Since the judgment-day round 1, flows 2 and 5 and views 3.3, 3.4, 3.6, 4.2 and 4.4 draw `ProgressOwner`, `owner()`, `update()` with its queue and the merge at sign-in.
67. **The leaderboards (#47, APP-FR-14).**
    The app shows the global board of each game and, for Fit and Sort, the board of each level, both from hexablock-api (S3-03, DS-4).
    **The screen (the decision of the autonomous queue of 2026-11-27 on #47, option A).**
    A screen of its own, `app/leaderboard/[gameId].tsx`, shows the global board of the game, or the board of one level when its route has a `levelId`.
    A button below each world of the map opens the global board, and a button on each completed row of the level selector opens the board of that level.
    So each board opens without a game, each screen keeps one presenter (decisions 60 and 63), and a new board is one more parameter.
    Option B put both boards on the result screen, which then was the only door to a board and gave its presenter a second job.
    Option C put them as tabs on the achievements screen and mixed two use cases in one presenter.
    **The use cases.**
    One input port per board, as hexablock-api#218 decided for the API: `GetGlobalLeaderboard` implements `UseCase<GlobalLeaderboardRequest, Leaderboard>`, and `GetLevelLeaderboard` implements `UseCase<LevelLeaderboardRequest, Leaderboard>`.
    The board of a level has its own request with the `LevelId` and its own failure, `level-has-no-board`, so a second port keeps each request exact and adds no optional field.
    Both share `readBoard()` of `src/application/leaderboard/read-board.ts`, so the failures have one home.
    Since #517 it lives in the folder of its use cases, as `keptSession()` does (decision 65).
    Both routes of the API need a token, so the use case reads the session through `SessionStore`, as `SyncProgress` does (decision 66).
    Since #481 `SessionAspect` requires the session before both use cases (decision 69).
    With no session it calls no backend and gives `sign-in-required`.
    A `LeaderboardFailure` of the `LeaderboardGateway` port gives its code: `session-expired` for a refused token, on which `SessionAspect` clears the token through `SessionStore.clear(refused)` and keeps the owner of the progress, `backend-unreachable` for no answer, and `level-has-no-board` for a level that the backend does not hold (hexablock-api#134).
    A session that cannot be read, a session that is gone at the read of the use case and any other thrown value give `leaderboard-failed` (decision 62, #517).
    **The model.**
    `Leaderboard` is the plain response model of both use cases: its `LeaderboardRow` values keep the order and the `rank` of the backend, so a full tie shares a rank (1, 1, 3), and the app never sorts and never computes a rank.
    Each row has the `username` of hexablock-api#230 and a `LeaderboardRecord`, a union told apart by `kind`: `score` with the `Score` of Lines and Merge, `standing` with the totals of the level results of Fit and Sort (`Stars`, the number of completed levels, `Moves` and `ElapsedTime`), and `level` with the best result of the player on one level.
    Each domain class checks its value, so a broken row gives `leaderboard-failed`.
    **The adapters.**
    `ApiLeaderboardGateway` in `src/adapters/api/` implements the port over the transport interface `LeaderboardApi` (decision 22): `GET /v1/leaderboard/{gameId}` and `GET /v1/leaderboard/{gameId}/levels/{levelId}` with the token in the `Authorization` header.
    A 401 throws the failure of `session-expired`, no answer the one of `backend-unreachable`, and a 404 of the board of a level the one of `level-has-no-board`.
    Any other failure goes on as it is.
    `ApiDtoMapper.toGlobalLeaderboard()` puts the rows of the high scores, then the rows of the standings, into one board: the backend leaves one of the two lists empty, so the mapper reads no game id.
    `toLevelLeaderboard()` builds the board of a level.
    `ApiClient.globalLeaderboard()` and `levelLeaderboard()` implement `LeaderboardApi`.
    **The presenter.**
    `LeaderboardPresenter` in `src/adapters/leaderboard-presenter.ts` follows MVP, as the level selector does (decision 63).
    It keeps both use cases behind the `UseCase` port, the request of its screen and the texts of one language, and gives each `LeaderboardViewModel` to its view with `attach(view)`, `detach()`, `viewModel()` and `onOpen()`.
    The view model holds the title, the label of the back button, one `LeaderboardRowView` per row (the rank as text, the username cut to 16 characters, and the record as one text, such as «3 estrellas · 12 movimientos · 0:45»), and an optional loading text, text of an empty board, error text and label of the sign-in button.
    Its `Record<FailureCode, TextKey>` asks the player to sign in for `sign-in-required` and `session-expired`, and only then the view model has `signIn`.
    The texts live under `leaderboard.<part>` in the catalog.
    `useLeaderboard(gameId, levelId, levelNumber)` keeps the presenter for the life of the screen, and `CompositionRoot.leaderboardPresenter(gameId, levelId?, levelNumber?)` builds it over the two use cases, which the root builds once through `decorate()` over the one `SessionManager` and one `ApiLeaderboardGateway` with the one `ApiDtoMapper`.
    Since #482 the title of the board of a level names the level by its number on the level selector: the selector passes the number that it shows in the route parameter `levelNumber`, so the player sees the number that they chose and no second list is read.
    With no positive whole number the title is the catalog text alone, and it never shows the level id.
    Since #478 the hook calls `onOpen()` each time the screen gains the focus, with `useFocusEffect` of Expo Router, and `onOpen()` shows the loading state before it asks for the board, so a player who comes back from the sign-in sees the rows.
    `attach()` and `detach()` stay tied to the life of the screen.
    A root with no secure storage, the web build (#466), gives a `LeaderboardPresenter` with no boards: its view model has the `notice` of decision 65 and no loading text, no error and no `signIn`, and `onOpen()` reads no board.
    A root with the secure storage and no transport throws a `RangeError`.
    **The contract.**
    The pact holds `the global leaderboard of a game` and `the leaderboard of a level`, with the provider state `several accounts have results on a stored level` of hexablock-api#151, `a leaderboard with a refused token`, which answers 401, and `the leaderboard of a level that is not stored`, which answers 404.
    View 3.7, the maps of Parts 3 and 4, views 3.1, 3.4, 4.2 and 4.4 and the layer view `layers-1-clean` of [layers.md](layers.md) draw the classes of #47.
68. **Bundled levels and backend levels: `ApiLevelRepository`, `CombinedLevelRepository`, DS-11 and the unavailable levels (#48, #307, APP-FR-15).**
    APP-FR-15 and A6 ask that the bundled levels always work offline, and that the levels of the backend add to them or replace them.
    **The backend repository (the decision of the autonomous queue of 2026-11-27 on #48, option B).**
    `ApiLevelRepository` in `src/adapters/api/api-level-repository.ts` implements `LevelRepository` over the transport interface `LevelsApi`, whose `getLevels()` gives the answer of `GET /v1/levels` (decision 22).
    The route has no guard, so the request sends no token.
    The adapter keeps the last good answer in memory and writes nothing to the device.
    `list()` and `unavailable()` answer from that answer at once, and before the first good answer the adapter holds no backend level.
    Each call also starts one refresh when none is in flight, and one request serves every call that comes while it is in flight.
    So `ListLevels` sends one request for `list()` and `unavailable()`.
    A failed refresh keeps the last good answer: a request that fails and a whole answer that the app cannot read, such as a body with no list of levels, both count, and each writes one `failure` entry through the `Logger` port (#484, LVL-17).
    The entry has `useCase: 'ApiLevelRepository'`, the name of the adapter class, the code `load-failed` and the caught value as its cause, as the entry of `LocalProgressRepository` has (#474).
    The root gives the adapter the one `Logger` of its drivers, and `orNone()` of `CombinedLevelRepository` writes no entry, because the adapter catches the failures of its own refresh.
    The log tells a backend with no level from a refresh that fails. The player sees no new text, and the bundled levels still come.
    A row of the answer that `levelDefinitionOf()` or `LevelId.of()` refuses no longer fails the refresh (#484, option changed from #48).
    The adapter leaves that row out, writes one entry for it in each refresh, and keeps the other rows, so one row that this build cannot read never hides the other backend levels and the unavailable section.
    It keeps no older copy of the row, because each good answer replaces the last one.
    When the `gameId` and the `levelId` of the row are readable, the adapter lists the level as unavailable, the state that the port defines for a level that the source names and cannot give, and a bundled copy of the same level still wins through `ChooseLevelCopies`.
    An entry of `unavailable` that cannot be read is left out and logged too.
    The adapter keeps its copy in memory only, so after a restart with no network the backend levels are gone and the bundled levels play.
    The composition root starts one refresh when it builds the adapter.
    So no use case waits for the network, and D27 stays true as written: a new backend level appears on the next open of a screen, not on the first.
    A level of the answer is in the shared level format of a level file, so the adapter reads it with `levelDefinitionOf()`, as `BundledLevelRepository` reads a file, and `ApiDtoMapper` maps no level.
    The adapter compares the text of the `gameId` of each row, so a row of a game that the app does not know is no error.
    `ApiClient.getLevels()` of layer 4 implements `LevelsApi` with `answerOrFail`: an answer other than 200 rejects with an `ApiFailure` with its status, and no answer with an `ApiFailure` with no status.
    Its request stops after `LEVELS_TIMEOUT_MS`, 5 s, the shorter of the two limits of the client (#465), because `fetch` of React Native can wait with no end.
    That limit only frees the request: no screen waits for it.
    Option A kept that 5 s wait in `ListLevels`, `ListAchievements` and `StartGame`, and it broke D27.
    Option C raced one first request against a short timer, so the first screen still waited and the timer had no owner.
    **The join.**
    `CombinedLevelRepository` in `src/adapters/combined-level-repository.ts` is one repository that joins two sources of the same port.
    It takes no pattern name (#546): its two repositories are fixed, `bundled` and `backend`, and it keeps no list of children.
    Option rejected: to call it a Composite, because D20 of [REQUIREMENTS.md](../REQUIREMENTS.md) keeps Composite in the piece and figure shapes only (decision 36).
    That name would weaken D20, and a class with no list of children is hard to defend as a Composite.
    The composition root gives it `BundledLevelRepository` and `ApiLevelRepository` when its drivers hold the transport `api`, and a root with no transport keeps `BundledLevelRepository` alone.
    The bundled levels always come, and a backend repository that rejects counts as a backend with no level, so `ListLevels`, `ListAchievements` and `StartGame` never fail with the network off.
    The repository compares no version and picks no copy: it reads the two sources and gives their copies to the domain service `ChooseLevelCopies` (see «The owner of the choice of a copy» below).
    A backend level whose id no bundled level has adds a level after the bundled levels.
    When both hold a copy of one level id, the backend copy takes the place of the bundled copy only with a higher version, so an equal version keeps the bundled copy (DS-11). `LevelDefinition.replaces()` compares the two versions.
    Each copy keeps its own `order`, and `LevelStatus.ofFigure()` sorts the levels of a figure by it.
    The sort is stable, so a bundled level comes before a backend level of the same order.
    A backend level joins the chain of open levels (S3-12) and the goal of `fit-all`, which asks for every level of the game.
    Both follow the list that the adapter holds when the use case runs, and `test/application/backend-levels.test.ts` pins both.
    `ListAchievements` reads one list per game in each call, and following the current list between calls is intended.
    `StartGame` also reads one list per start, and the running game keeps the played copy until the next start (STA-06, #523, decisions 59 and 61).
    **The owner of the choice of a copy (#558, #564).**
    By the layer rules, a business rule does not live in a repository of layer 3.
    Until #564, `CombinedLevelRepository.list()`, layer 3, picked the copy of a level (LVL-12 in section 12 of [REQUIREMENTS.md](../REQUIREMENTS.md)) and kept the bundled levels when the backend failed or did not answer (LVL-13).
    Since #564 the domain service `ChooseLevelCopies` in `src/domain/progress/choose-level-copies.ts`, layer 1, owns that choice (decision 52).
    Its one method `choose(bundled, backend, unavailableOnBackend)` takes the bundled copies, the backend copies and the ids of the unavailable backend levels, and gives the levels and the unavailable ids that the player gets.
    It keeps every bundled level, takes a backend copy only with a higher version, adds a level that only the backend has after the bundled ones, and drops an unavailable backend level that has a bundled copy.
    `LevelDefinition.replaces()`, layer 1, only compares two copies.
    `CombinedLevelRepository` only reads the two sources, counts a backend that fails as a backend with no level, and asks the service.
    The service stays behind the `LevelRepository` port, because three consumers read the joined list through it: `ListLevels`, `ListAchievements` and `StartGame`.
    A move into one use case would leave the other two out.
    The cases of the rule enter through the service in `test/domain/progress/level-copy-choice.test.ts`.
    **The unavailable levels (#307).**
    The answer names each stored level that breaks a rule in `unavailable` (hexablock-api#147).
    `LevelStatus` stays a closed set of three, so the port has `unavailable(gameId)`, and `ListLevels` returns `LevelList`: the summaries of the figure in `levels`, and apart from them the `LevelId` of each unavailable level of the game in `unavailable`. Since #679 the list also holds `stars` and `completed`.
    An unavailable level has no figure and no order, so it is in no chain.
    `ChooseLevelCopies` drops an unavailable level that has a bundled copy: the bundled copy wins, and the player plays it (the decision of 2026-11-27 on #307).
    The level selector shows each other unavailable level in a section at the end of the list of the game, by its id and with the text `levels.status.unavailable` («No disponible», «Not available»), with no button of a leaderboard, and a press does not start it.
    `StartGame` cannot start it either: no repository gives its definition, so the call gives `level-not-found` (#706).
    The app shows no code of the broken rule.
    Option rejected: a fourth `LevelStatus`, because it changes `ofEach()`, `ListLevels` and the goals of the achievements (notes of #307).
    **The contract.**
    The pact holds `the stored levels`, `GET /v1/levels` with the provider state `a level is stored` of hexablock-api#151.
    It pins the shape of each level with a type matcher, so a level that the backend stores later still matches.
    Since #485 the pact pins `unavailable` too: a second interaction with the provider state `a broken level is stored`, in `test/contract/health-contract.test.ts`.
    The unit tests of `ApiLevelRepository` and the generated type `LevelsDto` cover it as well.
    Views 3.3, 4.2 and 5, the maps of Parts 3 and 4, flow 3 and the layer view `layers-1-clean` of [layers.md](layers.md) draw the classes of #48 and #307.

69. **The session aspect, `SessionAspect`, and the aspect chain of each use case (#481, #344, #517, APP-FR-12, APP-NFR-11).**
    The decision of odjaramillo on 2026-11-28 on #481 is option A, reformulated: the planned authorization aspect becomes a class of the code, `SessionAspect`.
    The app does not authorize: the backend checks the token.
    The app requires a session before a use case that needs one, and it clears the session when the backend rejects the token.
    So the check of the session lives in `SessionAspect`, not in the use cases.
    `SessionAspect` in `src/application/aspects/session-aspect.ts` extends `UseCaseAspect` and keeps the `SessionStore` port and a `SessionNeed`, `required` or `optional`.
    With `required`, a call with no session gives `sign-in-required`, and the use case and its backend do not run.
    A session that cannot be read lets the call through, so the use case gives its own failure, for example `leaderboard-failed`.
    With either need, `SessionAspect` reads the session before the call, and a result with `session-expired` calls `SessionStore.clear(refused)` with that session (#479, SES-04).
    `clear()` keeps the owner of the progress (decision 66), and it forgets the token only when the store still holds the refused session, compared with `Session.equals()`.
    So a late 401 never removes the token of a player who signed in again during the call.
    The store owns the state, so the comparison and the removal stay in one place.
    When the first read fails, the aspect holds no refused session and clears nothing: the backend refuses the token again at the next request.
    **The limit of the comparison (#479).** A store with no queue would keep a small window between its read and its write.
    `SessionManager` has none: since #658 `write()`, `clear()` and `signOut()` run in turn, and `clear()` compares and forgets inside one turn.
    A request that answers after a sign-out of the same session still finds no session and changes nothing.
    A clear that throws still gives `session-expired`, because the backend refuses the token again at the next request.
    **The aspect chain of each use case, from the outside in (#344).**
    The composition root builds each chain through `decorate()`, and `wrapInAspects()` puts the first aspect outside.
    `GetGlobalLeaderboard` and `GetLevelLeaderboard`: `LoggingAspect`, `SessionAspect` with `required`, the use case.
    `SyncProgress`: `LoggingAspect`, `SessionAspect` with `optional`, the use case.
    The need of `SyncProgress` is `optional`, because a sync with no session succeeds and sends nothing (D27).
    Each other use case: `LoggingAspect`, then the use case.
    These are `StartGame`, `ApplyMove`, `UndoMove`, `RedoMove`, `PauseGame`, `ResumeGame`, `ReadPlayTime`, `PreviewMove`, `EndSavedGame`, `FindSavedGame`, `ContinueSavedGame`, `KeepSavedGame`, `StartNewGame`, `ContinueOrStartGame`, `OpenGame`, `FinishGame`, `ListLevels`, `SaveProgress`, `LoadProgress`, `ListAchievements`, `CountMoveEvent`, `Register`, `Login`, `LoadAccount` and `SignOut`.
    The root builds a `FinishGame` for each game session through `decorate()` (#518). It saves through the decorated `SaveProgress` of its game and figure, lists through the decorated `ListLevels` and builds its pending sync over the decorated `SyncProgress`, so each of these calls keeps its own chain.
    `SaveProgress` and `ListLevels` need no session (D27), so they get no `SessionAspect`.
    Why this order: the log sits outside the session check, so a call that the session rejects leaves one `failure` entry with the code `sign-in-required` and its duration.
    This is the decision of the product owner of 2026-11-23, APP-NFR-11 and the row LOG-01 of [REQUIREMENTS.md](../REQUIREMENTS.md), which replaced the summary row «Log each call, rejected calls included» (#576).
    With the session check outside, a rejected call would never reach the log.
    `SessionAspect` wraps the use case itself, so it stops a call with no session before the use case and its backend run.
    It also sees the result of the use case first, so it clears a refused session before `LoggingAspect` writes the `session-expired` entry.
    The use case is the inner end of each chain.
    No aspect of a chain runs a use case a second time: #46 delivered the sync with no such aspect.
    `test/infrastructure/composition-root-session.test.ts` checks through the root that a board read with no session calls no backend and leaves one `sign-in-required` entry.
    With `required` removed from both leaderboard chains, that test fails: each entry then has `leaderboard-failed` (#517).
    The use cases no longer clear the session: `readBoard()` and `SyncProgress` only give `session-expired`.
    Each use case still reads the session for its token, because its gateway needs it, so a call reads the session twice.
    Since #517 `SessionAspect` is the only owner of the rule «a leaderboard needs a session», row LEA-01 of section 12 of [REQUIREMENTS.md](../REQUIREMENTS.md).
    No use case checks the rule a second time, so the code `sign-in-required` has one source.
    The session can still disappear between the read of the aspect and the read of the use case.
    Then `readBoard()` has no token, so it gives `leaderboard-failed`, the code of a session that cannot be read, and calls no backend.
    So the race stays covered, with no rule of its own.
    Option B would remove the planned aspect from the README, this file and the views, and keep the check of the session in each use case.
    Option B was not chosen.
    View 3.1 draws `SessionAspect` as a class of the code, and views 3.4 and 3.7, the map of Part 3 and view 4 of [extensibility.md](extensibility.md) name it.

70. **The game architecture: Clean Architecture with the turn-based patterns of _Game Programming Patterns_ (#494, APP-NFR-10).**
    APP-NFR-10 accepts Clean Architecture plus an architecture made for games, when the team cites its reference and documents it.
    The reference is Robert Nystrom, _Game Programming Patterns_, in its web edition (<https://gameprogrammingpatterns.com/>).
    The app is a turn-based game: its state changes only when a move arrives through `GameEngine.tryPlay()`.
    So the app keeps the four layers of [layers.md](layers.md), and the choice adds no layer and no class.
    Why the app cites the reference and adds nothing (#631): the citation that APP-NFR-10 accepts records the game side of a design that the code already has.
    Command, State and Observer are patterns that statement §3.3 already asks for, so their classes exist, and the book gives them a reason in terms of games.
    A new layer or class for the citation would have no work to do: no rule of the game needs work between two moves, and the timer of a level only reads the `Clock` (decision 19).
    The app uses three patterns of the book: Command (view 3), State (view 1) and Observer (views 1, 5 and 4.3).
    Layers 1 to 3 have no Game Loop and no Update Method, because the app has no game time apart from the moves.
    They have no Event Queue, because `ApplyMove` publishes the events of a turn in the same call (decision 29).
    Layer 4 has frames and timers, and a library or a timer drives each one: Reanimated plays the animation of a move (#293, decision 71), the sound player plays the music in a loop (#50), `usePlayClock()` reads the level clock once a second (#685), and `AudioManager` delays the sound of each step of a move with a timer (decision 71).
    None of them changes the state of a game, and no class of the team is a game loop.
    The section «Game architecture» of [layers.md](layers.md#game-architecture) gives the reason for each chapter.
    The decision of the team of 2026-12-08 gives the architecture made for games of the app its name: four points, and the patterns of the book support them.
    The engine knows no time and no screen: `GameEngine.tryPlay()` resolves a whole move at once, and the animation runs afterwards in layer 4 and changes no state.
    Chance is repeatable: the same `Seed` gives the same game.
    One generic engine runs four variants that plug in through `IGameRules` and `IVariantFactory`.
    The shape of the board is apart from the rules: a topology gives the cells, and the rules are generic in the coordinate.
    So the team no longer asks the professor whether the catalog of chapters counts as «an architecture made for games» (#494).
    The section «Game architecture» of [layers.md](layers.md#game-architecture) lists the four points with their files.
    Option rejected: an Entity Component System, because a board of a few dozen cells needs no speed of many objects, and its plain data breaks the private fields of the domain.
    Option rejected: the framework boardgame.io, because it would own the game state and the turns, and layer 1 would depend on a package.
    The section «Considered and not used» of the [README](../../README.md#considered-and-not-used) gives both reasons.
71. **The animation of a move comes from the events of its turn (#293, slices 1 and 2).**
    A move replaced the board at once, with no motion, and the team prototype animates each move.
    The answer of an accepted `ApplyMove` already carries the events of the turn in `MoveResult.events` (#189), so the animation reads them, and no use case changes.
    The optional `StateMapper.animationOf(events, before)` of layer 3 turns the events into `AnimationStep` values, in the order of the events: `snap` (a placed piece snaps into its spaces), `wave` (the cleared spaces go one after the other) and `shake`.
    `LinesStateMapper` gives one `snap` from `PiecePlaced` and one `wave` from `LinesCleared`, and it reads each event with `deliverTo()` (rule R-no-delivery-call).
    `PiecePlaced` is new (decision of the events of a move, #361): `LinesCleared` exists only when a line clears, so a placement that cleared nothing gave no space to snap.
    `GamePresenter` gives each answer of a use case a new `BoardAnimation` in `GameViewModel.animation`: a turn number and its steps.
    A rejected move (`move-rejected`) gives one `shake` and keeps the board; an undo, a redo, a start and any other failure give a new turn with no step.
    Why the steps come from the events: no presenter and no screen compares two boards. A comparison cannot tell a slide from a merge, or give the order of the Sort transfers of slice 2, and an event is a fact of the turn that a use case test can check.
    Layer 4 writes the motion: `GameStage` gives `BoardView` a `BoardMotion` from `useBoardMotion()` of `board-motion.tsx`, which plays the steps with `react-native-reanimated` and chooses each timing (the wave is 40 ms apart after the snap). Layer 3 says what moves and in which order, and nothing of the motion.
    A new turn ends the running animation at once: each animated value goes back to its rest, the end of the move, and then the new steps start. So the player never waits, and a move during an animation plays at once.
    `useBoardMotion()` reads the reduced-motion setting of the system with the hook of `reduced-motion.ts` of layer 4 (`SystemReducedMotion`, #714), which imports only React Native. Since #825 `GameStage`, the drag of a piece and the swipe read it there too, so every step of the four games has one reader. The effects and the screen scenes of `ui/motion.ts` (#679) keep the hook of Reanimated.
    `BoardMotion` is an interface of `board-view.tsx` with no import of the library: Reanimated cannot load under Jest, and the move controls of the root draw a `BoardView` for their tray previews, so only the route of the game screen loads it. With it on, no motion starts, and the board shows the end of each move.
    Option rejected: steps built by `GamePresenter` from the cells of two answers, because that compares two boards.
    Option rejected: events from `UndoMove` and `RedoMove`, because an undo records no event (decision of the events of a move): the board shows their end with no motion.
    Slice 2 added the events of the Sort cascade (`StackPlaced`, `RunTransferred`) and of the Merge slide and new tile (`TilesSlid`, `TileAdded`), and three steps: `bump` (the spaces grow and come back), `slide` (each tile slides from its space `from` to its space `to`) and `pop` (a new tile pops in, with the step after it).
    `SortStateMapper` gives a `snap` of the placed stack, then for each transfer one `travel` of the run (#857) and one `bump` of the stack that receives it, and one `wave` of one space for each cleared stack, in the order of the cascade.
    `FitStateMapper` gives one `snap` from `PieceFitted`, so a Fit piece snaps into the figure as a Lines piece and a Sort stack do; a remove move gives no event and no step.
    `MergeStateMapper` gives a `slide` with the moves of `TilesSlid`, a `pop` of the cell of `TileAdded` and, last, one `bump` of the cells of the merges, so the new tile pops in while the merged tiles bump, as in the prototype.
    `move-timing.ts` of layer 4 gives the start of each step from the step before it: a snap drops the piece 18 points from a scale of 1.12 into its space in `dur-fast` (160 ms) with `ease-bounce`, as `hx-snap` of the prototype, where slice 1 grew it from 0.6 in 180 ms, and holds the next step that long; a slide and a bump take `dur-fast` (160 ms), the travel of a Sort run takes `dur-base` (280 ms, #857), the step after the bump or the clear of a Sort cascade waits `dur-base` (280 ms) and the pop takes `dur-sign` (560 ms) and holds nothing. A sliding tile is lifted over the other spaces with `BoardMotion.raised()`, which answers how high a space stands: 0 at rest, 1 while a swipe pulls its tile (#825) and 2 while it slides. The pull reads `CellRenderer.follows()`, so a tile follows the finger and a free space stays.
    The board shows the end of the move during the motion, so a merged tile slides with its new number. A Sort cascade is the exception since #857.
    **The travel of a Sort run (#857).** The board showed the end of the cascade at once and only bumped the receiving stacks, so the player could not tell which tiles moved where.
    Now each run leaves the top of its stack, crosses to its neighbor in an arc and lands on top of it, one transfer after the other, and each stack of the cascade keeps its tiles until its run leaves, until a run lands on it or until it clears.
    The step `travel` names the space `from`, the space `to` and the `view` of the part that moves. Any step may also carry `held`: the view that some spaces show until the step starts. Both name a cell view, so `AnimationStep` and `BoardAnimation` take `TCellView` and stay generic over the variants.
    `SortStateMapper` builds the held views: it starts with the cells that the screen showed before the move, the second parameter `before` of `animationOf(events, before)`, and plays the events on them. `StackPlaced` gives the stack that it puts and `RunTransferred` gives the run that it moves, so the mapper repeats no rule and compares no two boards. It takes the topology of the figure for the key of a space, as `FitStateMapper` does. `GamePresenter` gives the cells of its last view model as `before`.
    `useBoardMotion()` plays them with `run-travel.tsx`: the parts of one cascade read their times from clocks that start in the same commit, so a run lands in the frame where its stack takes it, and the first frame already shows the held views. `BoardMotion.space()` takes the cell view and the drawing, so a space can draw an older view, and `BoardMotion.travels()` draws the runs over the spaces.
    The optional `CellRenderer.restsOf()` says where the run lies on the stack that it leaves and on the stack that takes it. `SortCellRenderer` gives it, because it owns the height of a tile in a stack, so the motion only moves between the two places.
    The clear plays its wave and its sound after the run that filled the stack lands, and the result sign waits for the longer motion, because all of them read `startsOf()` and `lengthOf()`. A transfer still plays no sound. With reduced motion on, no run travels and no view is held, so the board shows the end of the move.
    Why the events carry the stack and the run, and not a count: the state after the turn cannot give them when the cascade goes on, and a drawing needs the colors too.
    Option rejected: the travel over the board of the end of the move, because the tiles would already lie on the receiving stack while the run flies to it.
    Option rejected: the `slide` of Merge for a run, because it moves the drawing of a whole space, and the old tiles of both stacks must stay.
    `AudioManager` plays the sound of a step of a move when the step starts, with the same `move-timing.ts`, so the sound stays in step with the board: each new answer starts its timeline and drops the waiting sounds of the move before it. An undo and a redo end the motion of the board at once, so `GameStage` calls `ScreenServices.dropMoveSounds()` for them, and the waiting sounds of the move before them never play.
    Since #699 the state mapper of each game names the sound of a step, and `AudioManager` names no event class of a variant. An `AnimationStep` carries an optional `cue`, a name of the closed set `StepCue` of `state-mapper.ts` (`place`, `lines-cleared`, `tile-merged` and `stack-cleared`). `LinesStateMapper` puts `place` on its `snap` and `lines-cleared` on its `wave`, `FitStateMapper` puts `place` on its `snap`, `SortStateMapper` puts `place` on its `snap` and `stack-cleared` on each `wave`, and `MergeStateMapper` puts `tile-merged` on its `bump`. A transfer, a slide, a pop and a shake carry no cue and play nothing. `GameStage` hands the steps of each new animation turn to `ScreenServices.playCues()`, which calls `AudioManager.playCues()`, and `AudioManager` plays each cue when its step starts, under the one mute. A cue is a `SoundEffect` of layer 4, so a name that the player does not know fails the typecheck.
    The only event that `AudioManager` still hears is `GameEnded`, which plays a victory or a defeat. `ApplyMove` publishes it before the screen shows the answer, so `AudioManager` keeps it until `playCues()` gets the steps of that answer, and then plays it when the last step ends, with `lengthOf()`.
    Why: before #699 the same list of events lived twice, in the four `animationOf()` and in three functions of `AudioManager`, and an event that only one of them knew made a sound out of step or none, with no failure. Now one place for each game says what moves and what sounds, and a new variant edits only its own state mapper. One slide that makes several merges plays one `tile-merged`, where one event for each merge played one sound for each merge at the same time.
    Option rejected: a capability of the event, like `CountsForAchievements` of decision 60, because it needs a vocabulary of sounds in layer 1, and the type `SoundEffect` is of layer 4. It would also keep the second list of steps in the mappers.
    Option rejected: a check that makes the two lists agree and keeps both, because it removes no copy.
    Since #294 the first step of a move of Hexa Lines, Hexa Fit and Hexa Sort plays `place`, and `AudioManager.invalid()` plays `invalid` for a move that the game refuses: the drag calls it through `ScreenServices.invalid()` for a release on a red place, and `GameStage` calls it with the sign of a rejected move. Both effects come from the prototype, live in `assets/audio/` with the others, and share the one mute.
    The result sign waits for the end of the last move: `lengthOf()` of `move-timing.ts` gives the time from the answer to the end of its last motion, the wave with the flash of its last space. `GameStage` gives it to the route of the game as each new animation turn shows, and `useResult()` holds the victory or the defeat sign until then. `GamePresenter` shows the move before it gives it to the result presenter, so the time is known when the result comes. `GameEnded` plays at that time too, after the effects of the move. With the reduced-motion setting of the system on, every effect plays at once and the sign does not wait.
    Option rejected: a sound played by the board motion of the screen, because the sound would then have two owners, the audio Facade and the screen, and its mute two paths. The cue of #699 keeps one owner: the screen only hands the list of steps over, and `AudioManager` plays under its one mute.
72. **The preview of a dragged piece asks the rules through `PreviewMove` (#291, slice 2).**
    While the player drags a piece of Hexa Lines or Hexa Fit, or a stack of Hexa Sort, the board shows the spaces that the piece would cover, green when the rules accept the place and red when they reject it (statement §1.1, the team prototype).
    The screen repeats no rule (decision 14), so it asks the rules through a use case: `PreviewMove` of layer 2 takes the moves of one drop in order of preference and answers the position of the first move that `GameEngine.accepts(move)` takes, or none (#715). The answer is a `MovePreview`, whose `accepted` is that position or `undefined`.
    Since #825 its `cleared` holds the spaces that this move would clear, from `GameEngine.spacesClearedBy()`, so the board marks the lines that a drop of Hexa Lines completes. It is empty in the three other games, whose preview marks no cleared space.
    `GameEngine.accepts()` asks `IGameRules.accepts()` on a copy of the state while the phase takes a move, so a paused or ended game answers no (GEN-09). `BaseGameRules.accepts()` answers `isValid()`, and `TimedRulesDecorator` passes it to its inner rules (decisions 19 and 21).
    It changes nothing: the state, the score, the phase, the undo history, the events and the clock stay as they were. Its cases enter through `PreviewMove` in `test/application/preview-move.test.ts`, the choice among several moves included: the first accepted move, and none.
    Option rejected: a turn on a copy of the engine or of the state, through `playTurn()`. `TimedRulesDecorator` starts the level clock when it accepts a turn, so a preview would start the time of a level before the first move.
    Option rejected: full lines found by layer 3 or 4 from the cells of the view, because it copies the rules LIN-09 and LIN-10 of layer 1 for each figure.
    Option rejected: a check of the free spaces in layer 3 or 4, because it copies the rules of each variant and misses the rules that are not about free spaces, such as the shape of a Fit level.
    The root builds one `PreviewMove` per game and figure through `decorate()`, as every other game use case (decision 69).
    `GamePresenter.onPreview(intents)` turns each intent of the controls into a move with the `MoveMapper` of the game, as `onMove()` does, and answers the `MovePreview` of `PreviewMove`, or `undefined` when it cannot tell: no game of the screen in play, the pause sign open, or a failure, which the log keeps. The answer goes back to the caller and changes no `GameViewModel`, because the drag lives only in the screen.
    **The drag runs on the UI thread (#825).** The pan gesture, the copy and the search of the place are worklets over shared values. `dropSpacesOf()` of layer 3 gives each space as plain data: its center, its outline and the spaces that take the part when the pointer is on it. `placesAt()` of `drop-lookup.ts` reads these data on the UI thread at each movement, and on the JS thread for the release. The drag calls the JS thread only when the list of places changes, so only then React draws and the rules answer.
    `GameStage` gives the controls `dragArea()` and `swipeArea()`, as it gives them `board()`. So only the stage loads `PieceDragArea` and `SwipeArea`, which load the animation library, and the controls of the root still load under Jest.
    Option rejected: the controls import `piece-drag.tsx` themselves, because the composition root loads the controls and Reanimated cannot load under Jest.
    The board is measured once, when the drag starts. An answer that comes after a newer question, or after the release, paints nothing, and with no answer of the rules the board shows no color, so no old color stays on the board.
    The spaces of the preview come from `coveredBy()` of layer 3: the space whose center is the center of a cell of the part, with the origin of the part on the space under the point. It reads only `BoardLayout`, so it serves every figure.
    `BoardView` draws the piece itself in the spaces where it would land, with the cell renderer of the game (#825). A place that the rules accept has a green ring. A place that they reject is paler, with a red ring and a cross, so the color is not the only sign. The spaces that the drop would clear have a third mark, a yellow ring with a white stone. Until #825 each space had a flat green or red piece at 55 % opacity, so the player saw the color and not the piece. The board asks no figure and no game. `BoardMotion.preview()` shakes a red preview with the shake of a rejected move, and with the reduced motion of the system on it does not shake.
    While the preview shows, the copy of the part hides, as in the prototype, so the player sees where the part goes. With reduced motion on, the drag draws no copy, and the preview still shows.
    After a release that plays nothing, on a red place or outside the board, the copy goes back to its place in the tray in 120 ms (#825). After a release on a green place the preview stays until the board shows the move, so the piece does not blink.
    A release plays the intent of the place that the rules accepted. A release on a red place plays no move, and the red shake has already told why; a release where the screen could not tell plays the intent, and the rules decide it, as with no preview.
    A release on a red place plays the sound `invalid` through `ScreenServices.invalid()` (#294, decision 71), and the sound of a placed piece comes from the cue of its step (#699).
    **The two limits of the first part (#291, the reviews of its pull request).**
    Two fingers: `PieceDragArea` holds one drag at a time. While a finger drags a part, a second finger takes no part, and its moves and its release change nothing, so the copy never jumps between two fingers and no second drag plays a move with no copy.
    The triangle board: a press on a down triangle plays on the up triangle at its left, through the step of the figure in the move mapper, while the copy of a Lines piece put its origin on the down triangle. Since this part the preview decides the place. Each part names its anchor, the cell that the space of a press takes: the origin of the figure for Lines, and the origin turned by the rotation step for Fit, which `fitAnchorAt()` of the registry gives. `dropSpacesOf()` of layer 3 gives for each space the spaces that can take the anchor near it: a space whose outline is the outline of the anchor. On hexagons and squares that is the space under the point. On triangles a space that points the other way gives its neighbors that can take it, the nearest first, and the drag gives all of them to `PreviewMove` in one call, so one pointer position writes one log entry (LOG-01). The rules choose the first that they accept: it is green, and a release plays there; with none, the first is red, and a release plays nothing. The screen finds the places and paints the answer; the choice among the places is the rule of `PreviewMove` (#715). `coveredBy()` moves the cells of the part by the step from the anchor to that space, which moves each cell onto a cell of the same shape. So the spaces of the preview are the spaces that the move covers, and the move plays where the player sees it. A Sort stack has no anchor: a stack takes any space, so it covers the space under the point.
    Option rejected: a branch on the figure in the controls or in `BoardView`, because the outline of the layout already tells which spaces can take the anchor, and rule R-no-variant-in-board-and-ui keeps the board free of figures and games.
73. **The mark «value object» leaves the documents, and APP-NFR-25 is scoped (C8, decision of the team of 2026-12-08).**
    A member of the team reports that the professor, on hearing that the app has value objects, asked what the app needs them for.
    No recording holds it.
    The team decided that option C of #497 (decision 52) also covers the mark «value object»: no box and no document of the app carries it.
    No new mark replaces it, and the marks that exist stay: `«factory»`, `«repository»`, `«port»`, `«aspect»` and the others of the paragraph of the stereotypes.
    A class that holds a value stays when it guards a rule of the game or has behavior.
    The question for each class is: if the class goes and the primitive stays, which rule of the game has no owner?
    APP-NFR-25 is scoped to that answer, and C8 of §11 of [REQUIREMENTS.md](../REQUIREMENTS.md) records the closure.
    `MergeTile` stays: it guarantees a power of two and knows how to merge.
    `BoardId`, `GameStateId`, `LevelTimerId` and `CoordKey` stay too (decision of the repository owner of 2026-12-09, #776), because each one guards a rule.
    The three ids give each part with identity an id of its own, and they stop the code from passing one id where another is expected (decisions 7, 26 and 50).
    `CoordKey` orders keys the same way on every device for the tie rule of #56, and `sameKeys()` compares two key lists in any order (decision 44).
    The change is a change of documents: no file of `src/` changes, no gate changes, and the API does not change.
    Since #775 the decisions above describe each class without the words «value object»: they say what the class is, such as an immutable class, a typed id or a class that guards a rule, and no mark follows from those words.
    The team redrew the class views in `classes/views/` on 2026-12-08: no box and no legend of a view carries `«value object»`, and an interface that carried it keeps `«interface»` and its other marks.
    A box that carried only `«value object»` now has no stereotype line, as the other boxes of a pattern have none (decision 23).
    `classes.drawio`, `classes/text/`, `classes/d2/` and `all-classes.png` were generated again from the views, and the notes of the views no longer call a class a value object.
    Since #776 no comment of `src/` and `app/` carries the mark either, and `test/docs/no-value-object-mark.test.ts` reads those comments.
74. **A plate takes the place of the dashed frame, and no mark says «planned» (decision of the repository owner of 2026-12-12).**
    The course draws an aggregate with a dashed frame.
    The app has no aggregate (option C of #497, decision 52), and its views drew a dashed frame around each pattern and each group, so a reader could take a pattern for an aggregate.
    Now a group of classes has a plate: a soft background with no border and with the name of the group.
    In a view, the label of a design pattern starts with `PATTERN`, for example `PATTERN · STRATEGY`.
    The label of any other group stays as it was, and so does each label of a map, which names a subject of the code first.
    Only an aggregate has a dashed frame, so only the class diagram of the API draws one.
    A reference box and a gray chip have a solid gray border, and the eyebrow still names the view with the members.
    An extension box, a class that the code does not have yet, has a solid border, and its eyebrow says `EXTENSION`.
    The dashes of UML stay: the box of the type parameters, the realization line, and the return messages, the lifelines and the fragments of a sequence diagram.
    The word «planned» leaves the model too.
    The 34 planned marks of #812 were read one by one against `src/` and `app/`.
    The code has 28 of them, and the generator does not read them: they are entries of `confirmed` in [`classes.config.json`](classes.config.json), each one with its reason.
    Four marks were attributes that a screen does not keep, such as `presenter` of `GameScreen`: the views draw the use with a verb, `CALLS`, `RENDERS` or `READS`, and no attribute.
    Two marks were a design that the team did not build, `GamePresenter.onEvent()` and its realization of `GameEventListener`: they leave the views.
    `AudioManager` and `AchievementCounterListener` are the two listeners of the code.
    The gate `test/docs/planned-marks.test.ts` fails on any planned mark, and `test/docs/dashed-boxes.test.ts` fails on a dashed box of a view that holds no type parameters.
    The decisions above keep the words of their day, so one of them can name a frame where its view now draws a plate.

## Render the images

The maps and the views come from the HTML files in [`classes/views/`](classes/views/). Each file holds one inline SVG drawn with the diagram-design skill. Open the file in a browser to see the drawing. The `.png` image next to it is that SVG rendered at scale 2 by a headless browser. After you edit a file, export the image again with `/diagram-design:export-diagram docs/architecture/classes/views/<view>.html --png-only`, then run `pnpm format`. The formatter changes the HTML layout only; the drawing stays the same. Commit each `.html` file together with its `.png` image. When a class is added or removed, update its map and its view in the same commit.

The image of the whole model, [`classes/all-classes.png`](classes/all-classes.png), comes from page 1 of [`classes.drawio`](classes.drawio), not from an HTML file. The PNG export of draw.io fails at this size, so draw.io writes an SVG and a headless browser renders it at scale 1. The class names stay at their size of 12 px. The last step keeps at most 128 colors, which makes the file smaller. Its palette holds the 16 most frequent colors exactly, so white and the fill of each layer stay the same; a plain `quantize(colors=128)` turns the purple of layer 2 into a blue. Run the commands from the root of the repository on Linux. They need the draw.io desktop application, `xvfb-run`, `rg`, Python 3 with Pillow, a headless Chromium whose path is in `HEADLESS_SHELL`, and the face Young Serif: the path of `tools/drawio-clases/fonts` in a clone of `Hexablock-Suite/.github` is in `YOUNG_SERIF_DIR`. None of them is a dependency of the repository. The first commands write a fontconfig file that gives the face to this export only. Without the face, draw.io and the browser draw the text in another serif and give no error, so `fc-match` must print `YoungSerif-Regular.ttf`.

```bash
out=$(mktemp -d)
printf '<?xml version="1.0"?><fontconfig><cachedir>%s</cachedir><dir>%s</dir><include>/etc/fonts/fonts.conf</include></fontconfig>' \
  "$out/fontconfig" "$YOUNG_SERIF_DIR" > "$out/fonts.conf"
export FONTCONFIG_FILE="$out/fonts.conf"
fc-match 'Young Serif'
env -u DISPLAY -u WAYLAND_DISPLAY -u XDG_CONFIG_HOME ELECTRON_OZONE_PLATFORM_HINT=x11 HOME="$out" \
  xvfb-run -a drawio --disable-update --user-data-dir="$out/drawio" -x -f svg -p 1 -b 8 \
  --theme light --embed-svg-fonts false -o "$out/all.svg" docs/architecture/classes.drawio
read -r width height <<< "$(rg -o 'width="(\d+)px" height="(\d+)px"' -r '$1 $2' "$out/all.svg" | head -n 1)"
printf '<!doctype html><body style="margin:0;background:#fff;overflow:hidden"><img src="all.svg" width="%s" height="%s" style="display:block">' \
  "$width" "$height" > "$out/all.html"
"$HEADLESS_SHELL" --no-sandbox --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
  --user-data-dir="$out/browser" --virtual-time-budget=8000 --window-size="$width,$height" \
  --screenshot="$out/all.png" "file://$out/all.html"
python3 -I -c 'import sys
from PIL import Image, ImageChops
Image.MAX_IMAGE_PIXELS = None
image = Image.open(sys.argv[1]).convert("RGB")
colors = [color for _, color in sorted(image.getcolors(1 << 24), reverse=True)[:16]]
rest = image.quantize(colors=112, dither=Image.Dither.NONE).convert("RGB").getcolors()
for _, color in rest:
    if all(max(abs(a - b) for a, b in zip(color, kept)) > 8 for kept in colors[:16]):
        colors.append(color)
palette = Image.new("P", (1, 1))
palette.putpalette([part for color in colors for part in color])
small = image.quantize(palette=palette, dither=Image.Dither.NONE)
for index, color in enumerate(colors[:16]):
    bands = [band.point([255 * (v == part) for v in range(256)]) for band, part in zip(image.split(), color)]
    small.paste(index, mask=ImageChops.darker(ImageChops.darker(bands[0], bands[1]), bands[2]))
small.save(sys.argv[2], optimize=True)' \
  "$out/all.png" docs/architecture/classes/all-classes.png
```

Open the new image and read the names at full size before you commit it. Keep the file under 10 MB.
