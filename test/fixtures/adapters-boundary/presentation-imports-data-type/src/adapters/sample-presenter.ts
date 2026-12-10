// A presentation adapter of the fixture that imports the data adapter only as a type.
import type { StoredRecord } from './sample-repository';

export const shown = (record: StoredRecord): string => record.key;
