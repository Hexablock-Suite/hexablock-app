// A data adapter of the fixture that imports the presentation adapter as a value.
import { screenText } from './sample-presenter';

export const stored = (): string => screenText();
