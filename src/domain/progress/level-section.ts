import type { ValueReceiver } from '../shared/value-receiver';

// The section of one level: the part of the shared level format that each game has of its own
// (DS-6, issue #525). The domain does not know its format. A `LevelDefinition` keeps it,
// and only an adapter of layer 3 reads it (classes.md decision 24).
// A section is immutable: it never changes.
export interface ILevelSection {
  // Two sections are equal when they hold equal data.
  equals(other: ILevelSection): boolean;
  // Gives a new copy of the data of the section to `receiver`. It returns nothing.
  // Only an adapter of the edge calls it (rule R-no-delivery-call).
  deliverTo(receiver: ValueReceiver<unknown>): void;
}

// The reader of the section of one game (issue #525). It turns each part of `section`
// into domain values, and it gives each part to the typed step of `builder`.
// A section that breaks the format of its game throws a RangeError.
// An adapter of layer 3 implements it, so a change of the format of a level file
// changes no file of the domain.
export interface ILevelReader<TBuilder> {
  read(section: ILevelSection, builder: TBuilder): void;
}
