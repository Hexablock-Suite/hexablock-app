// A presentation adapter of the fixture that imports only its own group and the shared helper.
import { onlyValue } from './delivered';

import { otherText } from './sample-other-presenter';

export const shown = (): string => onlyValue(otherText());
