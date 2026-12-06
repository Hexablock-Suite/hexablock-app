import type { AudioSource } from 'expo-audio';

import type { SoundEffect } from './sound-player';

// The audio files of the app: the background music and one file for each effect.
export interface SoundFiles {
  readonly music?: AudioSource;
  readonly effects: Readonly<Partial<Record<SoundEffect, AudioSource>>>;
}

// The team synthesized the files from the audio code of its prototype (`pnpm sounds:generate`).
// `docs/ASSETS.md` records the recipe and the license of each one.
export const soundFiles: SoundFiles = {
  music: require('../../../assets/audio/music-loop.wav') as number,
  effects: {
    'lines-cleared': require('../../../assets/audio/lines-cleared.wav') as number,
    'tile-merged': require('../../../assets/audio/tile-merged.wav') as number,
    'stack-cleared': require('../../../assets/audio/stack-cleared.wav') as number,
    victory: require('../../../assets/audio/victory.wav') as number,
    defeat: require('../../../assets/audio/defeat.wav') as number,
    place: require('../../../assets/audio/place.wav') as number,
    tap: require('../../../assets/audio/tap.wav') as number,
    invalid: require('../../../assets/audio/invalid.wav') as number,
  },
};
