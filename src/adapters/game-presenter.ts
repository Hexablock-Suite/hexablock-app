import type { ApplyMoveRequest } from '../application/game/apply-move';
import type { KeepSavedGameRequest, KeptSavedGame } from '../application/game/keep-saved-game';
import type { MoveResult } from '../application/game/move-result';
import type { OpenedGame } from '../application/game/open-game';
import type { PauseGameRequest } from '../application/game/pause-game';
import type { MovePreview, PreviewMoveRequest } from '../application/game/preview-move';
import type { ReadPlayTimeRequest } from '../application/game/read-play-time';
import type { RedoMoveRequest } from '../application/game/redo-move';
import type { ResumeGameRequest } from '../application/game/resume-game';
import type { PendingSync } from '../application/progress/pending-sync';
import type { ProgressSummary } from '../application/progress/progress-summary';
import { FailureCode, Result, type UseCaseError } from '../application/result';
import type { StartGameRequest } from '../application/game/start-game';
import type { UndoMoveRequest } from '../application/game/undo-move';
import type { Session } from '../application/ports/session';
import type { UseCase } from '../application/use-case';
import type { LevelId } from '../domain/progress/level-id';
import type { ElapsedTime } from '../domain/shared/elapsed-time';
import { Outcome } from '../domain/engine/events/outcome';
import { Score } from '../domain/shared/score';
import { valueOf, type Delivers } from './delivered';
import type { MoveMapper } from './move-mapper';
import {
  withDefaultAnswers,
  type AnimationStep,
  type BoardAnimation,
  type CompleteStateMapper,
  type StateMapper,
} from './state-mapper';
import type { TextKey, Texts } from './texts/text-catalog';

// The answer of `onPreview()`, for the screens of layer 4 (#715).
export type { MovePreview };

// The view model of the game screen (MVP, layers.md, issue #170). It is plain data that
// the presenter builds again after each answer of a use case. It names no variant.
// `cells` holds one pair of a coordinate and a cell view for each space of the board,
// free or occupied. `BoardView` takes these pairs as they are, so the screen reads no cell.
export interface GameViewModel<TCoord, TCellView, TPayloadView> {
  // The label of the button that goes back to the game selector map.
  readonly back: string;
  // The accessible name of the board.
  readonly board: string;
  readonly cells: readonly (readonly [TCoord, TCellView])[];
  // How many of `cells` are free spaces (#679). The mascot of the screen turns nervous when few
  // are left. It is a count of the response, so the screen compares no boards.
  readonly freeSpaces?: number;
  readonly scoreLabel: string;
  readonly score: number;
  // The best score of the game with its label, for the score sign (#678): the high score that the
  // player sees, as `LoadProgress` gives it (SAV-06). It exists only on a presenter that reads the
  // record, after a read that succeeded.
  readonly best?: { readonly label: string; readonly value: number };
  // The text of the outcome, or the text of a board that has not started.
  readonly outcome: string;
  // The time of play of a timed game in minutes and seconds, such as `1:05`, with its label.
  // It exists only when the response carries a time (decision 29, issue #175). Each tick of the
  // screen gives it the time of `ReadPlayTime` between two answers (#685).
  readonly time?: { readonly label: string; readonly value: string };
  // The count of the accepted moves with its label, for the score sign (#678). It exists only when
  // the response carries a count: Hexa Fit and Hexa Sort count their moves, and Hexa Lines and
  // Hexa Merge count none (decision of #321, D26).
  readonly moves?: { readonly label: string; readonly value: number };
  // The undo and the redo of a variant with undo, each with its label and whether a move can go
  // back or forward now (APP-FR-08, issue #178). They exist only when the response says that
  // the variant has undo (`MoveResult.hasUndo`). The move controls of the game choose
  // which of them to show.
  readonly undo?: { readonly label: string; readonly enabled: boolean };
  readonly redo?: { readonly label: string; readonly enabled: boolean };
  // The label of the pause button (#295). It exists while a game of this screen is in play.
  readonly pause?: { readonly label: string };
  // The pause sign with the text of each answer (#295). It exists while the game is paused.
  // «Exit» takes the label of the map button, `back`.
  readonly pauseSign?: {
    readonly title: string;
    readonly resume: string;
    readonly restart: string;
  };
  // It exists only when the answer offers to continue (MER-13, #578). A later success without
  // an offer clears it. A failure keeps it, as it keeps the board.
  readonly offersToContinue?: true;
  // The question about a saved game, with the text of each answer (#530). It exists only while
  // the screen waits for the answer of the player.
  readonly question?: {
    readonly title: string;
    readonly continue: string;
    readonly newGame: string;
  };
  // The text of the message of the last move, such as the combo of Hexa Lines (#189). The state
  // mapper of the game chooses it from the events of the turn. A later answer without one clears it.
  readonly message?: string;
  // It exists only when the last move shakes the screen with its message, as the state mapper says
  // from the events of the turn (#294): the combo of 3 lines or more of Hexa Lines.
  readonly shake?: true;
  // The points of the last accepted move, from `MoveResult.points` (#294), for the floating «+N».
  // It exists only when the move scored. Any other answer clears it.
  readonly points?: number;
  // The text of the last failure of a use case. A later success clears it. A success of an action
  // that the player started before that failure keeps it (#619): the failure came last.
  readonly error?: string;
  // The animation of the last answer of a use case (#293): a new turn with the steps that the state
  // mapper gives from the events of the move, or one shake after a rejected move. Any other answer
  // has a new turn with no step, so the board ends a running animation at once.
  readonly animation?: BoardAnimation<TCoord, TCellView>;
  // The request to sign in again, with its text and the label of its button (#529, SYN-07).
  // It exists when the sync of a left score answers `session-expired`: the backend refused the
  // token. It stays until a player signs in again, and the next answer of a use case then takes it
  // away (#619), because the session is gone until then.
  readonly signIn?: { readonly text: string; readonly label: string };
  // The variant data for the screen. It exists after the first answer of `StartGame`.
  readonly payload?: TPayloadView;
}

