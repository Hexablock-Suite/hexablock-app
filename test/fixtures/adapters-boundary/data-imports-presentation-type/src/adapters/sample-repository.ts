// A data adapter of the fixture that imports the presentation adapter only as a type.
import type { ScreenText } from './sample-presenter';

export const stored = (text: ScreenText): ScreenText => text;
