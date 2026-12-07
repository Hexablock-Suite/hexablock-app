import type { SoundSwitch } from '../../application/ports/sound-switch';
import type { GameEventListener } from '../../adapters/game-event-listener';
import { GameEnded, type GameEvent } from '../../domain/engine/events/game-events';
import { onlyValue } from '../../adapters/delivered';
import type { AnimationStep } from '../../adapters/state-mapper';
import { PieceFitted } from '../../domain/variants/hexa-fit/piece-fitted';
import { LinesCleared } from '../../domain/variants/hexa-lines/lines-cleared';
import { PiecePlaced } from '../../domain/variants/hexa-lines/piece-placed';
import { TileAdded } from '../../domain/variants/hexa-merge/tile-added';
import { TileMerged } from '../../domain/variants/hexa-merge/tile-merged';
import { TilesSlid } from '../../domain/variants/hexa-merge/tiles-slid';
import { RunTransferred } from '../../domain/variants/hexa-sort/run-transferred';
import { StackCleared } from '../../domain/variants/hexa-sort/stack-cleared';
import { StackPlaced } from '../../domain/variants/hexa-sort/stack-placed';
import { BUMP_MS, holdOf, runOf } from '../board/move-timing';
import { type ReducedMotion, SystemReducedMotion } from './reduced-motion';
import type { SoundEffect, SoundPlayer } from './sound-player';

// Runs `run` after `ms` milliseconds and gives the function that cancels it.
export type Later = (ms: number, run: () => void) => () => void;

function timeout(ms: number, run: () => void): () => void {
  const timer = setTimeout(run, ms);
  return () => clearTimeout(timer);
}

// The sound of the app (APP-FR-10, view 4.3, issue #50). It is the audio Facade (statement §3.3):
// one interface for the sound effects, the background music and the one mute of both.
// The composition root creates it once (single scope, classes.md decision 18). It listens to
// `GameEventBus`, and `LoadSettings` and `UpdateSettings` set it through the `SoundSwitch` port.
// It starts muted, so nothing plays before the stored settings arrive. The music starts when the
// sound is set on, and a mute stops the music and every effect.
// Each of these events plays one effect: `LinesCleared`, `TileMerged`, `StackCleared` and
// `GameEnded`, with one effect for a victory and one for a defeat. Since #294 `PiecePlaced`,
// `PieceFitted` and `StackPlaced` play `place`, as the piece or the stack lands, so every move of
// Hexa Lines, Hexa Fit and Hexa Sort sounds. Another event plays nothing.
// `tap()` plays the press of a button, and `invalid()` a move that the game refuses (#294): a drop
// on a red place and the sign of a rejected move. Both play under the same mute.
// Since #293 the effect of a move plays when its step of the animation shows: the clear of a
// Lines wave after the snap, the clear of a Sort stack after the transfers before it, and a Merge
// merge after the slide. `move-timing.ts` gives the times that the board uses too. The first event
// of a move (`PiecePlaced`, `PieceFitted`, `StackPlaced` or `TilesSlid`) starts a new timeline and drops the
// sounds of the move before it, as the board ends its motion at once. `GameEnded` plays when the
// last motion of the move ends, as the result sign shows then. Undo and redo end the motion of the
// board at once too, so the stage calls `dropMoveSounds()` for them.
// With the reduced-motion setting of the system on, every effect plays at once.
export class AudioManager implements SoundSwitch, GameEventListener {
  private muted = true;
  // The time of the timeline of the move at which the next event shows.
  private atMs = 0;
  // The time of the timeline of the move at which its last motion ends.
  private endMs = 0;
  // The cancels of the effects that wait for their step.
  private waiting: (() => void)[] = [];

  constructor(
    private readonly player: SoundPlayer,
    private readonly motion: ReducedMotion = new SystemReducedMotion(),
    private readonly later: Later = timeout,
  ) {}

  // A repeated value changes nothing, so a saved language does not restart the music.
  // A player that fails stops here: the same save of the settings also keeps the language.
  setMuted(muted: boolean): void {
    if (muted === this.muted) return;
    this.muted = muted;
    if (muted) this.dropWaiting();
    try {
      if (muted) this.player.silence();
      else this.player.playMusic();
    } catch {
      // A sound that fails has no place to report to. The app goes on.
    }
  }