// The view of MVP: the screen that shows each new view model.
export interface GameView<TCoord, TCellView, TPayloadView> {
  show(model: GameViewModel<TCoord, TCellView, TPayloadView>): void;
}

// What hears the end of a game (#180): `ResultPresenter` calls `FinishGame` and shows its answer.
// It gets the response of the move that ends the game.
export interface GameEndListener {
  onFinish(response: MoveResult<unknown, unknown>): Promise<void>;
}

// The use cases of the saved game of a game (#529 to #531, #627). Each one answers one step of the
// player, so the presenter chains no saved game use cases: `OpenGame` opens the screen,
// `ContinueOrStartGame` answers «continue», and `KeepSavedGame` writes the saved game again. The
// start of a new game is the `startGame` of the presenter, which is `StartNewGame` on a root with
// a saved game.
export interface SavedGameUseCases<TCell, TCoord, TView> {
  readonly openGame: UseCase<StartGameRequest, OpenedGame<TCell, TCoord, TView>>;
  readonly continueOrStartGame: UseCase<StartGameRequest, MoveResult<TCell, TCoord, TView>>;
  readonly keepSavedGame: UseCase<KeepSavedGameRequest, KeptSavedGame>;
}

// Where the presenter reads the saved record of its game for the best score (#678): the
// `LoadProgress` of the root with the request of the id of that game.
export type BestScoreSource = UseCase<void, ProgressSummary | undefined>;

// The use cases of the pause sign (#295).
export interface PauseUseCases {
  readonly pauseGame: UseCase<PauseGameRequest, void>;
  readonly resumeGame: UseCase<ResumeGameRequest, void>;
}

// The text of each outcome. The set of outcomes is closed (classes.md decision 45).
const OUTCOME_TEXTS: readonly (readonly [Outcome, TextKey])[] = [
  [Outcome.playing, 'play.outcome.playing'],
  [Outcome.victory, 'play.outcome.victory'],
  [Outcome.gameOver, 'play.outcome.game-over'],
];

// The text of each failure code (issue #322, classes.md decision 62). The table is a `Record`
// over the closed set of codes, so a new code with no text fails the type check.
// Five failures have their own text. Every other failure shows the general text `play.error`.
// A quick second tap on undo or redo can find no move left (#178): its text says so.
// A link can name a locked level, and `StartGame` refuses it (#397): its text says why.
// A link can also name a level that the list of the game does not hold (#706): its text says so.
const ERROR_TEXTS: Readonly<Record<FailureCode, TextKey>> = {
  'start-failed': 'play.error',
  'no-running-game': 'play.error',
  'move-rejected': 'play.error.move-rejected',
  'move-failed': 'play.error',
  'publish-failed': 'play.error',
  'no-undo': 'play.error',
  'nothing-to-undo': 'play.error.nothing-to-undo',
  'undo-failed': 'play.error',
  'nothing-to-redo': 'play.error.nothing-to-redo',
  'redo-failed': 'play.error',
  'pause-failed': 'play.error',
  'resume-failed': 'play.error',
  'save-failed': 'play.error',
  'load-failed': 'play.error',
  'read-failed': 'play.error',
  'list-failed': 'play.error',
  'level-locked': 'play.error.level-locked',
  'level-not-found': 'play.error.level-not-found',
  'username-taken': 'play.error',
  'wrong-credentials': 'play.error',
  'invalid-credentials': 'play.error',
  'backend-unreachable': 'play.error',
  'too-many-attempts': 'play.error',
  'register-failed': 'play.error',
  'login-failed': 'play.error',
  'session-not-kept': 'play.error',
  'sign-in-after-sign-up-failed': 'play.error',
  'session-expired': 'play.error',
  'sign-out-failed': 'play.error',
  'sync-failed': 'play.error',
  'sign-in-required': 'play.error',
  'level-has-no-board': 'play.error',
  'leaderboard-failed': 'play.error',
  'unexpected-failure': 'play.error',
};

