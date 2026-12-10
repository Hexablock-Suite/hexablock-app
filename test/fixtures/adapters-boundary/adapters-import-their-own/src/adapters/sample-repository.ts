// A data adapter of the fixture that imports only its own group and the shared helper.
import { onlyValue } from './delivered';

import { otherRecord } from './sample-other-repository';

export const stored = (key: string): string => onlyValue(otherRecord(key));
