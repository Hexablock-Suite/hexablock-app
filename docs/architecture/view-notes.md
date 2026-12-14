# Notes of the views

This page holds the notes of the architecture views, one section per view. The drawings are in [classes.md](classes.md), [flows.md](flows.md), [extensibility.md](extensibility.md) and [layers.md](layers.md).

## layers-1-clean

Image: [layers-1-clean.png](layers/views/layers-1-clean.png)

- Each ring is a Clean layer: layer 4 outside and layer 1 in the center (§4.2). Every arrow points inward or stays inside its layer.
- The ports sit on the edge of layer 2. A presenter calls the input port UseCase, and an outer layer implements each output port.
- Layer 3 may import layer 1 too: the presenters, the state mappers and the adapters read engine values.
- CompositionRoot creates the drivers, the adapters, the use cases and the variant factories once. Layer 4 keeps one rule: only CompositionRootProvider imports CompositionRoot (#411).
- ApiAccountGateway implements AccountGateway since #45, and ApiLeaderboardGateway LeaderboardGateway since #47.
- Since #48 ApiLevelRepository implements LevelRepository over LevelsApi, and CombinedLevelRepository joins it with BundledLevelRepository (decision 68).
- Since #46 ApiProgressGateway implements ProgressGateway, and LocalProgressRepository also implements AnonymousProgress and reads SessionStore for its key (decision 66).
- SessionManager implements SessionStore over SecretStore (#45). CompositionRoot creates it once, and AudioManager the same way (#50, decision 18).
- A saved game: LocalGameRepository inherits from InMemoryGameRepository and keeps each record through KeyValueStore, and LocalPendingScores reads the pending scores (#529, #531).
- LoggingAspect writes through Logger, and no use case imports it. AudioManager implements SoundSwitch (#50), and MERGE\_OFFER of layer 4 implements ContinueOffer (#578).
- PauseGame, ResumeGame, ReadPlayTime and PreviewMove reach the running game through GameRepository, as the other game use cases do (#295, #685, #291, #715).
- Since #565, #467 and #532 AnonymousAdoption moves the stored data of the anonymous owner when a session opens: LocalAchievementCounterRepository also implements AnonymousCounters, and CompositionRoot gives it DeviceSavedGames.

## ad-1-presenter

Image: [ad-1-presenter.png](classes/views/ad-1-presenter.png)

- Each variant registers its own state mapper, cell renderer and move controls: the registry has no default parts. MoveControls is the interface of a Strategy (D3).
- FitStateMapper, FitCellRenderer and FitControls are the parts of Hexa Fit (#175). The view leaves out the parts of Lines and Sort (#174, #176).
- MergeStateMapper, MergeCellRenderer and MergeControls are the parts of Hexa Merge (#177). MergeControls show the undo only, because Merge never redoes (#179).
- GameStage gives the board, play(), undo() and redo() to the controls of the game (#178). LevelSelectorPresenter, AccountPresenter and LeaderboardPresenter (#47) follow the same shape.
- BoardView lives in src/infrastructure/board/, and the figure layouts in src/adapters/board/ (#393). HomePresenter calls LoadProgress for the map (decision 53, #519).
- MoveResult is plain data with no Board (decision 29). A failed Result puts its text in GameViewModel.error (decision 28).
- The view in the payload keeps its fields private, so toPayload() receives its data with deliverTo() (decisions 7 and 29, #245).
- GameScreen and BoardView are React components of layer 4, not classes. MergeControls also take a swipe on the board and, on the web, a key (#292).
- FigureStone and FigureSelector draw the origin cell of a figure, which CompositionRoot.figureShape() gives from its BoardLayout, with CellOutline (#297).
- The GameScreen box stands for the route and the GameStage that it renders: GameStage calls the presenter, reads GameViewModel and renders BoardView and the controls.
- BoardView receives only the cells of GameViewModel, and its six props are public and read-only. MergeControls show the offer to continue of GameViewModel (#578).
- onOpen() calls OpenGame, onContinue() ContinueOrStartGame, onNewGame() StartNewGame and onKeep() KeepSavedGame; GameStage shows the question (#530, #531, #627).
- BoardView gives a BoardTarget to a drag of Lines, Fit and Sort, and preview draws the piece in the place that onPreview() asks the rules about (#291, #825).
- BoardMotion, an interface of layer 4, moves the board and each space (#293) and the runs of a Sort cascade (#857). The board stays still when a screen gives none.
- Since #707 every collaborator of GamePresenter is required: a part that a root may lack is a null object of absent-collaborators.ts (noSavedGame(), NO\_BEST\_SCORE, NO\_ACCOUNT).
- withDefaultAnswers() of state-mapper.ts gives the optional messageOf(), shakesScreen() and animationOf() of StateMapper one default answer: no message, no shake, no step.

## ad-2-repositories

Image: [ad-2-repositories.png](classes/views/ad-2-repositories.png)

- ApiProgressGateway implements ProgressGateway since #46: it sends POST /v1/progress through ProgressApi, and a 401 throws the SyncFailure of session-expired (decision 66).
- The other HTTP adapters of layer 3 implement their layer 2 port: ApiAccountGateway (#45) and ApiLeaderboardGateway (#47, view 3.7).
- Each one keeps the transport interface of its resource, and ApiClient, the driver of layer 4, implements each one. The DTO types come from dto.d.ts.
- ApiLevelRepository keeps the last good answer of GET /v1/levels in memory and answers from it at once. refresh() sends one request at a time and logs a failure (#48, #484, decision 68).
- CombinedLevelRepository joins the two sources, and ChooseLevelCopies of layer 1 keeps a backend copy only with a higher version (DS-11, #564).
- A backend that fails counts as a backend with no level. unavailable() names each backend level that breaks a rule and has no bundled copy (#307).
- LocalSettingsStore implements SettingsStore of view 3.4 over KeyValueStore (#163). No port names a transport type.
- A level result goes to the backend as stars, moves and elapsedMs, the field names of GameResult. SyncProgress sends only the results with a time (DS-5, #574).
- LocalProgressRepository saves the GameProgress of each game as plain JSON under progress:\<user id\>:\<game id\> for the owner, the last signed-in user, and under progress:\<game id\> for the anonymous owner.
- It reads each value with deliverTo() (decision 57, #164). update() runs in one queue per key. As AnonymousProgress it merges progress:\<game id\> into the owner, then forgets it (decision 66).
- LocalAchievementCounterRepository saves the AchievementCounters of each game with a version, under achievement-counters:\<user id\>:\<game id\> for a user and achievement-counters:\<game id\> for the anonymous owner (#363, #467).
- As AnonymousCounters it merges the anonymous counters into a user with mergeAnonymousInto() and sets an unreadable text aside.
- LocalGameRepository extends InMemoryGameRepository and keeps one record per owner under saved-game:\<figure\>:\<game id\> or saved-game:\<user id\>:\<figure\>:\<game id\> (#529, decision 10).
- It implements SavedGame and ContinuableSavedGame, its MoveCodec turns each move into data and back, and a level record holds its played copy (#530, #531).

## ad-3-events

Image: [ad-3-events.png](classes/views/ad-3-events.png)

- The engine records its events, and ApplyMove delivers them to the port after each turn (#233). AchievementCounterListener, which drops GameEnded, and AudioManager listen.
- AudioManager, the audio facade, starts muted and plays the cue of each animation step, the end of a game and the music (APP-FR-10, #50, #294, #699). The root creates it once (decision 18).
- The root builds one GameEventBus, subscribes AchievementCounterListener and AudioManager to it and gives it to every ApplyMove (#362). A listener that throws does not stop the others.
- AchievementCounterListener queues one call of CountMoveEvent per event, and LoggingAspect writes each failed save of the counters as one save-failed entry (#384, #557).
- An event that counts for an achievement implements CountsForAchievements of layer 1 and records its own count, so the listener names no event class (#406).

## ad-4-wiring

Image: [ad-4-wiring.png](classes/views/ad-4-wiring.png)

- The composition root creates each driver and adapter once and injects it. No class has a static instance(), so a test passes its own clock, logger and store (decision 18).
- Not drawn: SystemClock, and DeviceSoundPlayer, the drivers.sounds of AudioManager (#50). Only registered-games.ts names a variant factory.
- buildGameUseCases() creates one InMemoryGameRepository per game and figure and builds StartGame, ApplyMove, UndoMove and RedoMove over it, each in LoggingAspect (view 3.1).
- One GameEventBus goes to every ApplyMove, with AchievementCounterListener and AudioManager (view 4.3). InMemoryGameRepository keeps the root for layer 2 only (decision 29).
- The InMemoryGameRepository of a game and figure also keeps the played copy, and the root builds one SaveProgress over it and the progress repository (#523, decision 61).
- The player chooses a BoardFigure on HomeScreen (#171). Each variant factory of its registry takes its GeometryFactory, and Fit runs only on a figure with a Fit level (S3-08).
- StartGame takes one LevelGameFactories per game and figure (#172), the one LevelRepository and the one LocalProgressRepository, so it refuses a locked level (#397, #523).
- The one LevelRepository (#48, decision 68): with drivers.api, CombinedLevelRepository over BundledLevelRepository and ApiLevelRepository, whose first refresh() the root starts.
- With the store that CompositionRootProvider passes, DeviceKeyValueStore, the root builds ListAchievements (view 3.6) once over the same LevelRepository and LocalProgressRepository (#188).
- registeredAchievements() gives it the seven achievements. Their goals live in layer 1 since #326 and #364 (view 3.6).
- Over the same store, the root builds one LocalAchievementCounterRepository and gives it to CountMoveEvent, which the counter listener calls (#363, #557), and to ListAchievements (#364).
- It builds one LoadProgress over the progress repository, and loadProgress() gives it for every game (#181, #410). A root with no store offers none of them, and asking throws a RangeError.
- It builds ListLevels once over the LevelRepository and LocalProgressRepository, and listLevels() gives it to the level selector (#173).
- It implements ScreenServices: it builds a new presenter for each screen, and the hook of the screen keeps it. A hook sees only ScreenServices (decision 18, #411).
- With ApiClient, the transport, and the SecretStore that CompositionRootProvider passes, the root builds SessionManager, Register, Login, LoadAccount and SignOut once (#45, #462, decision 65).
- The sync (#46, decision 66): LocalProgressRepository takes the same SessionManager, so the key of the saved progress carries the owner, the last signed-in user, and a refused token keeps it.
- With the store, the root builds one AnonymousAdoption over the local repositories, the id of each game and the saved games of the device, for Register and Login (#565, #467, #532).
- With the transport, the SecretStore and the store, decorate() wraps one SyncProgress over SessionManager, LocalProgressRepository in its two roles and ApiProgressGateway.
- ApiProgressGateway sends through ApiClient as ProgressApi, with the one ApiDtoMapper that the account gateway also takes. A root that lacks one of the three drivers syncs nothing.
- gameSession() gives SyncProgress to the FinishGame of each session, and Register and Login take it too (#518). Each use case hands back the pending sync, and its presenter runs it.
- The leaderboards (#47): ApiLeaderboardGateway over ApiClient as LeaderboardApi and the same mapper; GetGlobalLeaderboard and GetLevelLeaderboard (view 3.7) go to LeaderboardPresenter.
- With the local store, the repository of each game and figure is a LocalGameRepository, and the root builds its SavedGameKeeper and EndSavedGame (#529, #531).
- It gives LoadProgress a LocalPendingScores over the same store and every board figure (views 3.2, 3.3 and 4.2).
- Since #530 each StartGame also takes the one SeededRandomSource, and no variant factory takes a random source.
- The root gives the MoveCodec of each game to its LocalGameRepository and builds its saved game use cases, the chains of #627 included (#530, #531).
- Since #707 the root builds the use cases of each game, of the account and of the leaderboards with buildGameUseCases(), buildAccountUseCases() and buildLeaderboardUseCases(), each in its own file. The root keeps the list of what it offers and the order of the wiring (decision 18).
- Since #808 each RegisteredGame keeps the GameKind of its game: LevelGameKind for Fit and Sort, and EndlessGameKind for Lines and Merge.
- The root asks the kind for the GameEnd of FinishGame, the keeper of the saved game, the best score and the route of gameRoute().

## ad-5-moves

Image: [ad-5-moves.png](classes/views/ad-5-moves.png)

- The move controls of layer 4 send a plain intent, such as the index of a tray slot, and the MoveMapper of the game turns it into the move of its variant (decision 14, #405).
- GamePresenter calls toMove() before ApplyMove, so it never names a variant. The game registry pairs the mapper of each game with its move controls, so both name the same TIntent.
- LinesMoveMapper and FitMoveMapper take from the board figure the step from the pressed space to the offset of the move, as the triangle needs (#174, #365).
- MergeMoveMapper keeps the slide ways of the figure, and a way that the figure does not have throws a RangeError (#177). MoveMapper is the interface of a Strategy (D3).
- LocalGameRepository (view 4.2) keeps the MoveCodec of its game. A codec turns a saved move into plain data and back, and the repository names no variant (#530).
- Since #531 Fit and Sort have a codec too. Each Fit move tells its kind to a FitMoveReceiver, so FitMoveCodec asks for no class.
- LevelFileSection keeps the section of one level, and levelDefinitionOf() of its file builds each LevelDefinition. When a level starts, the section reader of its game reads it (decision 24, #525).

## engine-1-turn

Image: [engine-1-turn.png](classes/views/engine-1-turn.png)

- playTurn() is the template method of the abstract BaseGameRules (view 7). GameEngine depends only on IGameRules, so the Strategy stays (D1).
- GameEngine declares TCoord and bounds TState by BoardState\<TCell, TCoord\> & Cloneable\<TState\> in its corner box: the bounded generic of §3.1 (decision 16).
- GameEngine is the Facade of a game (§3.3): MatchId is its identity. start(), tryPlay(), undo(), redo(), replay(), pause(), resume(), goOnFrom() and takeEvents() change a game (decision 26).
- start() runs in any phase. tryPlay(), undo() and redo() run only in the playing phase, and undo() and redo() need a move in the history. accepts() and spacesClearedBy() only ask.
- pause() and goOnFrom() need a started game, and goOnFrom() moves only the clock (#531). resume() and takeEvents() run at any time. replay() needs a new game (view 3, #530).
- The root is the only door: undo(), redo(), canUndo(), canRedo(), offersUndo() and elapsedTime() answer for the history and the timer, and no method returns one (decision 27).
- BaseGameRules.evaluate() and GamePhase.after() also use Outcome, and tryPlay() returns the Resolution. Every field of BoardSnapshot is private, and the photo is frozen (decisions 7 and 34).
- The state, its board and the timer are parts of GameEngine with local ids (decision 52). snapshot() returns the photo (decision 34). receiver serves each MoveCommand (view 3).
- The phase, the history and the two Strategies are parts of GameEngine too: each one stays in the plate of its pattern, and the root keeps it with a use (decision 23).
- BoardState declares no board member: each variant state keeps its Board (see Hexa Lines). The root receives the timer as an ITimed, with a use and no diamond (view 3).

## engine-2-board

Image: [engine-2-board.png](classes/views/engine-2-board.png)

- Board and BoardState implement Cloneable\<T\>: clone() copies the state for the scoring policy and the rollback of a turn. The undo keeps a snapshot of the state (D3).
- Board is the HexBoard\<TCell\> of statement §3.1. In Sprint 2, HexCoord and HexTopology form the hexagonal family. In Sprint 3, BoardBuilder builds the board (view 6).
- A ShapeGroup holds at least one child. Radius, RegionSize and Turns check a safe whole number in of(). Each topology binds TAxis to its own axis class (view 6).
- CoordKey has equals() and isBefore(). Board and BoardSpace find a key with equals(), and Board keeps its spaces in a CoordKeyMap that compares by value (#246).

## engine-3-history

Image: [engine-3-history.png](classes/views/engine-3-history.png)

- GameEngine holds zero or one IUndoable; the variant factory decides. Fit: RedoableHistory, no limit. Merge: MoveHistory, limit 1. Lines and Sort: none.
- TMemento is BoardSnapshot, a photo of the state before or after the move (view 1, decision 34). IRedoable is our addition (§3.2, ISP). LevelTimer reads time from the Clock interface (APP-NFR-07).
- LevelTimer is a part of GameEngine: its LevelTimerId is its identity, and equals() compares two timers by it (decisions 19 and 26, view 5).
- ClockReading is one reading of the Clock: only the time between two readings counts. elapsedSince() never gives a negative time and drops a fraction of a millisecond (decisions 19 and 25).
- The history knows an UndoableCommand, which names no photo, so it cannot read one. Every field of BoardSnapshot is private (decisions 7 and 34, #245, #838).
- undo() gives each undone command to keepUndone(): RedoableHistory keeps it, and redo() gives back its after photo. A new move and clear() forget it (decisions 3 and 34, #178).
- GameEngine pauses and resumes its timer through ITimed, and elapsedMs() leaves out every paused span (decision 19, #428). goOnFrom() starts again from a saved time (#531).
- GameEngine takes a rollbackPoint() of its timer before each turn, and a turn that throws gives the start and the stop back (decision 19, #866).
- GameEngine is the Playable and keeps its accepted actions in order, so a new game of the same draw can play them again (view 1, decision 61, #530).
- GameEngine.tryPlay() creates one MoveCommand for each move. execute() plays the turn through ReversibleGame and keeps the two photos (decision 34, #838).
- The history gets an accepted command after its turn, so UndoableCommand has no execute(). redo() restores a photo and does not execute the move again, so no event counts twice.

## engine-4-sources

Image: [engine-4-sources.png](classes/views/engine-4-sources.png)

- A piece source is immutable: nextPiece() gives the piece, afterDraw() gives the next source, and neither changes it. A state keeps the next source after a draw (decisions 31, 32, 51).
- SeededPieceSource builds a Mulberry32Random from its Seed (§1.4, APP-NFR-07, decision 48). RandomSource extends Cloneable: each draw clones the generator and draws from the clone.
- HighScoreProgress (Lines, Merge) keeps the high score. LevelProgress keeps the best result of each level: byMoves() takes a SortLevel, and byMovesAndTime() takes a FitLevel (#424).
- GameResult holds a Moves \[0..1\] (D26), a LevelId and an ElapsedTime, and ProgressRecord holds a LevelId, Stars, a Moves and an ElapsedTime (decision 42). ITimed.elapsedMs() returns an ElapsedTime.
- starsOf(play, thresholds) in progress/star-count.ts counts the leading IStarThreshold‹TPlay› that a play meets, for Fit and for Sort (#424).
- One IProgressModel serves both models: the engine and SaveProgress name no kind of result, and a result that fits no model fails as save-failed (decision 31, #635).

## engine-5-factory

Image: [engine-5-factory.png](classes/views/engine-5-factory.png)

- One factory per variant: LinesFactory, FitFactory, SortFactory and MergeFactory (Part 2). Each one receives a GeometryFactory and a BoardBuilder (view 6).
- createRules() gives the rules the piece source of createPieceSource(). createInitialState() puts the board of createBoard() in the first state. GameFactory gives the three ids (view 1).
- Layer 4 implements Clock, RandomSource and MatchIdGenerator. They are engine interfaces: ports live in layer 2, and GameEventPublisher is one since #233.
- Only the root has global identity (decision 52). FitFactory builds the LevelTimerId of each new LevelTimer from the MatchId that createTimer() takes (view 3, the Hexa Fit view).
- An adapter reads each level file into a LevelDefinition. A section reader of layer 3 gives each part to FitLevelBuilder or SortLevelBuilder (Part 2), and build() returns the level (decisions 15 and 24).
- TPiece is a Piece by default: SortFactory binds it to ColorStack, and MergeFactory binds it to NewTile (decision 6, #423).
- createGame(draw) gives the RandomDraw of a new game to the factory (decision 25, #530). deliverTo() gives the parts of of() to the saved game (decision 59, #531).

## engine-6-geometry

Image: [engine-6-geometry.png](classes/views/engine-6-geometry.png)

- FitSectionReader of layer 3 reads each coordinate of a level file with createCoord() (decision 15). A coordinate keeps its values private (decision 44).
- SortFactory builds the board region of its level with BoardBuilder, FitFactory the figure board, and LinesFactory and MergeFactory use it with no level.
- Each variant factory keeps the GeometryFactory in its geometry attribute (Part 2): no class per game and geometry. Screen layout per geometry stays in layer 3 (decision 17).
- Each geometry creates the coordinate and the topology of its own family. A 3D cell is one more family (§8).
- Each topology binds GridTopology‹TCoord, TAxis› to its own coordinate and axis (decision 45). A direction is internal to its topology file (#416).
- Each closed set has one frozen instance per value, and equals() compares the name. A level file keeps the text of a TopologyId, and of() refuses an unknown text.

## engine-7-rules

Image: [engine-7-rules.png](classes/views/engine-7-rules.png)

- GameEngine calls playTurn() through IGameRules and never names BaseGameRules, so the Strategy of D1 stays. playTurn() is the template method over the protected abstract steps.
- In Sprint 2, SortRules and MergeRules extend BaseGameRules too. GameFactory wraps FitRules in TimedRulesDecorator with the timer of FitFactory, because Fit stars use time (§1.2).
- TimedRulesDecorator wraps playTurn(): LevelTimer starts on the first accepted turn and stops when that turn ends the game (decision 19).
- TimedRulesDecorator passes validMoves(), accepts() and spacesClearedBy() (#825) unchanged to the inner rules, so a question outside a turn moves no clock (decisions 19, 21 and 33).
- The rules know no pause: GameEngine pauses and resumes the LevelTimer itself, and a paused span does not count (decision 19, #428).

## flow-1-apply-move

Image: [flow-1-apply-move.png](classes/views/flow-1-apply-move.png)

- One move, top to bottom: GameScreen sends the move to GamePresenter, which calls the UseCase port.
- ApplyMove takes the running GameEngine from GameRepository, calls tryPlay() and snapshot(), copies the cells and free spaces of the photo's Board and its view(), and asks the root for the flags and the time (decision 29).
- GamePresenter maps each space and the payload with its StateMapper, a Strategy, and builds GameViewModel. The sequence diagram of this flow uses the same names.
- The composition root wraps ApplyMove in the aspects of view 3.1. Scoring, phase and history stay inside GameEngine (Part 1, view 1). IGameRules is a Strategy too.
- After the turn, ApplyMove takes the move events that GameEngine records and delivers each one to its GameEventPublisher port (#233). A failed delivery goes into MoveResult.failedDeliveries (#342).
- GameScreen is a React component of layer 4, not a class. Its box stands for the route and the GameStage that it renders.
- ApplyMove asks its ContinueOffer for the photo before and after a turn (#578). The root gives the one of Hexa Merge; with none, no turn offers.
- With a saved game, ApplyMove has savedGame: after an accepted move, it writes the saved game before it answers (SAV-05, #529, #531, view 3.2).
- GamePresenter.onMove() turns the intent of the move controls into the domain move with its MoveMapper, a Strategy, before ApplyMove (#405).
- The GameStage of the GameScreen box attaches to GamePresenter as its GameView with attach(), and the presenter pushes each view model with show().

## flow-2-save-progress

Image: [flow-2-save-progress.png](classes/views/flow-2-save-progress.png)

- One saved result, top to bottom: GamePresenter gives the last MoveResult to ResultPresenter, which calls FinishGame; FinishGame builds the GameResult and calls SaveProgress through the UseCase port (#180, #518).
- SaveProgress takes the played copy of the level of the result from PlayedCopies, a role of GameRepository: the level and the progress model that the running game keeps (STA-06, #523).
- SaveProgress reads the owner and records the result with the IProgressModel of that copy, a Strategy, through update() of ProgressRepository, which loads and saves in one queue per owner and game (S3-04). It needs no session (D27).
- LocalProgressRepository, an Adapter of layer 3, implements ProgressRepository and AnonymousProgress over KeyValueStore. Its key carries the owner, the last signed-in user that SessionStore keeps (decision 66).
- After a save, ResultPresenter runs the pending sync that FinishGame hands back (#46, #518).
- With a session, SyncProgress merges the anonymous progress into its owner, sends the progress through ProgressGateway, and through update() merges the answer with GameProgress.mergeWith() (DS-12).
- ApiProgressGateway, an Adapter, sends POST /v1/progress through ProgressApi, which ApiClient implements (decisions 22 and 66).
- A 401 clears the token with SessionStore.clear(), which keeps the owner, and the result asks the player to sign in. VictoryScreen and DefeatScreen are React components of layer 4, not classes.
- With a saved game, FinishGame has savedGame: after SaveProgress saves the result of an ended game, it removes that saved game, and a failed save keeps it (#529, #531).
- FinishGame also keeps its PlayedGame and its GameEnd, which EndlessGameEnd and LevelGameEnd implement (#704): view map-3-usecases draws them.

## flow-3-start-game

Image: [flow-3-start-game.png](classes/views/flow-3-start-game.png)

- One new game, top to bottom: GameScreen asks GamePresenter to start a level, and GamePresenter calls the UseCase port.
- StartGame lists the levels once, takes the chosen one and asks its GameFactories port for the GameFactory of that copy (STA-06, #523).
- The level builder of the variant builds the level for a new variant factory (sequence diagram).
- GameFactory asks that factory for the timer, the rules, the scoring, the history and the first state.
- LinesFactory, a concrete factory of the Abstract Factory IVariantFactory, builds the board with BoardBuilder, a Builder, and both keep the same GeometryFactory, another Abstract Factory, so the figure comes from that factory only.
- StartGame keeps the new GameEngine in GameRepository with the played copy and returns a MoveResult.
- It never names a variant: layer 3 does.
- GameScreen is a React component of layer 4, not a class. Its box stands for the route and the GameStage that it renders.
- Before a level starts, StartGame asks LevelStatus.ofFigure() with the same list, its figure and the saved progress, and a locked level gives level-locked (#397, #524).
- StartGame gives createGame(draw) the next draw of its RandomSource, and the first state of the variant takes its pieces from that draw (#530).
- A saved game of what opens: onOpen() calls OpenGame, which asks FindSavedGame, and the screen shows a question. onContinue() calls ContinueOrStartGame, and each start is StartNewGame: StartGame, then EndSavedGame, which ends the saved game that the new game replaces (SAV-08, SAV-11, SAV-14, #627, view 3.2).

## flow-4-undo-move

Image: [flow-4-undo-move.png](classes/views/flow-4-undo-move.png)

- One undo, top to bottom: GameScreen asks GamePresenter to undo, and GamePresenter calls the UseCase port.
- UndoMove takes the running GameEngine from GameRepository, asks offersUndo() and canUndo(), and calls undo().
- The root asks its history, an IUndoable that MoveHistory implements: it takes the last UndoableCommand, a MoveCommand of the Command pattern that keeps the photos of the state, the Mementos (decision 34). undo() gives the photo before the move back through ReversibleGame, its receiver.
- GameEngine.tryPlay() created this command, and its execute() played the move and kept the two photos (#838). UndoMove never names the history class (decision 27).
- Hexa Lines and Hexa Sort get no history, so offersUndo() is false and UndoMove returns a failed Result. Fit gets RedoableHistory: RedoMove restores the photo after the move.
- GameScreen is a React component of layer 4, not a class. Its box stands for the route and the GameStage that it renders.
- With a saved game, UndoMove has savedGame: an undo writes the saved game again before it answers, so Merge keeps the lower score (SAV-05, view 3.2).

## flow-5-login

Image: [flow-5-login.png](classes/views/flow-5-login.png)

- One sign-in, top to bottom: AccountScreen gives the Credentials to AccountPresenter, and AccountPresenter calls the UseCase ports that its AccountUseCases keeps (#466).
- Login asks the AccountGateway port for a Session and writes it through the SessionStore port. ApiAccountGateway, an Adapter of layer 3, implements AccountGateway: ApiDtoMapper makes a CredentialsDto, and ApiClient sends it through AccountApi to AuthController.signIn() of hexablock-api (API-FR-01).
- Then ApiAccountGateway asks AuthController.me() for the user id, with the token: the first request that sends it. Register takes the same path with register().
- SessionManager implements SessionStore over SecretStore, and DeviceSecretStore keeps the session with expo-secure-store (#45). No layer 1 band: Login touches no entity.
- AccountScreen is a React component of layer 4, not a class: its presenter comes from the useAccount() hook. Since #46 the signed-in user becomes the owner of the local progress (decision 66).
- With adoption, an AnonymousAdoption (#565, #467, #532), Login then merges the progress, the counters and the saved games of the player with no account into that user, through the ports of view 3.3.
- Since #518 Login answers SignedIn, the session and the pending sync of each game (view 3.4).
- Since #462 the Session keeps the username of the Credentials. onOpen() calls LoadAccount and onSignOut() calls SignOut (view 3.4).

## map-3-usecases

Image: [map-3-usecases.png](classes/views/map-3-usecases.png)

- Layer 3 holds every class that implements an output port, AudioManager excepted (Part 4). Use cases also use layer 1: the engine, the variant factory and the progress model.
- The gray chips live in layer 1: LevelDefinition (decision 24), and LevelStatus and the goals of the achievements since #326 and #364 (decisions 58 and 60).
- SyncProgress, its ports AnonymousProgress and ProgressGateway, SyncProgressRequest, SyncFailure and ProgressOwner exist since #46 (decision 66). AnonymousAdoption exists since #565.
- GetGlobalLeaderboard, GetLevelLeaderboard, their requests, LeaderboardGateway, Leaderboard, LeaderboardRow, LeaderboardRecord and LeaderboardFailure exist since #47 (view 3.7, decision 67).
- LevelList, the response model of ListLevels with the unavailable levels of a game, exists since #307 (view 3.3, decision 68).
- Since #518: FinishGame, FinishGameRequest, FinishedGame, NextChoice, PlayedGame, PendingSync, SignInSync and SignedIn (decisions 61 and 66).
- Since #523: PlayedCopies and PlayedCopy, the copy of the level that the player plays, kept with the running game (decisions 59 and 61).
- ContinueOffer, the offer to continue that ApplyMove asks, exists since #578 (view 3.2). LoadAccount and SignOut since #462 (view 3.4).
- Since #529: EndSavedGame, SavedGameScore, SavedGameNotes, SavedEnd, EndSavedGameRequest, EndedSavedGame and the ports SavedGame, SavedGameTurn and PendingScores (decisions 10, 61 and 66).
- Since #530: FindSavedGame, ContinueSavedGame, their requests, FoundSavedGame, SavedPlay and the port ContinuableSavedGame (decisions 10 and 61).
- Since #531: KeepSavedGame, KeepSavedGameRequest, KeptSavedGame, KeptAnswer, SavedGameKeeper and SavedLevelGame, the saved game of a game with levels (decision 61).
- Since #295, #685, #291 and #715: PauseGame, ResumeGame, ReadPlayTime and PreviewMove, with their requests and the MovePreview answer (view 3.2, decisions 19 and 72).
- Since #627: OpenGame, ContinueOrStartGame, StartNewGame, OpenedGame, StoredRecord and RecordedLevel. Since #467 and #532: AnonymousCounters, DeviceSavedGames.
- Also here: CountStars (#712), UpdateSettingsRequest, KeptSession, OwnedResult, SavedProgress, GameEnd, GameGoalData, the failure codes, ReadRecord, Language and the receivers.

## map-4-adapters

Image: [map-4-adapters.png](classes/views/map-4-adapters.png)

- The local repositories and the HTTP repositories of layer 3 implement the output ports of Part 3 (decision 22, #404).
- Layer 4 implements KeyValueStore and the transport interfaces of layer 3, such as HealthApi with ApiClient, and the engine interfaces Clock, RandomSource and MatchIdGenerator.
- GameRegistry maps each GameId to its variant factory and its screen parts (#170), and each variant registers its own state mapper, cell renderer and move controls.
- Hexa Fit has FitStateMapper, FitCellRenderer and FitControls (#175), and Hexa Merge has MergeStateMapper, MergeCellRenderer and MergeControls (#177).
- CompositionRoot keeps one GameRegistry for each BoardFigure that HomeScreen offers (#171), so the chosen figure gives its GeometryFactory to each variant factory.
- AchievementsScreen, AchievementsPresenter and AchievementsViewModel are detailed in view 3.6 of Part 3, with ListAchievements (#188).
- registeredAchievements() of layer 4 gives ListAchievements its achievements. Their goals live in layer 1 since #326.
- LocalAchievementCounterRepository saves the counters of the achievements over the same KeyValueStore, and CountMoveEvent writes them for AchievementCounterListener (#363, #557).
- LevelSelectorScreen, LevelSelectorPresenter and LevelSelectorViewModel exist since #173: the presenter calls ListLevels of view 3.3, and the map opens the screen for Fit and Sort.
- Since #45 SessionManager of layer 3 keeps the session through SecretStore, and DeviceSecretStore of layer 4 implements SecretStore over the secure store (decision 65).
- Since #46 ApiProgressGateway implements ProgressGateway over ProgressApi, and LocalProgressRepository reads the owner of the progress from SessionManager for its key (decision 66).
- Since #47 LeaderboardScreen, LeaderboardPresenter, LeaderboardViewModel, ApiLeaderboardGateway and LeaderboardApi exist (view 3.7, decision 67).
- Since #48 ApiLevelRepository reads the levels of the backend through LevelsApi, and CombinedLevelRepository joins them with the bundled levels (view 4.2, decision 68).
- Since #307 LevelSelectorViewModel holds an UnavailableSection with each level of the backend that breaks a rule.
- Since #405 each game has its own move mapper: MoveMapper turns the intent of the move controls into the move of the variant (view 4.5).
- Since #529 LocalGameRepository extends InMemoryGameRepository with the saved game, and LocalPendingScores reads the pending scores for LoadProgress (view 4.2).
- Since #530 GamePresenter keeps SavedGameUseCases for the saved game of a game (view 4.1, #531).
- MoveCodec and the four move codecs of #530 and #531 turn each saved move into plain data and back (view 4.5).
- RootLayout, BoardView and the screens are React components of layer 4, not classes. The GameScreen chip stands for the route and the GameStage that it renders.

## overview-variants

Image: [overview-variants.png](classes/views/overview-variants.png)

- Each class in a row implements or extends the engine type in its row header. The events row holds the events that the sound and the animation read (#293, #699).
- Within a variant, the factory binds the type parameters: Lines uses Color as TCell.
- Each rules class extends BaseGameRules (Part 1, view 7). Every variant class also takes TCoord, the coordinate type of the geometry (decision 16).

## uc-1-contract

Image: [uc-1-contract.png](classes/views/uc-1-contract.png)

- Every use case implements UseCase, as SyncProgress does (view 3.3). The composition root wraps each one through decorate().
- execute() never throws to the presenter: it returns a Result (view 3.5). The use cases still read the session for the token.
- LoggingAspect passes one UseCaseLogEntry, not a message, to Logger, with the duration from the engine interface Clock (#343).
- The adapter in layer 4 writes the text.
- Why this order: the log sits outside the session check, so a call that the session rejects leaves one failure entry with the code sign-in-required and its duration (APP-NFR-11). With the session check outside, a rejected call would never reach the log.
- SessionAspect wraps the use case itself: it stops a call with no session before the use case and its backend run, and it sees the result of the use case first, so it clears a refused session before LoggingAspect writes the session-expired entry.

## uc-2-game

Image: [uc-2-game.png](classes/views/uc-2-game.png)

- StartGame never names a variant: its GameFactories port gives the factory of the level of the request (#172). ApplyMove calls GameEngine.tryPlay(), so the turn stays in the domain (D1). GameRepository is a proposal. Each class bounds TState as GameEngine does (Part 1, view 1).
- UndoMove and RedoMove ask only the root and return a failed Result when no move can go back or forward (decision 27). MoveResult is plain data, so no Board leaves layer 2 (view 3.5).
- After the turn, ApplyMove takes the move events that GameEngine records and delivers each one to its GameEventPublisher port (#233). A failed delivery goes into MoveResult.failedDeliveries (#342).
- StartGame refuses a locked level (#397): LevelStatus.ofFigure() gives the status of each level of its figure, as for ListLevels (#524). It lists the levels once per start, and the lock check, the factory and the played copy that GameRepository keeps take the same copy of the level (STA-06, #523).
- ApplyMove asks its ContinueOffer for the photo before and after a turn (#578). The root gives the one of Hexa Merge; with none, no turn offers.
- StartGame gives GameFactory.createGame(draw) the draw of each new game from its RandomSource (#530). ContinueSavedGame takes no GameEventPublisher (SAV-10).

## uc-3-progress

Image: [uc-3-progress.png](classes/views/uc-3-progress.png)

- Layer 3 implements the ports (Part 4, view 2). Bundled levels always work offline; levels from the backend add to them or replace them by the version rule of DS-11 (APP-FR-15, A6, decision 68). An adapter reads each level into a LevelDefinition of layer 1 (decision 24).
- A use case keeps its ports as attributes, and each link is a use line that names the attribute (decision 23). GameResult and ProgressRecord are layer 1 types.
- GameProgress is the local progress of one game (S3-04): the high score and the best result of each level by DS-4. SaveProgress records each result in it with an IProgressModel (#164).
- SaveProgress takes the GameId of its game from the composition root and returns no value. A repository of the edge reads GameProgress with deliverTo() (rule R-no-delivery-call).
- PlayedCopies gives SaveProgress the played copy of the level of a result: the LevelDefinition and the IProgressModel that the running game keeps (STA-06, #523).
- LoadProgress (#181) answers a ProgressSummary of the game of its request (#410, #519), or undefined when the game has none. It starts no progress. A port that throws gives load-failed.
- View 3.8 shows ListLevels, its request, LevelList and LevelSummary (#503). LevelStatus.ofFigure() keeps the levels of the figure in the order of their files (#524).
- LevelStatus.ofFigure() gives each level its status: the first level is open, and a won level opens the next one, also with zero stars (S3-12, S3-08, decision 58, #326, #524).
- AchievementCounters keeps the counters of the achievements of one game in its own object, apart from GameProgress (#363).
- SyncProgress (#46) reads the session through SessionStore and sends nothing with no session. With a session, owner() of the session gives the owner of the progress.
- It merges the anonymous progress into the owner, sends the progress through ProgressGateway and merges the answer through update() (DS-12).
- A SyncFailure gives session-expired, which clears the token and keeps the owner, or backend-unreachable. LocalProgressRepository implements ProgressRepository and AnonymousProgress: two roles of the one repository of the progress (decisions 52 and 66, view 4.2).
- ProgressOwner is the owner of the progress: the last signed-in user, or the anonymous owner. A use case reads it once with owner(). Its user id is private (#520).
- GetGlobalLeaderboard and GetLevelLeaderboard read the boards of the backend through LeaderboardGateway: view 3.7 shows them (#47, decision 67).
- LevelRepository.unavailable() names the levels that break a rule: they have no status and no figure (#307).
- AnonymousAdoption (#565, #467, #532) merges the anonymous progress, the counters and the saved games into the account when a session opens, and the progress at app start (MRG-04, MRG-05). A read of the progress writes nothing.

## uc-4-account

Image: [uc-4-account.png](classes/views/uc-4-account.png)

- SessionAspect calls clear() when the backend refuses the token (view 3.1, #481); clear() keeps owner(), the last signed-in user (#46, decision 66). SignOut forgets both (#462).
- SyncProgress, GetGlobalLeaderboard and GetLevelLeaderboard read SessionStore for the token (views 3 and 7). Settings holds the muted flag and the language, and UpdateSettings takes only the choice, an UpdateSettingsRequest (#645).
- LoadSettings and UpdateSettings exist since #163, and Register, Login and their ports since #45. AccountGateway rejects with an AccountFailure. AudioManager implements SoundSwitch (#50).
- A use case keeps its ports as attributes. Each link to a port is a use line that names the attribute (decision 23, class of 2026-11-02).
- The adoption of Register and Login is an AnonymousAdoption (#565, view 3.3): the service that holds the AnonymousProgress port of view 3 and the id of each registered game, so a sign-in merges the progress played with no account into its user, locally and before any request (decision 66).
- Since #518 both answer SignedIn, with the pending sync of their SignInSync.

## uc-5-results

Image: [uc-5-results.png](classes/views/uc-5-results.png)

- A use case never throws to the presenter: it returns Result.success(value) or Result.failure(error) (decision 28).
- E defaults to UseCaseError, so execute() returns Promise\<Result\<TResponse\>\>.
- ApplyMove builds MoveResult from GameEngine.snapshot(), and the other game use cases return it too (view 3.2).
- MoveResult is plain data: it copies the occupied cells, the free spaces and the payload of BoardState.view(), so no Board and no engine reach a presenter in layer 3 (decision 29).
- A presenter maps every FailureCode to a text with Record\<FailureCode, TextKey\>, so a new code with no text fails the type check (decision 62).
- The Result box sums up a union type and its companion object: the union of { ok: true, value } and { ok: false, error }, and the object Result with success() and failure().
- A game with a saved game fills saveFailure, a failed write of it. Only a game with no levels fills sync, the pending sync of a left score (#529, #531).
- FinishGame builds FinishedGame, the plain answer of a finished game with its stars, its high score and its record ribbon (#518, #713, decision 29).

## uc-6-achievements

Image: [uc-6-achievements.png](classes/views/uc-6-achievements.png)

- ListAchievements gives one AchievementSummary per achievement, in the order of registeredAchievements().
- An achievement with no goal stays in progress. ListAchievements reads the owner once and loads the levels, the progress of that owner and the counters of each game once and gives them to each goal of that game. A goal lives in layer 1 and calls no repository (#326).
- LevelsWon and EveryLevelWon count the levels that LevelStatus.completedOf() gives as completed: a level is won when the progress keeps a result of it, zero stars included (S3-12, decisions 58 and 60). A goal counts every figure.
- The saved progress and the saved counters keep a completed achievement after a restart (#188, #364). Each counter has an owner, and AnonymousCounters merges the anonymous ones into an account (#467).
- BestCountReached reads the best count and TotalCountReached the total of AchievementCounters (#364).
- The root builds the presenter, and useAchievements() keeps it (#411). AchievementItem holds an id and a name. LevelDefinition is not drawn.
- AchievementGoal is the interface of a Strategy. The four goals implement it (decision 23).
- AchievementsScreen is a React component of layer 4, not a class: its presenter comes from the useAchievements() hook.

## uc-7-leaderboard

Image: [uc-7-leaderboard.png](classes/views/uc-7-leaderboard.png)

- Each board has its own input port, as hexablock-api#218 decided: GlobalLeaderboardRequest holds the GameId, and LevelLeaderboardRequest the GameId and the LevelId.
- SessionAspect of view 3.1 gives sign-in-required with no session and calls no backend (#481).
- A refused token gives session-expired, and the aspect clears the token through SessionStore.clear(), which keeps the owner of the progress (decision 66).
- Through readBoard(), a LeaderboardFailure also gives backend-unreachable, and level-has-no-board for a level that the backend does not hold.
- Any other failure gives leaderboard-failed.
- No exception leaves execute() (decision 28).
- The backend ranks the rows (S3-03, DS-4): the use cases keep their order and the rank of the backend, so a full tie shares a rank, such as 1, 1, 3.
- ApiLeaderboardGateway of layer 3 implements LeaderboardGateway over the transport interface LeaderboardApi, and LeaderboardPresenter calls both use cases (views 4.2 and 4.4, the map of Part 4, #47, decision 67).
- A use case keeps its ports as attributes, and each link to a port is a use line that names the attribute (decision 23).

## uc-8-levels

Image: [uc-8-levels.png](classes/views/uc-8-levels.png)

- ListLevels lists the levels of one game on the chosen figure (APP-FR-02, LVL-04, #168).
- LevelStatus.ofFigure() of layer 1 gives the levels and their status, and the LevelList holds one LevelSummary per level of the figure, in order, and apart from them the LevelId of each unavailable level of the game (#307).
- Only a completed level offersLeaderboard (LEA-05, #576).
- stars of the LevelList is the sum of the stars that its levels keep (STA-07), and completed is the count of its completed levels (LVL-18), an AchievementCount (#679).
- CountStars (#712) gives the total of the stars of the map (STA-08): it asks ListLevels once for each game of its request, through the UseCase port, and adds the stars of each list.
- A game whose list fails adds nothing. No exception leaves execute() (decision 28). A use case keeps its ports as attributes, and each link to a port is a use line that names the attribute (decision 23).
- FinishGame (flow 2) asks ListLevels, and LevelSelectorPresenter and HomePresenter call ListLevels and CountStars through the UseCase port (decisions 58 and 63).

## uc-9-settings

Image: [uc-9-settings.png](classes/views/uc-9-settings.png)

- LoadSettings reads the settings of the device (APP-FR-10, APP-FR-11, #163) and sets the sound from the muted flag before any sound plays. A device with nothing saved gives Settings.initial: Spanish, not muted.
- A store that cannot be read gives a load-failed failure, and the app starts not muted (SET-01, SET-04). UpdateSettings saves a language, a muted flag or both on top of the saved settings (#645, #50).
- UpdateSettings runs its calls one after the other, so two choices that arrive together both stay (SET-02). A store or a sound switch that fails gives a save-failed failure, and no exception leaves execute() (decision 28).
- Settings keeps both fields private and gives them with deliverTo() (rule R-no-delivery-call). Settings, Language and SettingsReceiver live in src/application/ports/, with SettingsStore and SoundSwitch.
- LocalSettingsStore of layer 3 implements SettingsStore over KeyValueStore, and AudioManager of layer 4 implements SoundSwitch (view 4.3). The composition root calls LoadSettings before the first screen.

## variant-1-lines

Image: [variant-1-lines.png](classes/views/variant-1-lines.png)

- Not drawn: LinesCleared extends GameEvent (Observer, #361). Pieces come from SeededPieceSource, with the Seed that the draw of each match picks (#530). Progress: HighScoreProgress.
- No undo, so Hexa Lines never implements IUndoable (§3.2). LinesRules extends BaseGameRules (Part 1, view 7).
- TCoord is the coordinate type of the geometry (decision 16), and each class that names it declares it. In a binding, PlacePiece and LinesState stand for PlacePiece‹TCoord› and LinesState‹TCoord›.
- Streak, LineCount, CellCount and TrayPosition keep their numbers private (issue 232): each count gives its points as a Score.
- LinesSnapshot keeps its fields private (#245): trayPieces(), currentStreak(), lastCombo() and lastPlacedCells(); LinesView delivers its tray with deliverTo().
- ComboFactor is the multiplier lines + streak - 1 (issue 427): the Streak builds it from the lines, and the LineCount applies it to its line bonus.
- ComboMultiplierDecorator binds no inner type (issue 427): it reads no member of LinesScoring, and LinesFactory wraps a new LinesScoring in it.

## variant-2-fit

Image: [variant-2-fit.png](classes/views/variant-2-fit.png)

- build() checks A5: the areas match, and the witness covers the figure exactly. The level keeps no witness and no header (decision 46).
- LevelDefinition (Part 1, view 5) directs the builder: withTopology(), then FitSectionReader of layer 3 gives each part of the level file to its step, then build() (decision 24, #525).
- Undo: RedoableHistory, no limit. GameFactory wraps FitRules in TimedRulesDecorator (Part 1, view 7) with the timer of FitFactory, which builds its id from the MatchId (view 5).
- TCoord is the coordinate type of the geometry (decision 16), and each class that names it declares it. In a binding, FitMove and FitState stand for FitMove‹TCoord› and FitState‹TCoord›.
- starsFor() of IStarsByMovesAndTime counts with starsOf(play, thresholds) the leading thresholds that the play meets (decision 36, #424). Moves, ElapsedTime and Stars: Part 1, view 4.
- FitSnapshot keeps its fields private (#245): piecePlacements() and moveCount(); FitView delivers the tray, the placed pieces and the move count with deliverTo() (#175).
- Since #531 each move gives its parts to a FitMoveReceiver, which has one method for each kind. FitMoveCodec implements it (view 4.5).

## variant-3-sort

Image: [variant-3-sort.png](classes/views/variant-3-sort.png)

- Not drawn: StackCleared extends GameEvent (#361). PlaceStack is the move (decision 43). SortRules extends BaseGameRules (Part 1, view 7).
- Piece source: seeded, seeded each match (#417) or fixed (A4); SortFactory builds it for each game (decision 47) and binds TPiece to ColorStack (decision 6). Progress: LevelProgress. No undo.
- LevelDefinition (Part 1, view 5) directs the builder: withTopology(), then SortSectionReader of layer 3 gives each part of the level file to its step, then build() (decision 24, #525).
- SortSectionReader turns the radius r into the RegionSize r + 1 and each number into its class. build() calls seeded() or fixed(), then SortLevel.withStars() (decision 15).
- TCoord is the coordinate type of the geometry (decision 16), and each class that names it declares it. In a binding, SortState stands for SortState‹TCoord›.
- ClearedStacks counts the cleared stacks, and GoalCount.isReachedBy() reads it (decision 42).
- starsFor() of IStarsByMoves counts with starsOf() the leading thresholds that the play meets, so a level with no threshold gives 0 stars (decision 36, #424). Moves, Stars: Part 1, view 4.
- TileCount is the height of a stack (issue 232): ColorStack.tileCount() gives it, SortState keeps one for each stack that the last turn cleared, and SortScoring adds their points.
- SortSnapshot keeps its fields private (#245): trayStacks(), goalsReached(), goal(), clearedStackHeights(), lastPlacedAt(); SortView uses deliverTo().
- Tray (#353, D29): SortTray is the frozen list (ColorStack \| undefined)\[\] of the 3 slots. A used slot stays empty until the 3 are empty; then SortState fills the tray from the source.
- A seeded draw (#352, decision 47) gives 2 to 6 tiles in 1 to 3 runs; two runs next to each other have different colors, and the last run is the top run that a transfer moves.
- Since #46 SortFactory takes a Clock and gives each game a LevelTimer, as FitFactory does: TimedRulesDecorator wraps SortRules (Part 1, view 7). The time gives no star (D22).
- Since #531 PlaceStack gives its slot and its cell to a PlaceStackReceiver, and TraySlot its index. SortMoveCodec saves them (view 4.5).

## variant-4-merge

Image: [variant-4-merge.png](classes/views/variant-4-merge.png)

- A plain number cannot implement an interface, so MergeTile wraps the number. Not drawn: TileMerged extends GameEvent (#361); reaching the target is an event, not the end (A3). Undo: MoveHistory, limit 1. Spawn: SeededPieceSource, tiles of 2 or 4.
- MergeRules extends BaseGameRules (Part 1, view 7). TCoord is the coordinate type of the geometry (decision 16), and each class that names it declares it.
- MergeFactory holds a MergeSettings; the draw of each match picks its Seed (#417, #530). A draw of the tile source is a NewTile: appearsOn() gives the empty cell and the tile (decision 48).
- A RandomDraw of the engine is one draw from 0 up to 1 (issue 243): the place of a NewTile picks the empty cell, and Chance.hits() tells whether the next draw gives a 4.
- MergeSnapshot keeps its fields private (#245): hasReachedTarget(), mergedTiles() and tileSource(); MergeView delivers the target flag with deliverTo().
- Undo (#179): GameEngine.undo() gives back the MergeSnapshot before the slide, and restore() takes back its tileSource(), so the same slide draws the same new tile.
- Offer to continue (#578): layer 2 asks ContinueOffer, which reads MergeSnapshot.hasReachedTarget() in layer 4 (view 3.2).

## seq-1-apply-move

Image: [seq-1-apply-move.png](flows/views/seq-1-apply-move.png)

- Each header names the object, its class and its layer, with the colors of the class views.
- The calls are the operations of the ApplyMove class view.
- The calls go from layer 2 out to layer 3 at run time, but the code of ApplyMove names only the GameRepository port: InMemoryGameRepository implements it, so the dependency still points down.
- When current() is undefined or tryPlay() rejects the move, ApplyMove returns Result.failure(error), and onMove() puts the text of the failure in GameViewModel.error (decision 28).
- No HTTP call runs.
- Inside tryPlay(), the rules change a copy of the state only through the methods of the state, and the engine adds the points of the turn with addPoints(). The state is a part of GameEngine: its own GameStateId is its identity, and it keeps the MatchId of its game (decisions 7 and 26).
- After tryPlay(), ApplyMove takes the events that GameEngine recorded and publishes each one to the GameEventPublisher port (#233). A publisher failure keeps the answer a success, and MoveResult.failedDeliveries carries it (#342).
- ApplyMove asks its ContinueOffer for the photo before and after the turn (#578). When the answer turns from false to true, MoveResult offers to continue.
- A saved game: after an accepted turn and before it answers, ApplyMove calls after() on its SavedGameKeeper, which writes the saved game (#529, #531).
- A failed write keeps the answer a success, and MoveResult.saveFailure carries it. A rejected move writes nothing (SAV-05, #529, view 3.2).
- onMove() turns the intent of the move controls into the move with MoveMapper.toMove() before ApplyMove (#405). GameStage attaches as the view, and show() pushes each view model to it.
- The diagram leaves out the aspects, as the class view of the flow does: the root wraps ApplyMove in LoggingAspect, and one more lifeline would make the diagram harder to read.

## seq-2-save-progress

Image: [seq-2-save-progress.png](flows/views/seq-2-save-progress.png)

- Each header names the object, its class and its layer, with the colors of the class views.
- The calls are the operations of the class view of flow 2.
- SaveProgress names only the PlayedCopies and ProgressRepository ports, and SyncProgress names only its ports, so each call out to layer 3 keeps the dependency pointing down.
- Each use case reads the owner once and gives it to every call, so one operation uses one key (decision 66).
- update() runs load, change and save in one queue per key, so a save during the request of a sync loses nothing. After a save, FinishGame hands back the pending sync, and ResultPresenter shows the result, then runs it: no screen waits for the network (#518).
- With no session, SyncProgress sends nothing.
- The opt fragment runs only when anonymous progress is left: the sign-in of flow 5 merges it first, so this step repeats a merge that failed.
- The thick red call is the only one that leaves the app: POST /v1/progress of API-FR-02, guarded by the token.
- A 401 throws SyncFailure(session-expired); SyncProgress fails, and SessionAspect calls clear(refused), which keeps the owner.
- No answer gives backend-unreachable, any other failure sync-failed, and the local progress keeps every saved result. The answer of the sign-in of flow 5 also holds the pending sync of each registered game (decision 66, #518).
- A saved game: FinishGame saves through SavedGameKeeper.saveEnded(), which removes the saved game of the ended game after a successful save (SAV-08, SAV-14).
- SaveProgress takes the played copy of the level before its first await, so a start of a new game during a save changes nothing (STA-06, #523).
- A game with no local progress sends an empty progress, GameProgress.start(gameId), and keeps the answer of the backend, so a new device gets that progress (SYN-03, #468).

## seq-3-start-game

Image: [seq-3-start-game.png](flows/views/seq-3-start-game.png)

- Each header names the object, its class and its layer, with the colors of the class views. The calls are the operations of the StartGame class view.
- StartGame lists the levels once for a level id, and the chosen copy goes to the lock check, to its GameFactories port (#172) and to the game repository (STA-06, #523).
- LevelGameFactories reads no level: the LevelVariant of the game, in its variant folder in layer 1 (#407), creates the level builder and the variant factory.
- LevelDefinition directs the builder (Builder, decision 15): first the topology, then the parts that the section reader reads, then build().
- A call with no level gets the registered GameFactory.
- GameFactory puts the game together (decision 40): it asks the MatchIdGenerator for one new id, builds the local ids of the state and of its board from it (decision 52), and asks the variant factory for the timer, the rules, the scoring, the history and the first state.
- GameFactory wraps the rules of a timed game in TimedRulesDecorator (decision 19).
- StartGame and GameFactory never name a variant.
- Each variant factory builds its board with BoardBuilder: a region for Lines, Sort and Merge, the figure of the level for Fit.
- BoardBuilder asks its GeometryFactory for the topology.
- A failed step returns Result.failure(error) (decision 28).
- No call waits for HTTP.
- With the transport, levels is CombinedLevelRepository, and without it BundledLevelRepository. ApiLevelRepository answers from memory and starts its refresh in the background (decision 68).
- A saved game of what opens: onOpen() calls OpenGame, which asks FindSavedGame with the level.
- With one, OpenGame answers saved and GamePresenter shows a question: onContinue() calls ContinueOrStartGame, which builds the saved level copy and replays the saved actions.
- With none, OpenGame calls StartNewGame, which ends the left game through EndSavedGame and then calls StartGame as above (SAV-08, SAV-12, SAV-14, #627, view 3.2).
- A failed read starts no game (SAV-15).
- GameStage attaches to GamePresenter as its view with attach(), and the presenter pushes each view model to it with show() (the ApplyMove class view draws GameView).

## seq-4-undo-move

Image: [seq-4-undo-move.png](flows/views/seq-4-undo-move.png)

- Each header names the object, its class and its layer, with the colors of the class views. The calls are the operations of the UndoMove class view. UndoMove calls only GameEngine, the root, and never names the history (decisions 27 and 52).
- GameEngine.undo() hands the undo to MoveHistory, the Command invoker and the caretaker: MoveCommand.undo() gives the photo of the state, the memento (decision 34), back through GameEngine.restore().
- Hexa Lines and Hexa Sort get no history: offersUndo() is false, and UndoMove returns Result.failure(error). No HTTP call runs.
- A saved game with an undo, Hexa Merge or Hexa Fit: UndoMove writes the saved game again through SavedGameKeeper before it answers, and a failed write keeps the older record (SAV-05, #529, #531, view 3.2).
- GameStage attaches to GamePresenter as its view with attach(), and the presenter pushes each view model to it with show() (the ApplyMove class view draws GameView).

## seq-5-login

Image: [seq-5-login.png](flows/views/seq-5-login.png)

- Each header names the object, its class and its layer, with the colors of the class views. The calls are the operations of the Login class view. Login names only its ports, so the calls out to layer 3 keep the dependency pointing down.
- The thick red calls are the only ones that leave the app: POST /v1/auth/login reaches AuthController.signIn(), and GET /v1/auth/me reaches AuthController.me() with the token (API-FR-01, hexablock-api class view 3.3). A rejected call comes back as Result.failure(error) (decision 28).
- Since #46 the written session makes its user the owner of the progress, and the ref merges what the player did with no account into the previous owner or into that user (decision 66, SAV-17).

## ext-1-extension-points

Image: [ext-1-extension-points.png](extensibility/views/ext-1-extension-points.png)

- A fifth variant implements the interfaces in the plate and binds TCell, TMove and TState. It changes no engine file (APP-NFR-06).
- It also adds one StateMapper in layer 3, and one CellRenderer and one MoveControls in layer 4 (D3, #175). The cell renderers live in src/infrastructure/board/.
- Strategy: IGameRules, IScoringPolicy, IPieceSource and IProgressModel in layer 1, StateMapper in layer 3, and CellRenderer and MoveControls in layer 4 (§3.3).
- Template Method: BaseGameRules.playTurn() over its steps. Abstract Factory: IVariantFactory. Builder: ILevelBuilder (§3.3).
- The variant factory picks the optional capabilities: createHistory() returns an IUndoable, MoveHistory, RedoableHistory or nothing (decision 3).
- Hexa Fill is the example of statement §3.1. Its boxes say EXTENSION: they are declared extensions with no class yet.
- GameId is open: the new factory declares its own id, and only the composition root and the game selector list the new game (D15, docs/EXTENSIBILITY.md).
- This view abbreviates: members drop their type arguments (IGameRules for IGameRules‹TMove, TState›) except createBoard().
- IVariantFactory leaves out isFor() and createTimer(), and the GameEngine corner box leaves out the bound of TState.
- Part 1 of the class diagram shows them in full (view 1 and view 5).
- A game also adds one MoveCodec in layer 3 for its saved game, and a section reader when it has levels (#525). Its factory takes each game from one RandomDraw (#530, #531).

## ext-2-jury-variations

Image: [ext-2-jury-variations.png](extensibility/views/ext-2-jury-variations.png)

- In the defense the jury proposes one of these three changes (§3.1). Each one stays in new classes or data (APP-NFR-06).
- Board size: the Sort level file, or the Lines or Merge constant in src/infrastructure/registered-games.ts, which the factory passes to BoardBuilder.withRegion(size).
- Scoring policy: a new class in the variant folder. The variant factory returns it from createScoring() (§8).
- Piece shape: data, a ShapeGroup of CellNode cells (§8). Fit reads it from the level file; a Lines shape is data of one figure in src/infrastructure/registered-games.ts.
- Check: before the defense the team applies each change on a branch, and the diff touches no engine file.

## ext-4-outer-layers

Image: [ext-4-outer-layers.png](extensibility/views/ext-4-outer-layers.png)

- Database and backend (Adapter): a new storage or backend is one more adapter of the layer 2 ports. The use cases do not change (§3.3, §3.4).
- Level origin (A6, decision 68): CombinedLevelRepository joins the sources BundledLevelRepository and ApiLevelRepository by DS-11, so bundled levels work offline.
- Observer: a new subscriber implements GameEventListener and subscribes to GameEventBus. AudioManager, the Facade of sound, listens since #50.
- Aspects (Decorator): a new aspect extends UseCaseAspect and wraps any use case (§3.5). APP-NFR-11 also names caching.
- D5: desktop and a game with no board are declared seams with placeholder names. GameRegistry exists (#162): a fifth variant adds one entry, and a game with no board needs a GameModule.
