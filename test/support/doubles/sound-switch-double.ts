import type { SoundSwitch } from '../../../src/application/ports/sound-switch';

// A double of the `SoundSwitch` port (#50). It keeps each value that a use case sets, in order.
export class SoundSwitchDouble implements SoundSwitch {
  private readonly values: boolean[] = [];

  setMuted(muted: boolean): void {
    this.values.push(muted);
  }

  received(): readonly boolean[] {
    return [...this.values];
  }
}
