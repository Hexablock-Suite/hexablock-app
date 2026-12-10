import type { SoundSwitch } from '../../application/ports/sound-switch';
import type { GameEventListener } from '../../adapters/game-event-listener';
import { GameEnded, type GameEvent } from '../../domain/engine/events/game-events';
import type { AnimationStep } from '../../adapters/state-mapper';
import { lengthOf, startsOf } from '../board/move-timing';
import { type ReducedMotion, SystemReducedMotion } from '../reduced-motion';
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
// It names no event class of a variant (#699). The state mapper of each game says which step of
// the animation of a move plays which sound: a step may carry a `cue` (`StepCue` of
// `state-mapper.ts`). The game stage hands the steps of each new answer to `playCues()`, and each
// cue plays when its step starts, with the times of `move-timing.ts`, which the board uses too.
// So a new variant edits its own state mapper for its sounds, and the time and the sound of a
// step cannot drift. A new answer starts a new timeline and drops the sounds of the move before it,
// as the board ends its motion at once. Undo and redo end the motion of the board at once too, so
// the stage calls `dropMoveSounds()` for them.
// The one event that it hears is `GameEnded`, which plays an effect for a victory and one for a
// defeat. The engine records it after the events of the move, and `ApplyMove` publishes it before
// the screen shows the answer, so the manager keeps it until `playCues()` gets the steps of that
// answer. It then plays when the last motion of the move ends, as the result sign shows then.
// `tap()` plays the press of a button, and `invalid()` a move that the game refuses (#294): a drop
// on a red place and the sign of a rejected move. Both play under the same mute.
// With the reduced-motion setting of the system on, every effect plays at once. The reader of
// that setting is `SystemReducedMotion` of `reduced-motion.ts`, which the scenes and the drag use too.
// Source: AI (Claude Code) wrote the timeline of `playCues()` and the wait for `GameEnded`. The
// record names no outside source (docs/ai-usage-log.md, rows of 2026-12-04, #50, of 2026-12-06,
// #293, and of 2026-12-07, #699).
export class AudioManager implements SoundSwitch, GameEventListener {
  private muted = true;
  // The effect of the end of the game, from `GameEnded`, until the steps of its answer come.
  private ending: SoundEffect | undefined;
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
    if (muted) this.dropMoveSounds();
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

  // Plays the cue of each step of a new answer when its step starts (#699), and then the end of
  // the game, when the move ended it, when the last step ends. The sounds of the move before wait
  // no more. A player that fails stops there, so the screen still shows the answer.
  playCues(steps: readonly AnimationStep<unknown>[]): void {
    this.dropWaiting();
    const ending = this.ending;
    this.ending = undefined;
    if (this.muted) return;
    const starts = startsOf(steps);
    steps.forEach((step, index) => {
      // A `StepCue` is a `SoundEffect`, so a cue that the player does not know fails the typecheck.
      if (step.cue !== undefined) this.playAfter(step.cue, starts[index] ?? 0);
    });
    if (ending !== undefined) this.playAfter(ending, lengthOf(steps));
  }

  // Drops the effects of the last move that still wait for their step. The stage calls it when the
  // player undoes or redoes a move, because the board then ends the motion of the move at once.
  dropMoveSounds(): void {
    this.dropWaiting();
    this.ending = undefined;
  }

  // Keeps the effect of the end of the game until `playCues()` gets the steps of its answer.
  onEvent(event: GameEvent): void {
    if (this.muted) return;
    if (event instanceof GameEnded) this.ending = event.isVictory() ? 'victory' : 'defeat';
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

  // Plays `effect` after `ms` milliseconds, or at once with the reduced-motion setting on.
  private playAfter(effect: SoundEffect, ms: number): void {
    const waitMs = this.motion.isOn() ? 0 : ms;
    if (waitMs === 0) {
      this.playNow(effect);
      return;
    }
    const cancel = this.later(waitMs, () => {
      this.waiting = this.waiting.filter((other) => other !== cancel);
      this.playNow(effect);
    });
    this.waiting.push(cancel);
  }

  private dropWaiting(): void {
    for (const cancel of this.waiting) cancel();
    this.waiting = [];
  }
}
