import type { SoundEffect, SoundPlayer } from '../../../src/infrastructure/sound/sound-player';

// A double of the `SoundPlayer` driver (#50, #699). It keeps each effect that plays, with the
// time that `now()` gives at that moment, in the order of the calls. The music and the silence
// are not effects, so it keeps no record of them.
export class RecordingSoundPlayer implements SoundPlayer {
  private readonly heard: [number, SoundEffect][] = [];

  constructor(private readonly now: () => number = () => 0) {}

  play(effect: SoundEffect): void {
    this.heard.push([this.now(), effect]);
  }

  playMusic(): void {
    // The music is no effect.
  }

  silence(): void {
    // The silence is no effect.
  }

  // The time and the name of each effect that played.
  played(): readonly (readonly [number, SoundEffect])[] {
    return [...this.heard];
  }

  // The name of each effect that played, with no time.
  effects(): readonly SoundEffect[] {
    return this.heard.map(([, effect]) => effect);
  }
}
