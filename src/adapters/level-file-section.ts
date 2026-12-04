import { LevelDefinition } from '../domain/progress/level-definition';
import type { ILevelSection } from '../domain/progress/level-section';
import type { ValueReceiver } from '../domain/shared/value-receiver';
import { valueOf } from './delivered';

// The section of one level in the shared level format (DS-6, issue #525). It keeps the data as
// JSON text. So neither the caller nor a reader can change it, and each delivery is a new copy.
// It reads no part of the section: the section reader of the game reads it when the level starts.
export class LevelFileSection implements ILevelSection {
  private constructor(private readonly text: string) {}

  // A section that JSON cannot write throws a RangeError. Only a cast or a broken file
  // leaves it out.
  static of(section: unknown): LevelFileSection {
    const text = JSON.stringify(section) as string | undefined;
    if (text === undefined) throw new RangeError('A level file needs a section.');
    return new LevelFileSection(text);
  }

  // Two sections are equal when they hold equal data. The order of the keys does not count.
  equals(other: ILevelSection): boolean {
    return sameData(valueOf<unknown>(this), valueOf<unknown>(other));
  }

  deliverTo(receiver: ValueReceiver<unknown>): void {
    receiver.receive(JSON.parse(this.text) as unknown);
  }
}

// The definition of one level from its data in the shared level format: a level file, a level of
// the backend or the level copy of a saved game. The section is checked first, and
// `LevelDefinition.of()` then checks the common part.
export function levelDefinitionOf(level: {
  readonly levelId: string;
  readonly order: number;
  readonly version: number;
  readonly topology: string;
  readonly section: unknown;
}): LevelDefinition {
  const section = LevelFileSection.of(level.section);
  const { levelId, order, version, topology } = level;
  return LevelDefinition.of({ levelId, order, version, topology, section });
}

// True when both values of a JSON text hold equal data.
function sameData(left: unknown, right: unknown): boolean {
  if (typeof left !== 'object' || left === null || typeof right !== 'object' || right === null) {
    return left === right;
  }
  const entries = Object.entries(left);
  const others = new Map<string, unknown>(Object.entries(right));
  return (
    Array.isArray(left) === Array.isArray(right) &&
    entries.length === others.size &&
    entries.every(([name, value]) => others.has(name) && sameData(value, others.get(name)))
  );
}