// The collaborators of `GamePresenter`, each one with its name (#809), as `RootDrivers` names the
// drivers of the root. A caller that builds the presenter sees which collaborator is which, and a
// new collaborator adds one member and moves none. Every member is required (#707).
export interface GamePresenterCollaborators<
  TCell,
  TCoord,
  TMove,
  TView,
  TCellView,
  TPayloadView,
  TIntent,
> {
  readonly startGame: UseCase<StartGameRequest, MoveResult<TCell, TCoord, TView>>;
  readonly applyMove: UseCase<ApplyMoveRequest<TMove>, MoveResult<TCell, TCoord, TView>>;
  readonly undoMove: UseCase<UndoMoveRequest, MoveResult<TCell, TCoord, TView>>;
  readonly redoMove: UseCase<RedoMoveRequest, MoveResult<TCell, TCoord, TView>>;
  readonly mapper: StateMapper<TCell, TView, TCellView, TPayloadView, TCoord>;
  readonly moves: MoveMapper<TIntent, TMove>;
  readonly texts: Texts;
  readonly ended: GameEndListener;
  readonly savedGame: SavedGameUseCases<TCell, TCoord, TView>;
  readonly pauseUseCases: PauseUseCases;
  readonly bestScore: BestScoreSource;
  readonly playTime: UseCase<ReadPlayTimeRequest, ElapsedTime | undefined>;
  readonly previewMove: UseCase<PreviewMoveRequest<TMove>, MovePreview<TCoord>>;
  readonly account: UseCase<void, Session | undefined>;
}