  // The press of a button. A player that fails stops here, so the button still acts.
  tap(): void {
    this.playNow('tap');
  }

  // A move that the game refuses (#294): a drop on a red place, or a move that the rules reject.
  // A player that fails stops here, so the screen still shows the refusal.
  invalid(): void {
    this.playNow('invalid');
  }

  // Drops the effects of the last move that still wait for their step. The stage calls it when the
  // player undoes or redoes a move, because the board then ends the motion of the move at once.
  dropMoveSounds(): void {
    this.dropWaiting();
    this.atMs = 0;
    this.endMs = 0;
  }

  // A player that fails at once throws here. `GameEventBus` then gives the event to the other
  // listeners, and `ApplyMove` counts one failed delivery. A player that fails later, for an effect
  // that waited for its step, has no place to report to.
  onEvent(event: GameEvent): void {
    if (this.muted) return;
    if (opensMove(event)) this.dropMoveSounds();
    const effect = effectOf(event);
    const step = stepOf(event);
    const waitMs = this.motion.isOn() ? 0 : event instanceof GameEnded ? this.endMs : this.atMs;
    if (step !== undefined) {
      this.endMs = Math.max(this.endMs, this.atMs + runOf(step));
      this.atMs += holdOf(step);
    }
    // The merged tiles bump when the slide ends, with the pop of the new tile, and hold nothing.
    if (event instanceof TileMerged) this.endMs = Math.max(this.endMs, this.atMs + BUMP_MS);
    if (effect === undefined) return;
    if (waitMs === 0) {
      this.player.play(effect);
      return;
    }
    const cancel = this.later(waitMs, () => {
      this.waiting = this.waiting.filter((other) => other !== cancel);
      if (this.muted) return;
      try {
        this.player.play(effect);
      } catch {
        // A sound that fails has no place to report to. The app goes on.
      }
    });
    this.waiting.push(cancel);
  }

  // Plays `effect` at once, under the mute. A player that fails stops here.
  private playNow(effect: SoundEffect): void {
    if (this.muted) return;
    try {
      this.player.play(effect);
    } catch {
      // A sound that fails has no place to report to. The app goes on.
    }
  }

  private dropWaiting(): void {
    for (const cancel of this.waiting) cancel();
    this.waiting = [];
  }
}

// The first event of an accepted move that puts a piece, a stack or a tile in motion.
function opensMove(event: GameEvent): boolean {
  return (
    event instanceof PiecePlaced ||
    event instanceof PieceFitted ||
    event instanceof StackPlaced ||
    event instanceof TilesSlid
  );
}

// The step of the animation of `event`, as the state mapper of its game gives it, for the time the
// step holds the steps after it and the time it moves. Only the count of the cells of a wave counts
// here, so the other steps take no space. An event with no step holds nothing.
function stepOf(event: GameEvent): AnimationStep<unknown> | undefined {
  if (
    event instanceof PiecePlaced ||
    event instanceof PieceFitted ||
    event instanceof StackPlaced
  ) {
    return { kind: 'snap', spaces: [] };
  }
  if (event instanceof RunTransferred) return { kind: 'bump', spaces: [] };
  if (event instanceof LinesCleared) return { kind: 'wave', spaces: clearedCells(event) };
  if (event instanceof StackCleared) return { kind: 'wave', spaces: [] };
  if (event instanceof TilesSlid) return { kind: 'slide', moves: [] };
  if (event instanceof TileAdded) return { kind: 'pop', spaces: [] };
  return undefined;
}

// The cleared cells of a `LinesCleared` event, for the length of its wave.
function clearedCells(event: LinesCleared<unknown>): readonly unknown[] {
  return onlyValue<readonly unknown[]>((keep) =>
    event.deliverTo({ receive: (_gameId, _matchId, _lines, cells) => keep(cells) }),
  );
}

function effectOf(event: GameEvent): SoundEffect | undefined {
  if (
    event instanceof PiecePlaced ||
    event instanceof PieceFitted ||
    event instanceof StackPlaced
  ) {
    return 'place';
  }
  if (event instanceof LinesCleared) return 'lines-cleared';
  if (event instanceof TileMerged) return 'tile-merged';
  if (event instanceof StackCleared) return 'stack-cleared';
  if (event instanceof GameEnded) return event.isVictory() ? 'victory' : 'defeat';
  return undefined;
}
