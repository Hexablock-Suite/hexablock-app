// A presentation adapter of the fixture that imports the data adapter as a value.
import { readRecord } from './sample-repository';

export const shown = (key: string): string => readRecord(key);