// The presenter of the game screen (MVP, issue #170). It lives in layer 3 and imports no React.
// It calls `StartGame`, `ApplyMove`, `UndoMove` and `RedoMove` (#178) through the `UseCase`
// input port (decision 9), so it never sees a concrete use case. It reads only the plain `MoveResult` (decision 29): it never calls
// a method of `Board` or of a photo (#234). The `StateMapper` of the game turns each occupied
// cell, each free space and the payload into the data of the screen (decision 14).
// The move controls send a plain intent, and the `MoveMapper` of the game turns it into
// the domain move before `ApplyMove` (decision 14, #405).
// So the presenter names no variant, and one presenter class serves every game.
// A timed game shows the time of play of the response: the root reads it, so the screen
// reads no clock (#175). Between two answers, the screen calls `onTick()` each second, and a
// presenter asks `ReadPlayTime` for the time of the level clock (#685). A variant with undo shows the undo and the redo of the response:
// the root answers `canUndo` and `canRedo`, so the presenter reads no history (#178).
// A failed `Result` never throws (decision 28): the presenter keeps the last board and shows
// the text of the failure. A rejected move, an undo or a redo that finds no move and a locked
// level (#397) have their own texts, and any other failure has one general text. The table of texts names every code.
// Every text comes from the catalog of one language (APP-FR-11).
// The move that ends a game also goes to the end listener, after the view sees it (#180).
// The composition root gives `ResultPresenter` as the listener.
// Every collaborator is required (#707). A part that a root may not have is a null object of
// `absent-collaborators.ts`: `noSavedGame()`, `NO_BEST_SCORE` and `NO_ACCOUNT`, so no method tests an `undefined`. The
// presenter wraps the state mapper with `withDefaultAnswers()`, so it calls its optional methods
// as it calls the others.
// A game on a root with a local store has a saved game (#529 to #531, #627). The presenter calls one
// use case for each answer of the player and chains none. When the screen opens, it calls
// `OpenGame` with the level that the player opens. With a saved game of it, the view model asks
// the player to continue it or to start a new game, and the presenter plays nothing until the
// answer. Else `OpenGame` has started a new game. `onContinue()` calls `ContinueOrStartGame`. A
// saved game that cannot be continued gives a new game of the opened level with no error text
// (SAV-11). A saved game that cannot be read starts no game: the question says so and offers to try
// again or to start a new game, so only the player replaces a record that no step read (SAV-15,
// #620). The screen plays no move, undo or redo before it shows a game that it started or
// continued (SAV-16). Until then the repository can still hold the game of another screen. The
// start of a new game is `startGame`, which the root gives as `StartNewGame` for a game with a
// saved game: it ends the saved game that the new game replaces, so it records the pending score of
// a game with no levels (SAV-08) and removes the record of the level that starts again (SAV-14).
// The presenter decides none of these rules.
// `onKeep()` calls `KeepSavedGame` when the screen closes and when the app goes to the
// background (SAV-13). It calls it only after this screen showed a game of its own, so a screen
// that only asks the question writes nothing. A game with no saved game takes `noSavedGame()`: its
// `OpenGame` starts a new game and never asks, and its `KeepSavedGame` writes nothing.
// It runs the pending sync of that answer, and the pending sync of an action that saved a left
// score, after the view sees the board, so no screen waits for the network.
// A failure of these steps shows no text: the log keeps it. A sync that answers `session-expired`
// adds the request to sign in, with the texts of the result screen (SYN-07). `SessionAspect`
// has already cleared the refused token.
// The presenter shows a pause button while a game of this screen is in play (#295).
// `onPause()` calls `PauseGame`, and the view model then holds the pause sign. «Continue» calls
// `ResumeGame` through `onResume()`. «Restart» calls `onRestart()`, which starts a new game of the
// opened level as «new game» does, so the saved game that it replaces ends first.
// «Exit» is the map button of the screen: the screen closes, and `onKeep()` keeps the saved game.
// While the sign is open, the presenter plays no move, undo or redo, because a key of the web can
// still send one. The engine refuses them too (GEN-09). A failed pause or resume shows the general
// error text and keeps the sign as it was.
// Each answer of a use case gives the view model a new animation turn (#293). The steps of an
// accepted move come from `StateMapper.animationOf()` with the events of its turn and the cells that
// the screen showed before it (#857), so the presenter compares no boards. A rejected move gives one shake and keeps the board.
// The presenter reads the high score of its game through `bestScore` after a new
// or continued game starts and after each accepted move, undo and redo (#678). The use case gives
// the higher of the stored high score and the pending score that each accepted action keeps
// (SAV-05, SAV-06), so the presenter holds no copy of that rule. A game with no saved progress and
// no pending score shows the best 0. A failed read keeps the last record, so a first failed read
// shows no best. It never shows an error text, because the `LoggingAspect` of the root logs it.
// Since #294 the view model of an accepted move also gives the points of its turn, which
// `ApplyMove` answers, so the screen floats «+N» with no subtraction of scores, and `shake` when
// the state mapper says that the message of the move shakes the screen. Layer 4 draws the effects.
// The presenter answers `onPreview()` while the player drags a piece (#291): the
// move mapper builds the move of each intent, as for `onMove()`, and `PreviewMove` answers which
// of them the rules accept first (#715). The answer goes back to the caller and changes no view
// model, because the drag lives only in the screen. So the screen colors the place and repeats no
// rule, and it chooses no place by itself.
// A view attaches to see each new view model. It sees the current one at once.
export class GamePresenter<TCell, TCoord, TMove, TView, TCellView, TPayloadView, TIntent> {
  private model: GameViewModel<TCoord, TCellView, TPayloadView>;
  private readonly mapper: CompleteStateMapper<TCell, TView, TCellView, TPayloadView, TCoord>;
  private view: GameView<TCoord, TCellView, TPayloadView> | undefined;
  // The level that the screen opens, and whether the screen showed a game that it started or
  // continued.
  private openedLevel: LevelId | undefined;
  private playing = false;
  // Whether the search for the saved game could not read it, so «try again» searches once more.
  private searchFailed = false;
  // The turn of the last animation. Each answer of a use case takes the next one (#293).
  private animationTurn = 0;
  // The saved record of the game, after a read that succeeded (#678).
  private record: Score | undefined;
  // The number of the last action that the player started, and of the action whose failure the
  // view model shows (#619). An answer takes the number of its action, so an older action that
  // answers late keeps the failure of a later one that answered first.
  private actions = 0;
  private failedAction = 0;

  private readonly startGame: UseCase<StartGameRequest, MoveResult<TCell, TCoord, TView>>;
  private readonly applyMove: UseCase<ApplyMoveRequest<TMove>, MoveResult<TCell, TCoord, TView>>;
  private readonly undoMove: UseCase<UndoMoveRequest, MoveResult<TCell, TCoord, TView>>;
  private readonly redoMove: UseCase<RedoMoveRequest, MoveResult<TCell, TCoord, TView>>;
  private readonly moves: MoveMapper<TIntent, TMove>;
  private readonly texts: Texts;
  private readonly ended: GameEndListener;
  private readonly savedGame: SavedGameUseCases<TCell, TCoord, TView>;
  private readonly pauseUseCases: PauseUseCases;
  private readonly bestScore: BestScoreSource;
  private readonly playTime: UseCase<ReadPlayTimeRequest, ElapsedTime | undefined>;
  private readonly previewMove: UseCase<PreviewMoveRequest<TMove>, MovePreview<TCoord>>;
  private readonly account: UseCase<void, Session | undefined>;

