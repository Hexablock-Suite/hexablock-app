import type { BoardSnapshot, BoardState, SnapshotOf } from '../board/board-state';
import type { Cloneable } from '../cloneable';
import type { ElapsedTime } from '../../shared/elapsed-time';
import { GameEnded, type GameEvent } from '../events/game-events';
import type { GameId } from '../../shared/game-id';
import { PlayingPhase, type GamePhase } from './game-phase';
import type { MatchId } from '../match-id';
import { MoveCommand, type ReversibleGame } from './move-command';
import type { Outcome } from '../events/outcome';
import { Resolution } from './resolution';
import type { IGameRules, SpaceOf } from './rules';
import type { IScoringPolicy } from './scoring-policy';
import type { ITimed } from './timed';
import type { IRedoable, IUndoable, UndoableCommand } from '../history/undo-capabilities';
import type { LevelId } from '../../progress/level-id';
import { PlayedMove, PlayedRedo, PlayedUndo, type PlayedAction } from './played-action';
import type { RandomDraw } from '../random/random-draw';
import type { Score } from '../../shared/score';

// The receiver of how a game was played: the draw that started it and each accepted action in
// order (#530). A game that no draw started gives no draw. An adapter of the edge implements it.
export interface PlayReceiver<TMove> {
  receive(draw: RandomDraw | undefined, actions: readonly PlayedAction<TMove>[]): void;
}

