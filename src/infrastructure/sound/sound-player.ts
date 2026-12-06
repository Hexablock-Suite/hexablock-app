// One sound effect of the app (APP-FR-10, #50). Each name stands for one kind of game event,
// `tap` for the press of a button, and `invalid` for a move that the game refuses (#294).
export type SoundEffect =
  | 'lines-cleared'
  | 'tile-merged'
  | 'stack-cleared'
  | 'victory'
  | 'defeat'
  | 'place'
  | 'tap'
  | 'invalid';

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
