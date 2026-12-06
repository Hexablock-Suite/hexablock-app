import type { SoundSwitch } from '../../application/ports/sound-switch';
import type { GameEventListener } from '../../adapters/game-event-listener';
import { GameEnded, type GameEvent } from '../../domain/engine/events/game-events';
import { LinesCleared } from '../../domain/variants/hexa-lines/lines-cleared';
import { TileMerged } from '../../domain/variants/hexa-merge/tile-merged';
import { StackCleared } from '../../domain/variants/hexa-sort/stack-cleared';
import type { SoundEffect, SoundPlayer } from './sound-player';

// The sound of the app (APP-FR-10, view 4.3, issue #50). It is the audio Facade (statement §3.3):
// one interface for the sound effects, the background music and the one mute of both.
// The composition root creates it once (single scope, classes.md decision 18). It listens to
// `GameEventBus`, and `LoadSettings` and `UpdateSettings` set it through the `SoundSwitch` port.
// It starts muted, so nothing plays before the stored settings arrive. The music starts when the
// sound is set on, and a mute stops the music and every effect.
// Each of these events plays one effect: `LinesCleared`, `TileMerged`, `StackCleared` and
// `GameEnded`, with one effect for a victory and one for a defeat. Another event plays nothing.
// So Hexa Fit, which has no event of a move, sounds only when its game ends.
// `tap()` plays the press of a button, under the same mute.
export class AudioManager implements SoundSwitch, GameEventListener {
  private muted = true;

  constructor(private readonly player: SoundPlayer) {}

  // A repeated value changes nothing, so a saved language does not restart the music.
  // A player that fails stops here: the same save of the settings also keeps the language.
  setMuted(muted: boolean): void {
    if (muted === this.muted) return;
    this.muted = muted;
    try {
      if (muted) this.player.silence();
      else this.player.playMusic();
    } catch {
      // A sound that fails has no place to report to. The app goes on.
    }
  }

  // The press of a button. A player that fails stops here, so the button still acts.
  tap(): void {
    if (this.muted) return;
    try {
      this.player.play('tap');
    } catch {
      // A sound that fails has no place to report to. The app goes on.
    }
  }

  // A player that fails throws here. `GameEventBus` then gives the event to the other listeners,
  // and `ApplyMove` counts one failed delivery.
  onEvent(event: GameEvent): void {
    if (this.muted) return;
    const effect = effectOf(event);
    if (effect !== undefined) this.player.play(effect);
  }
}

function effectOf(event: GameEvent): SoundEffect | undefined {
  if (event instanceof LinesCleared) return 'lines-cleared';
  if (event instanceof TileMerged) return 'tile-merged';
  if (event instanceof StackCleared) return 'stack-cleared';
  if (event instanceof GameEnded) return event.isVictory() ? 'victory' : 'defeat';
  return undefined;
}