// The one entry of one game, a Facade (statement §3.3, classes.md decision 26).
// Its `MatchId` is its identity, and the id never changes.
// `GameFactory` gives each new game the id of a generator. `gameId` only names the variant.
// Nine public methods change a game:
// - `start()` runs in any phase, with a first state of the same match.
//   It puts the game in the playing phase and clears the history.
// - `tryPlay()` runs on a started game, only in the playing phase.
// - `undo()` and `redo()` run only in the playing phase. The history must have
//   a move to take back or to play again.
// - `pause()` runs on a started game. It pauses a playing game, and an ended game keeps its phase.
// - `resume()` runs at any time. It puts a paused game back in the playing phase.
// - `takeEvents()` runs at any time. It empties the recorded events.
// - `replay()` runs on a new game, with no accepted action yet (#530).
// - `goOnFrom()` runs on a started game. It moves only the clock of a timed game (#531).
// `accepts()` and `spacesClearedBy()` change nothing: on a started game, they ask the rules about
// one move (#291, #825).
// `snapshot()` returns the photo of the state, which is immutable,
// so no caller changes the game through it (classes.md decision 34).
// The engine depends only on the interfaces of the rules and the scoring (Strategy, D1).
// `TState` is a `BoardState` whose `clone()` returns `TState`, so each copy keeps the state type.
// `history` and `timer` are optional parts, because the variant factory decides them
// (classes.md decisions 3 and 19). The root is their only door (classes.md decisions 27 and 52):
// a caller asks `undo()`, `redo()`, `canUndo()`, `canRedo()`, `offersUndo()` and `elapsedTime()`,
// and the root hands out neither part (issue #234). `GameFactory` gives the same timer
// to the root and to the `TimedRulesDecorator` that starts and stops it.
// The root pauses and resumes the timer with the game, so a pause stops the clock (issue #428).
// The root also rolls the timer back when a turn throws (issue #866).
// The engine is the Memento originator (decision 34). The command of a saved turn keeps
// the photos before and after the move, and `restore()` gives one of them back to the state.
// The root only records its events, and it tells nobody (classes.md decision 52).
// `ApplyMove` takes them with `takeEvents()` after the turn and delivers them (decision 29).
// `levelId` names the level of the match, as `gameId` names the variant (decision 61, #180).
// A game with no levels has none. It never changes while the match lives, and undo and redo
// never touch it. It is not an identity of the game: it names an entry of a catalogue.
// The root keeps the draw that started the game and the list of its accepted actions, as it keeps
// the level id (decision 61, #530). The rules are deterministic and all randomness comes from
// that draw (APP-NFR-07), so a new game of the same draw that plays the same actions is the same
// game. `deliverTo()` gives both to the repository that saves the game.
export class GameEngine<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
> {
  private state: TState | undefined;
  private current: GamePhase = PlayingPhase.instance;
  // The events of the saved turns that no caller has taken yet, in their order.
  private readonly recorded: GameEvent[] = [];
  // The accepted actions since the start, in their order. A rejected action adds nothing.
  private readonly actions: PlayedAction<TMove>[] = [];
  // The receiver of each `MoveCommand` (issue #838). It is private and reaches only the commands,
  // so no other code can play a turn or write the state through it.
  private readonly receiver: ReversibleGame<TMove, SnapshotOf<TState>> = {
    playTurn: (move, keep) => this.playTurn(move, keep),
    restore: (memento) => this.restore(memento),
  };

  constructor(
    private readonly matchId: MatchId,
    private readonly gameId: GameId,
    private readonly rules: IGameRules<TMove, TState>,
    private readonly scoring: IScoringPolicy<TState>,
    private readonly history?: IUndoable,
    private readonly timer?: ITimed,
    private readonly levelId?: LevelId,
    private readonly draw?: RandomDraw,
  ) {}

  // Two engines are the same game when they have the same `MatchId`.
  // The boards, the scores and the phases do not count.
  equals(other: GameEngine<TCell, TCoord, TMove, TState>): boolean {
    return this.matchId.equals(other.matchId);
  }

  // Starts a game from a copy of `initial`, so the caller keeps no reference to the board.
  // A new game has no move to undo.
  // The state is a part of this game, and it keeps the `MatchId` of the game.
  // A state of another match throws a RangeError, and the game stays as it was.
  // The game is in the playing phase again, so a paused timer resumes (issue #428).
  // This method and the first value of `current` are the only places where the engine names a
  // phase: a game starts from any phase, so no phase gives the first one (classes.md decision 26).
  start(initial: TState): void {
    if (!initial.belongsTo(this.matchId)) {
      throw new RangeError('The first state belongs to another match.');
    }
    this.state = copy(initial);
    this.current = PlayingPhase.instance;
    this.actions.splice(0);
    this.history?.clear();
    this.timer?.resume();
  }

  // Takes back the last saved move (classes.md decisions 27 and 34).
  // A game with no history throws a RangeError. A history with no move to undo throws one too,
  // and so does a phase that accepts no undo. Each refusal leaves the game as it was.
  undo(): void {
    if (this.history === undefined) throw new RangeError('The game offers no undo.');
    this.history.undo();
    this.actions.push(new PlayedUndo());
  }

  // Plays the last undone move again: the state takes back the photo after that move.
  // A history that cannot redo throws a RangeError, and so does a history with no undone move
  // and a phase that accepts no undo. Each refusal leaves the game as it was.
  // Only `RedoableHistory` redoes (#178).
  redo(): void {
    this.redoCapability().redo();
    this.actions.push(new PlayedRedo());
  }

  // True when the game has a saved move to take back.
  canUndo(): boolean {
    return this.history?.canUndo() ?? false;
  }

  // True when the game has an undone move to play again.
  canRedo(): boolean {
    return this.history?.redoable()?.canRedo() ?? false;
  }

  // True when the variant offers undo at all. A false `canUndo()` cannot tell «no undo»
  // from «undo used», so `UndoMove` and `MoveResult.hasUndo` ask this query.
  offersUndo(): boolean {
    return this.history !== undefined;
  }

  // The time of play of a timed game, or `undefined` for a game with no timer
  // (classes.md decisions 19 and 27). So `MoveResult.elapsedMs` exists only for a timed game.
  elapsedTime(): ElapsedTime | undefined {
    return this.timer?.elapsedMs();
  }

  // The level of the match, or `undefined` for a game with no levels (decision 61).
  // `moveResultOf()` asks it, so `MoveResult.levelId` exists only for a level.
  levelOfMatch(): LevelId | undefined {
    return this.levelId;
  }

  // Whether the game would accept `move` now, with no turn (#291): the phase must take a move,
  // and the rules answer `IGameRules.accepts()` on a copy of the state. It plays nothing, so the
  // state, the score, the phase, the undo history, the events and the clock of a timed game stay
  // as they were: `TimedRulesDecorator` starts the clock only in `playTurn()`. A game that has not
  // started throws a RangeError. `PreviewMove` calls it for the preview of a dragged piece.
  accepts(move: TMove): boolean {
    const state = this.started();
    return this.current.canPlay() && this.rules.accepts(copy(state), move);
  }

  // The spaces that `move` would clear now, each one once, with no turn (#825). It is empty when
  // the game would not accept the move. The rules answer on a copy of the state, so nothing of the
  // game changes, as with `accepts()`. A game that has not started throws a RangeError.
  // `PreviewMove` calls it, so the preview of a dragged piece marks the lines that it completes.
  spacesClearedBy(move: TMove): readonly SpaceOf<TState>[] {
    if (!this.accepts(move)) return [];
    return this.rules.spacesClearedBy(copy(this.started()), move);
  }

  // Plays one move. It is the one entry of a turn (classes.md decision 26, issue #415):
  // `ApplyMove` calls it.
  // It creates the `MoveCommand` of the move before the turn, and `execute()` plays the turn
  // through `playTurn()` (classes.md decision 34, issue #838). The history then gets the command
  // of an accepted move, if the game goes on. Nobody keeps the command of a rejected move, and an
  // error inside the turn goes out before the history gets anything.
  // It returns the `Resolution` of the turn, which also says
  // whether the rules accepted the move. So the `ApplyMove` use case can return a failure
  // for a rejected move (issue 100). A rejected move always has the outcome `playing`.
  tryPlay(move: TMove): Resolution {
    const command = new MoveCommand(move, this.receiver);
    const resolution = command.execute();
    if (resolution.wasAccepted()) this.remember(command);
    return resolution;
  }

  // Plays `actions` in their order on this new game, through the same turn cycle as the player
  // (#530). So the board, the score, the piece source and the undo history are those of the game
  // that recorded them. It delivers and keeps no event: they happened in the first play.
  // A game with an accepted action throws a RangeError, and it stays as it was.
  // An action that the game refuses throws too. The game then holds the actions before it,
  // so the caller drops that game.
  replay(actions: readonly PlayedAction<TMove>[]): void {
    if (this.actions.length > 0) throw new RangeError('Only a new game can play actions again.');
    for (const action of actions) action.playOn(this);
    this.takeEvents();
  }

  // Gives the draw and the accepted actions of the game to `receiver`. It returns nothing.
  // Only the repository of the edge that saves the game calls it (rule R-no-delivery-call).
  deliverTo(receiver: PlayReceiver<TMove>): void {
    receiver.receive(this.draw, Object.freeze([...this.actions]));
  }

  // Makes the clock of a timed game go on from `time` (#531). A continued game takes the time
  // of its saved game with it, after `replay()`, so the time of the replay and the time between
  // leaving and continuing do not count. A game with no timer ignores it, and so does a timer
  // that does not run.
  goOnFrom(time: ElapsedTime): void {
    this.started();
    this.timer?.goOnFrom(time);
  }

  // True when the game has an accepted action and has not ended, so a player can leave it and
  // continue it (#531). A paused game counts, because it can play again after a resume.
  isInProgress(): boolean {
    return this.actions.length > 0 && this.current.resume().canPlay();
  }

  // The events that the game recorded since the last call, in their order.
  // The game forgets them, so a second call never gives an event again.
  // `ApplyMove` calls it after each turn and delivers the events (classes.md decision 29).
  takeEvents(): readonly GameEvent[] {
    return this.recorded.splice(0);
  }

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

  // The photo of the state now. It is immutable and holds a copy of the board,
  // so a later move never changes it, and a change to it never changes the game.
  snapshot(): SnapshotOf<TState> {
    return photoOf(this.started());
  }

  // One turn, which `MoveCommand.execute()` calls: receive the move, let the rules validate, apply,
  // resolve and evaluate it (template method `IGameRules.playTurn()`), score it, record the events
  // of the move, and record `GameEnded` when the game ends.
  // An accepted turn gives the photos before and after the move to `keep`, when the turn is saved.
  // An accepted turn records the events of its move, which the photo after the move gives
  // (issue #361). A turn that ends the game also records one `GameEnded` event, after them,
  // when the engine saves the turn (classes.md decision 29). A rejected move records no event. The engine builds the event inside the turn, so an error there
  // leaves the turn unsaved. The engine calls no publisher, so no publisher failure reaches
  // the turn (issue #233).
  // The rollback covers the whole state, the phase and the timer. The timer lives outside
  // the state, and the rules of a timed game start and stop it inside the turn. So the engine
  // takes a rollback point of the timer before the turn (issue #866).
  // A piece source lives in the state
  // (classes.md decision 31), and a draw replaces it only in the copy of the turn
  // (classes.md decision 51). So a turn that throws after a draw leaves the source
  // at its old position, and a retry draws the same piece.
  // The rules change their copy in place (classes.md decision 7), and a `Resolution` holds
  // no state. So the engine keeps the copy that it gave to the rules as the next state.
  // Source: AI (Claude Code) wrote this turn cycle. The record names no outside source
  // (docs/ai-usage-log.md, row of 2026-11-04, #71).
  private playTurn(
    move: TMove,
    keep: (before: SnapshotOf<TState>, after: SnapshotOf<TState>) => void,
  ): Resolution {
    const state = this.started();
    // The phase gives the next phase: it refuses a move outside the playing phase, and it gives the
    // resolving phase in the playing phase. The engine stores what the phase answers.
    this.current = this.current.beginTurn();
    // The rules and the scoring work on copies. The engine keeps its state until the turn
    // and the next phase are known, so an exception leaves the board, the score and the phase.
    // The timer changes in place, so an exception gives its earlier readings back.
    const rollBackTimer = this.timer?.rollbackPoint();
    let turn;
    try {
      turn = this.resolveTurn(state, move);
    } catch (error) {
      this.current = this.current.abandonTurn();
      rollBackTimer?.();
      throw error;
    }
    // A rejected move ends no game, whatever outcome the rules give it.
    if (turn === undefined) {
      this.current = this.current.abandonTurn();
      return Resolution.rejected();
    }
    this.state = turn.next;
    this.current = turn.phase;
    this.actions.push(new PlayedMove(move));
    keep(turn.before, turn.after);
    this.recorded.push(...turn.events);
    // The engine builds the resolution, so the caller gets a real `Resolution` from any rules.
    // It carries the points that the scoring added in the turn (#294).
    return Resolution.resolved().evaluated(turn.outcome).scored(turn.points);
  }

  // Runs the rules and the scoring, and computes the next phase. It changes no engine field.
  // It returns `undefined` for a rejected move.
  // The rules play on a copy of the state. The scoring reads the photo before the move
  // and the photo of the copy after the rules. The copy then takes the points.
  // The points are a `Score`. A policy that gives no valid score throws, and so does a total
  // above the largest safe integer. Both leave the turn unsaved (classes.md decision 41).
  // `before` and `after` are the Mementos: the photos of the state before and after the move,
  // points included (classes.md decision 34, issue #178). They are taken inside the turn,
  // so a photo that throws leaves the turn unsaved.
  // `events` are the events of the turn, in their order: the events of the move that the photo
  // after the move gives (issue #361), then the `GameEnded` of a turn that ends the game.
  // The root builds each event with its own ids. It reads no variant event by name.
  private resolveTurn(
    state: TState,
    move: TMove,
  ):
    | {
        next: TState;
        phase: GamePhase;
        outcome: Outcome;
        points: Score;
        before: SnapshotOf<TState>;
        after: SnapshotOf<TState>;
        events: readonly GameEvent[];
      }
    | undefined {
    const next = copy(state);
    const resolution = this.rules.playTurn(next, move);
    if (!resolution.wasAccepted()) return undefined;
    const before = photoOf(state);
    const points = this.scoring.score(before, photoOf(next));
    next.addPoints(points);
    const after = photoOf(next);
    const phase = resolution.phaseAfter(this.current);
    const ended = this.gameEndedOf(next, resolution);
    return {
      next,
      phase,
      outcome: resolution.leadsTo(),
      points,
      before,
      after,
      events: [
        ...after.eventsOfLastMove(this.gameId, this.matchId),
        ...(ended === undefined ? [] : [ended]),
      ],
    };
  }

  // The event of a turn that ends the game, with the final score of `next`.
  // It is `undefined` while the game goes on.
  private gameEndedOf(next: TState, resolution: Resolution): GameEnded | undefined {
    if (!resolution.endsTheGame()) return undefined;
    return new GameEnded(
      this.gameId,
      this.matchId,
      resolution.leadsTo(),
      photoOf(next).scoreSoFar(),
    );
  }

  // Gives the executed command of a saved turn to the history. A finished game forgets its moves:
  // the game over event is already recorded, and an undo cannot take it back. The check reads the
  // new phase. A variant with no history keeps no command.
  private remember(command: UndoableCommand): void {
    if (this.current.canPlay()) {
      this.history?.record(command);
    } else {
      this.history?.clear();
    }
  }

  // Takes a photo back for an undo or a redo (issue 159, classes.md decision 34).
  // `MoveCommand.undo()` and `MoveCommand.redo()` call it. A paused game refuses both.
  // It is private and reaches a command only through `receiver`, so no caller can write the state.
  // The state takes its photo back in place. The photo is immutable, so it needs no copy.
  private restore(memento: SnapshotOf<TState>): void {
    this.current.checkAcceptsUndo();
    this.started().restore(memento);
  }

  private started(): TState {
    if (this.state === undefined) throw new RangeError('The game has not started.');
    return this.state;
  }

  // The redo capability of the history. A game whose history cannot redo throws a RangeError.
  private redoCapability(): IRedoable {
    const redoable = this.history?.redoable();
    if (redoable === undefined) throw new RangeError('The game offers no redo.');
    return redoable;
  }
}

// The bound `Cloneable<TState>` makes `clone()` return `TState`, so the copy needs no cast.
function copy<TState extends Cloneable<TState>>(state: TState): TState {
  return state.clone();
}

// The photo of a state with the type of its variant. The bound of `TState` gives
// `snapshot()` the return type `BoardSnapshot`, and a variant state narrows it.
// TypeScript cannot resolve `SnapshotOf<TState>` for an open `TState`, so the photo needs a cast.
function photoOf<TCell, TCoord, TState extends BoardState<TCell, TCoord>>(
  state: TState,
): BoardSnapshot<TCell, TCoord> & SnapshotOf<TState> {
  return state.snapshot() as BoardSnapshot<TCell, TCoord> & SnapshotOf<TState>;
}
