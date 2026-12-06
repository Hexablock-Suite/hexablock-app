// One sound effect of the app (APP-FR-10, #50). Each name stands for one kind of game event,
// and `tap` for the press of a button.
export type SoundEffect =
  | 'lines-cleared'
  | 'tile-merged'
  | 'stack-cleared'
  | 'victory'
  | 'defeat'
  | 'tap';

// The driver of the native player (view 4.3, #50). `AudioManager` plays through it.
// The app takes `DeviceSoundPlayer`.
export interface SoundPlayer {
  // Plays the effect `effect` once, from its start.
  play(effect: SoundEffect): void;
  // Plays the background music in a loop.
  playMusic(): void;
  // Stops the background music and every effect.
  silence(): void;
}
