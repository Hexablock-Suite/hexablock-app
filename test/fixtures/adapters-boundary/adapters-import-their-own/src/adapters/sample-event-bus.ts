// Wiring of the fixture that belongs to neither group, as the event bus family is in the real
// layer: it reads both groups, and no rule of the boundary stops it.
import { shown } from './sample-presenter';
import { stored } from './sample-repository';

export const wired = (): [string, string] => [shown(), stored('key')];
