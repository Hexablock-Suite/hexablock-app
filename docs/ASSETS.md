# Assets

The files of third parties that the app bundles, with their author, source and license (statement §9).

## Fonts

The app draws every text in one face, Young Serif, with lining figures, as the team prototype does ([#678](https://github.com/Hexablock-Suite/hexablock-app/issues/678)). `CompositionRootProvider` of `src/infrastructure/root-provider.tsx` loads the file with `expo-font` before the first screen, and the style `display` of `src/infrastructure/ui/theme.ts` names it. The face has one weight and no italic, so no style asks for bold or italic.

| File                                  | Use                   | Author                                           | Source                                                                                                                                                                      | License                                                                              |
| ------------------------------------- | --------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `assets/fonts/YoungSerif-Regular.ttf` | Every text of the app | The Young Serif Project Authors (copyright 2023) | [google/fonts, `ofl/youngserif/`](https://github.com/google/fonts/tree/main/ofl/youngserif), from [noirblancrouge/YoungSerif](https://github.com/noirblancrouge/YoungSerif) | SIL Open Font License 1.1, text in [`assets/fonts/OFL.txt`](../assets/fonts/OFL.txt) |

The license lets the app bundle and ship the font. Its text travels next to the file, and the font is not sold alone.

## Audio

No sound of the app was copied, and no third party holds rights over one ([#50](https://github.com/Hexablock-Suite/hexablock-app/issues/50), APP-FR-10). The team generated every file by synthesis, note by note, from the audio code of the prototype of Juan Quintana (`src/infra/audio.ts`), which uses Web Audio and no file. The files are the work of the team and carry the license of the repository.

Each file is mono, 16-bit PCM at 44 100 Hz. A note is an oscillator with an exponential envelope: the gain goes from 0.0001 to the volume in 10 ms and back to 0.0001 at the end of the duration, and the oscillator runs 20 ms longer. The sum of the notes goes through a master gain of 0.6. A note of step `n` has the frequency `semi(n) = 523.25 * 2^(n/12)` Hz. One more gain, the same for every file, brings the loudest sample of the nine files to 0.9 of full scale, so no sample clips and the music stays as quiet against the effects as in the prototype. Since #294 that loudest sample is in `place`, so the files of #50 came out about 6 % quieter (gain 7.593 in place of 8.065) and keep their balance.

| File                             | Plays                                                    | Author                                        | Source                                     | License                       |
| -------------------------------- | -------------------------------------------------------- | --------------------------------------------- | ------------------------------------------ | ----------------------------- |
| `assets/audio/lines-cleared.wav` | `LinesCleared` (prototype `clear`, param 2)              | The team, from the prototype of Juan Quintana | Own synthesis, `audio.ts` of the prototype | The license of the repository |
| `assets/audio/tile-merged.wav`   | `TileMerged` (`merge`, param 8)                          | The team, from the prototype of Juan Quintana | Own synthesis, `audio.ts` of the prototype | The license of the repository |
| `assets/audio/stack-cleared.wav` | `StackCleared` (`goal`)                                  | The team, from the prototype of Juan Quintana | Own synthesis, `audio.ts` of the prototype | The license of the repository |
| `assets/audio/victory.wav`       | `GameEnded`, a win (`win`)                               | The team, from the prototype of Juan Quintana | Own synthesis, `audio.ts` of the prototype | The license of the repository |
| `assets/audio/defeat.wav`        | `GameEnded`, a loss (`lose`)                             | The team, from the prototype of Juan Quintana | Own synthesis, `audio.ts` of the prototype | The license of the repository |
| `assets/audio/tap.wav`           | The press of a button (`tap`)                            | The team, from the prototype of Juan Quintana | Own synthesis, `audio.ts` of the prototype | The license of the repository |
| `assets/audio/place.wav`         | `PiecePlaced`, `PieceFitted` and `StackPlaced` (`place`) | The team, from the prototype of Juan Quintana | Own synthesis, `audio.ts` of the prototype | The license of the repository |
| `assets/audio/invalid.wav`       | A drop on a red place and a rejected move (`invalid`)    | The team, from the prototype of Juan Quintana | Own synthesis, `audio.ts` of the prototype | The license of the repository |
| `assets/audio/music-loop.wav`    | The background music, in a loop                          | The team, from the prototype of Juan Quintana | Own synthesis, `audio.ts` of the prototype | The license of the repository |

### Recipes

| File            | Length | Notes (wave, volume, duration of each note)                                                                                                                    |
| --------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lines-cleared` | 0.60 s | Steps 0, 4, 7, 12, one note every 60 ms; triangle, 0.16, 0.18 s                                                                                                |
| `tile-merged`   | 0.40 s | One note of `220 * 2^(3/5)` Hz (the tile 8, so log2 = 3); sine, 0.20, 0.14 s                                                                                   |
| `stack-cleared` | 0.60 s | Steps 5, 12, 17, one note every 70 ms; triangle, 0.16, 0.25 s                                                                                                  |
| `victory`       | 1.20 s | Steps 0, 4, 7, 12, 16, one note every 110 ms; triangle, 0.18, 0.30 s                                                                                           |
| `defeat`        | 1.00 s | Steps -5, -9, -12, -17, one note every 160 ms; sine, 0.18, 0.30 s                                                                                              |
| `tap`           | 0.10 s | One note of 880 Hz; square, 0.05, 0.05 s                                                                                                                       |
| `place`         | 0.20 s | One note of 196 Hz; triangle, 0.22, 0.12 s. One note of 294 Hz 20 ms later; sine, 0.10, 0.08 s                                                                 |
| `invalid`       | 0.25 s | One note of 150 Hz; square, 0.06, 0.12 s. One note of 130 Hz 80 ms later; square, 0.06, 0.12 s                                                                 |
| `music-loop`    | 6.72 s | 16 notes, one every 420 ms, steps `0 4 7 9 7 4 2 4 0 4 7 12 9 7 4 2` minus 12; sine, 0.035, 0.5 s. Every fourth note adds the step minus 24; sine, 0.03, 0.9 s |

A square wave sums the odd harmonics below 22 050 Hz, as the square of Web Audio has no partial above the Nyquist frequency.

The music loop wraps: the tail of the last notes is added to the start of the file, so the loop has no cut. `DeviceSoundPlayer` sets `loop` on the music player. It loads every file at its first sound, which comes from the load of the settings, never in the server render of the web (#690), and starts the music only once its player has loaded, because the phone loses a play sent before the load, and starts it again with the next sound when a browser refused it before the first touch (#695). It keeps three players for each effect, used in turn, so two effects of one move do not cut each other. It waits for the rewind of a player before it plays it, because a play sent before the rewind ends starts at the end of the file and sounds nothing. The buttons of the screens play `tap` through `AudioManager`, so the one mute silences them too. Since #294 a piece, a fitted piece or a stack that lands plays `place` with the first event of its move, and a drop on a red place or a move that the rules reject plays `invalid`, both through `AudioManager` under the same mute.

### How to make the files again

Run `pnpm sounds:generate`. The script `scripts/audio/generate-sounds.mjs` holds the recipes above, uses no dependency and writes the same bytes each time. To change a sound, edit its recipe in the script, run it and commit the new files.

### Check on a phone

The effects and the music play, the mute silences both, and the mute is still on after a restart.