  constructor(
    collaborators: GamePresenterCollaborators<
      TCell,
      TCoord,
      TMove,
      TView,
      TCellView,
      TPayloadView,
      TIntent
    >,
  ) {
    ({
      startGame: this.startGame,
      applyMove: this.applyMove,
      undoMove: this.undoMove,
      redoMove: this.redoMove,
      moves: this.moves,
      texts: this.texts,
      ended: this.ended,
      savedGame: this.savedGame,
      pauseUseCases: this.pauseUseCases,
      bestScore: this.bestScore,
      playTime: this.playTime,
      previewMove: this.previewMove,
      account: this.account,
    } = collaborators);
    this.mapper = withDefaultAnswers(collaborators.mapper);
    this.model = {
      ...this.labels(),
      score: 0,
      outcome: this.texts['play.starting'],
      cells: [],
    };
  }

  // The view sees the current view model at once, and each later one.
  attach(view: GameView<TCoord, TCellView, TPayloadView>): void {
    this.view = view;
    view.show(this.model);
  }

  // The view sees no later view model.
  detach(): void {
    this.view = undefined;
  }

  viewModel(): GameViewModel<TCoord, TCellView, TPayloadView> {
    return this.model;
  }

  // Opens the screen of the game at the level `levelId` (#530, #531). With a saved game of it, it
  // asks the question. A saved game that cannot be read asks to try again (SAV-15). Else a new game
  // has started: `OpenGame` starts it. A game with no saved game has `OpenGame` over `noSavedGame()`,
  // which finds none and starts the new game.
  async onOpen(levelId?: LevelId): Promise<void> {
    this.openedLevel = levelId;
    const opened = await this.savedGame.openGame.execute(requestOf(levelId));
    this.searchFailed = isUnread(opened);
    if (this.searchFailed) return this.askAfterAFailedRead();
    if (!opened.ok) return this.begin(opened);
    if (opened.value.saved) return this.askToContinue();
    await this.begin(Result.success(opened.value.started));
  }

  // The player answers the question with «continue», or with «try again» after a failed read.
  // After a failed search, it opens the screen again. A saved game that cannot be continued
  // gives a new game (SAV-11), and one that cannot be read asks to try again (SAV-15).
  // With no open question, it does nothing.
  async onContinue(): Promise<void> {
    if (!this.closeQuestion()) return;
    if (this.searchFailed) return this.onOpen(this.openedLevel);
    const result = await this.savedGame.continueOrStartGame.execute(requestOf(this.openedLevel));
    if (isUnread(result)) return this.askAfterAFailedRead();
    await this.begin(result);
  }

  // The player answers the question with «new game». With no open question, it does nothing.
  async onNewGame(): Promise<void> {
    if (this.closeQuestion()) await this.onStart(this.openedLevel);
  }

  // The screen closes, or the app goes to the background (SAV-13). It writes the saved game of the
  // game of this screen again, and then it runs the pending sync of that write.
  async onKeep(): Promise<void> {
    if (!this.playing) return;
    const kept = await this.savedGame.keepSavedGame.execute({});
    if (kept.ok) await this.sync(kept.value.sync);
  }

  // Opens a new game through `StartGame`. `levelId` names the level that the player chose,
  // and a game with no levels starts with no level id (issue #172).
  // The presenter passes the id on and never reads it.
  async onStart(levelId?: LevelId): Promise<void> {
    await this.begin(await this.startGame.execute(requestOf(levelId)));
  }

  // Shows the game that started or continued, and then runs the pending sync of the left score that
  // its start saved (#529). A failure shows its text and starts no game of this screen.
  private async begin(result: Result<MoveResult<TCell, TCoord, TView>>): Promise<void> {
    if (result.ok) await this.readRecord();
    await this.present(result);
    if (!result.ok) return;
    this.playing = true;
    await this.sync(result.value.sync);
  }

  // Plays the move of `intent` through `ApplyMove`. The move mapper builds the domain move (#405).
  // A move that ends the game goes to the end listener too (#180). Before the screen shows a game
  // of its own, the presenter plays nothing: a key of the web can send a move while the saved game
  // is looked for, asked about or continued (SAV-16, #620).
  async onMove(intent: TIntent): Promise<void> {
    if (!this.canAct()) return;
    const action = this.startAction();
    const result = await this.applyMove.execute({ move: this.moves.toMove(intent) });
    if (result.ok) await this.readRecord();
    await this.present(result, action);
    if (!result.ok) return;
    if (!result.value.outcome.equals(Outcome.playing)) await this.ended.onFinish(result.value);
    await this.sync(result.value.sync);
  }

