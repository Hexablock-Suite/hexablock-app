# Assets

The files of third parties that the app bundles, with their author, source and license (statement §9).

## Fonts

The app draws every text in one face, Young Serif, with lining figures, as the team prototype does ([#678](https://github.com/Hexablock-Suite/hexablock-app/issues/678)). `CompositionRootProvider` of `src/infrastructure/root-provider.tsx` loads the file with `expo-font` before the first screen, and the style `display` of `src/infrastructure/ui/theme.ts` names it. The face has one weight and no italic, so no style asks for bold or italic.

| File                                  | Use                   | Author                                           | Source                                                                                                                                                                      | License                                                                              |
| ------------------------------------- | --------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `assets/fonts/YoungSerif-Regular.ttf` | Every text of the app | The Young Serif Project Authors (copyright 2023) | [google/fonts, `ofl/youngserif/`](https://github.com/google/fonts/tree/main/ofl/youngserif), from [noirblancrouge/YoungSerif](https://github.com/noirblancrouge/YoungSerif) | SIL Open Font License 1.1, text in [`assets/fonts/OFL.txt`](../assets/fonts/OFL.txt) |

The license lets the app bundle and ship the font. Its text travels next to the file, and the font is not sold alone.

## Audio

The app bundles no audio file yet, so it plays no sound ([#50](https://github.com/Hexablock-Suite/hexablock-app/issues/50), APP-FR-10). The code and the mute are in place.

A person completes the sound:

1. Choose one file for the background music and one for each effect: `lines-cleared`, `tile-merged`, `stack-cleared`, `victory` and `defeat`. A sound with no file stays silent.
2. Check that the license of each file allows the use.
3. Add each file under `assets/audio/`, and add its row to the table below.
4. Name each file in [`sound-files.ts`](../src/infrastructure/sound/sound-files.ts) with `require()`.
5. Do the check on a phone: the effects and the music play, the mute silences both, and the mute is still on after a restart.

| File | Plays | Author | Source | License |
| ---- | ----- | ------ | ------ | ------- |
