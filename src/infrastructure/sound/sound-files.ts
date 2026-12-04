import type { AudioSource } from 'expo-audio';

import type { SoundEffect } from './sound-player';

// The audio files of the app: the background music and one file for each effect.
export interface SoundFiles {
  readonly music?: AudioSource;
  readonly effects: Readonly<Partial<Record<SoundEffect, AudioSource>>>;
}

// The app bundles no audio file yet (#50), so it plays no sound. A person chooses each file,
// checks that its license allows the use and records its author, source and license
// (statement §9) in `docs/ASSETS.md`. Then that person adds the file under `assets/audio/` and
// names it here, for example `music: require('../../../assets/audio/<file>') as number`.
export const soundFiles: SoundFiles = { effects: {} };