  // Which of the moves of `intents` the game would accept first now, through `PreviewMove` (#291,
  // #715): the position of that intent, or `undefined` in `accepted` for none, with the spaces that
  // its move would clear in `cleared` (#825). It plays nothing and shows no new view model. It answers `undefined` when it cannot tell: before the screen shows a
  // game of its own, while the pause sign is open, and after a failure of the use case, which the
  // log keeps.
  async onPreview(intents: readonly TIntent[]): Promise<MovePreview<TCoord> | undefined> {
    if (!this.canAct()) return undefined;
    const result = await this.previewMove.execute({
      moves: intents.map((intent) => this.moves.toMove(intent)),
    });
    return result.ok ? result.value : undefined;
  }

  // Takes back the last move through `UndoMove` (#178).
  async onUndo(): Promise<void> {
    if (!this.canAct()) return;
    const action = this.startAction();
    await this.presentAndSync(await this.undoMove.execute({}), action);
  }

  // Plays the last undone move again through `RedoMove` (#178).
  async onRedo(): Promise<void> {
    if (!this.canAct()) return;
    const action = this.startAction();
    await this.presentAndSync(await this.redoMove.execute({}), action);
  }

  // Pauses the game through `PauseGame` and opens the pause sign (#295). It does nothing with no
  // game of this screen in play, or with the sign already open.
  async onPause(): Promise<void> {
    if (this.model.pause === undefined || !this.canAct()) return;
    const result = await this.pauseUseCases.pauseGame.execute({});
    this.model = result.ok
      ? {
          ...this.model,
          pauseSign: {
            title: this.texts['play.paused.title'],
            resume: this.texts['play.paused.resume'],
            restart: this.texts['play.paused.restart'],
          },
        }
      : { ...this.model, error: this.errorText(result.error) };
    this.view?.show(this.model);
  }

  // «Continue» on the pause sign: `ResumeGame`, then the sign closes. With no open sign, it does
  // nothing.
  async onResume(): Promise<void> {
    if (this.model.pauseSign === undefined) return;
    const result = await this.pauseUseCases.resumeGame.execute({});
    if (result.ok) {
      const { pauseSign: _closed, ...model } = this.model;
      this.model = model;
    } else {
      this.model = { ...this.model, error: this.errorText(result.error) };
    }
    this.view?.show(this.model);
  }

  // «Restart» on the pause sign: a new game of the opened level, as «new game» starts it. A new
  // game is not paused, so its answer closes the sign. With no open sign, it does nothing.
  async onRestart(): Promise<void> {
    if (this.model.pauseSign === undefined) return;
    await this.onStart(this.openedLevel);
  }

  // One second of the clock of the screen (#685): it asks `ReadPlayTime` for the time of play and
  // shows it as the time of the view model. The root reads the level clock, so a pause and the
  // end keep the time still (TIM-04) and the presenter computes no time. It asks nothing for a
  // game with no time, before the screen shows a game of its own, while the pause sign is open,
  // A failed read keeps the time and shows no text: the log keeps it. A time
  // with the same text shows no new view model.
  async onTick(): Promise<void> {
    if (this.model.time === undefined || !this.canAct()) return;
    const result = await this.playTime.execute({});
    if (!result.ok || result.value === undefined || this.model.time === undefined) return;
    const value = clockText(result.value);
    if (value === this.model.time.value) return;
    this.model = { ...this.model, time: { label: this.model.time.label, value } };
    this.view?.show(this.model);
  }

  // Reads the high score of the game through `LoadProgress` (#678): after the game starts or goes
  // on, and after each accepted move, undo and redo, which keep the pending score (SAV-05). A failed
  // read keeps the last record. A game with no best score has `NO_BEST_SCORE`, which always fails, so the
  // score sign shows none. It runs only after the
  // use case of the screen has answered, so it never comes between the player and the read of the
  // saved game (SAV-15).
  private async readRecord(): Promise<void> {
    const result = await this.bestScore.execute();
    if (result.ok) this.record = result.value?.highScore ?? Score.of(0);
  }

  // Whether the player can act on the board: a game of this screen is in play and not paused.
  private canAct(): boolean {
    return this.playing && this.model.pauseSign === undefined;
  }

  private askToContinue(): void {
    this.ask('play.saved.question', 'play.saved.continue');
  }

  private askAfterAFailedRead(): void {
    this.ask('play.saved.unread', 'play.saved.retry');
  }

  // Shows a question about the saved game over the board that has not started.
  private ask(title: TextKey, answer: TextKey): void {
    this.model = {
      ...this.model,
      question: {
        title: this.texts[title],
        continue: this.texts[answer],
        newGame: this.texts['play.saved.new-game'],
      },
    };
    this.view?.show(this.model);
  }

  // Takes the question away, so one answer counts. It tells whether a question was open.
  private closeQuestion(): boolean {
    if (this.model.question === undefined) return false;
    const { question: _answered, ...model } = this.model;
    this.model = model;
    this.view?.show(this.model);
    return true;
  }

  // Shows `result` and then runs the pending sync of a left score that the action saved (#529).
  private async presentAndSync(
    result: Result<MoveResult<TCell, TCoord, TView>>,
    action: number,
  ): Promise<void> {
    if (result.ok) await this.readRecord();
    await this.present(result, action);
    if (result.ok) await this.sync(result.value.sync);
  }

  // Runs the pending sync of a left score (#529). A refused token adds the request to sign in.
  private async sync(pending: PendingSync | undefined): Promise<void> {
    const answer = await pending?.();
    if (answer === undefined || answer.ok) return;
    if (answer.error.code !== FailureCode.sessionExpired) return;
    this.model = {
      ...this.model,
      signIn: { text: this.texts['result.session-expired'], label: this.texts['result.sign-in'] },
    };
    this.view?.show(this.model);
  }

  // Shows `result`, the answer of the action number `action`. An answer that follows no action of
  // the player, as the answer of a start, takes a new number: it is the last action.
  private async present(
    result: Result<MoveResult<TCell, TCoord, TView>>,
    action: number = this.startAction(),
  ): Promise<void> {
    await this.forgetSignInOfASignedInPlayer();
    const before = this.model.cells;
    if (result.ok) {
      this.model = {
        ...this.modelOf(result.value),
        ...this.signInOf(this.model),
        ...this.errorOfALaterAction(action),
      };
    } else {
      this.model = { ...this.model, error: this.errorText(result.error) };
      this.failedAction = action;
    }
    this.model = { ...this.model, animation: this.nextAnimation(result, before) };
    this.view?.show(this.model);
  }

  // The number of a new action of the player.
  private startAction(): number {
    this.actions += 1;
    return this.actions;
  }

  // The error that the view model shows, when a later action than `action` failed (#619). The slide
  // that waits for the write of its record answers after a rejected input that answers at once, and
  // its success must not erase that error.
  private errorOfALaterAction(
    action: number,
  ): Pick<GameViewModel<TCoord, TCellView, TPayloadView>, 'error'> {
    const { error } = this.model;
    return error !== undefined && this.failedAction > action ? { error } : {};
  }

  // Takes the request to sign in away when a player is signed in again (#619). The player pressed
  // its button, signed in on the account screen and came back to this screen. A presenter with
  // `NO_ACCOUNT`, or a session that cannot be read, keeps the request.
  private async forgetSignInOfASignedInPlayer(): Promise<void> {
    if (this.model.signIn === undefined) return;
    const kept = await this.account.execute();
    if (!kept.ok || kept.value === undefined) return;
    const { signIn: _signedIn, ...model } = this.model;
    this.model = model;
  }

  // Takes the next animation turn and gives the animation of `result` in it (#293). `before` holds
  // the cells that the screen showed before `result`. Only the answer
  // of `ApplyMove` carries events, and a game with no `animationOf()` has no step (`withDefaultAnswers()`). A rejected move
  // shakes the board.
  private nextAnimation(
    result: Result<MoveResult<TCell, TCoord, TView>>,
    before: readonly (readonly [TCoord, TCellView])[],
  ): BoardAnimation<TCoord, TCellView> {
    this.animationTurn += 1;
    let steps: readonly AnimationStep<TCoord, TCellView>[] = [];
    if (!result.ok) {
      if (result.error.code === FailureCode.moveRejected) steps = [{ kind: 'shake' }];
    } else if (result.value.events !== undefined) {
      steps = this.mapper.animationOf(result.value.events, before);
    }
    return { turn: this.animationTurn, steps };
  }

  // The occupied spaces come first, then the free ones. `BoardView` places each space
  // with the layout of the figure, so the order changes no place.
  private modelOf(
    response: MoveResult<TCell, TCoord, TView>,
  ): GameViewModel<TCoord, TCellView, TPayloadView> {
    return {
      ...this.labels(),
      score: valueOf(response.score),
      ...this.bestOf(),
      outcome: this.outcomeText(response.outcome),
      cells: [
        ...response.cells.map(([at, cell]) => [at, this.mapper.toView(cell)] as const),
        ...response.freeSpaces.map((at) => [at, this.mapper.freeView()] as const),
      ],
      freeSpaces: response.freeSpaces.length,
      payload: this.mapper.toPayload(response.payload),
      ...(response.elapsedMs === undefined
        ? {}
        : { time: { label: this.texts['play.time'], value: clockText(response.elapsedMs) } }),
      ...(response.moves === undefined
        ? {}
        : { moves: { label: this.texts['play.moves'], value: valueOf(response.moves) } }),
      ...this.historyOf(response),
      ...this.pauseOf(response),
      ...this.messageOf(response),
      ...this.pointsOf(response),
      ...(response.offersToContinue === undefined ? {} : { offersToContinue: true }),
    };
  }

  // The best score of the score sign: the high score that `LoadProgress` last gave (#678). The use
  // case gives the higher of the stored high score and the pending score of the game (SAV-06), so
  // the presenter compares no scores. With no read record, there is no best.
  private bestOf(): Pick<GameViewModel<TCoord, TCellView, TPayloadView>, 'best'> {
    const record = this.record;
    if (record === undefined) return {};
    return { best: { label: this.texts['play.best'], value: valueOf(record) } };
  }

  // The message of the move of `response`, which the state mapper chooses from the events of the
  // turn (#189). Only the answer of `ApplyMove` carries events, and a game may have no message.
  private messageOf(
    response: MoveResult<TCell, TCoord, TView>,
  ): Pick<GameViewModel<TCoord, TCellView, TPayloadView>, 'message' | 'shake'> {
    const { events } = response;
    if (events === undefined) return {};
    const key = this.mapper.messageOf(events);
    if (key === undefined) return {};
    const shakes = this.mapper.shakesScreen(events);
    return { message: this.texts[key], ...(shakes ? { shake: true } : {}) };
  }

  // The points of the move of `response` (#294). Only the answer of `ApplyMove` carries them, and a
  // move that scores nothing shows no «+N».
  private pointsOf(
    response: MoveResult<TCell, TCoord, TView>,
  ): Pick<GameViewModel<TCoord, TCellView, TPayloadView>, 'points'> {
    const points = response.points === undefined ? 0 : valueOf(response.points);
    return points > 0 ? { points } : {};
  }

  // The request to sign in of `model`, which a later answer keeps.
  private signInOf(
    model: GameViewModel<TCoord, TCellView, TPayloadView>,
  ): Pick<GameViewModel<TCoord, TCellView, TPayloadView>, 'signIn'> {
    return model.signIn === undefined ? {} : { signIn: model.signIn };
  }

  // The undo and the redo of a variant with undo, and nothing for a variant with no undo.
  private historyOf(
    response: MoveResult<TCell, TCoord, TView>,
  ): Pick<GameViewModel<TCoord, TCellView, TPayloadView>, 'undo' | 'redo'> {
    if (!response.hasUndo) return {};
    return {
      undo: { label: this.texts['play.undo'], enabled: response.canUndo },
      redo: { label: this.texts['play.redo'], enabled: response.canRedo },
    };
  }

  // The pause button while the game is in play (#295).
  private pauseOf(
    response: MoveResult<TCell, TCoord, TView>,
  ): Pick<GameViewModel<TCoord, TCellView, TPayloadView>, 'pause'> {
    if (!response.outcome.equals(Outcome.playing)) return {};
    return { pause: { label: this.texts['play.pause'] } };
  }

  private labels(): Pick<
    GameViewModel<TCoord, TCellView, TPayloadView>,
    'back' | 'board' | 'scoreLabel'
  > {
    return {
      back: this.texts['play.back'],
      board: this.texts['play.board'],
      scoreLabel: this.texts['play.score'],
    };
  }

  // The set of outcomes is closed, so an outcome without a text is a programming error.
  private outcomeText(outcome: Outcome): string {
    const found = OUTCOME_TEXTS.find(([candidate]) => candidate.equals(outcome));
    if (found === undefined) throw new RangeError('The presenter has no text for this outcome.');
    return this.texts[found[1]];
  }

  private errorText(error: UseCaseError): string {
    return this.texts[ERROR_TEXTS[error.code]];
  }
}

// Whether the saved game stays unknown after `result`: the owner or the record cannot be read
// (`read-failed`). The record can be good, so no step replaces it without the player (SAV-15). A
// record that was read and cannot be continued (SAV-11) is no failure of the answer: the use case
// has started a new game.
function isUnread(result: Result<unknown>): boolean {
  return !result.ok && result.error.code === FailureCode.readFailed;
}

// The request that names the level `levelId`, or no level.
function requestOf(levelId: LevelId | undefined): { readonly levelId?: LevelId } {
  return levelId === undefined ? {} : { levelId };
}

// A time in milliseconds as whole minutes and seconds, such as `1:05`. The presenter is an
// adapter of the edge, so it receives the number with `valueOf()` (rule R-no-delivery-call).
// `LeaderboardPresenter` shows the time of a board row with it too (#47).
export function clockText(elapsed: Delivers<number>): string {
  const seconds = Math.floor(valueOf(elapsed) / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
