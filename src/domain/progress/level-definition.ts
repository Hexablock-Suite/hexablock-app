import { TopologyId } from '../shared/topology-id';
import type { ValueReceiver } from '../shared/value-receiver';
import type { ILevelBuilder } from './level-builder';
import { LevelId } from './level-id';

// The data of one level file in the shared level format (DS-6, issues #166 and #168).
// An adapter of an outer layer reads the file and creates the definition with `of()`
// (classes.md decision 24). The definition lives in layer 1, so a level builder can read it.
// Layer 2 names it too, because a repository port returns it.
// It is a value object: it never changes, and two definitions are equal when their data is equal.
// The text and the numbers of the file stay in the parameter of `of()` and in private fields
// (APP-NFR-25).
// `of()` turns the level id into a `LevelId` and the topology into a `TopologyId`.
// Each one refuses a wrong text. `of()` also refuses an order or a version that is not a whole
// number of 1 or more.
// The definition keeps the section as JSON text. Each build parses a new copy,
// so neither the caller nor a builder can change the section of the definition.
// A builder reads the topology and the section. The list of levels reads the level id,
// the order and the topology (#168). The version tells two copies of one level apart:
// `replaces()` compares two versions, and `ChooseLevelCopies` applies DS-11 (#48, #564).
export class LevelDefinition {
  private constructor(
    private readonly id: LevelId,
    private readonly order: number,
    private readonly version: number,
    private readonly topology: TopologyId,
    private readonly section: string,
  ) {
    Object.freeze(this);
  }

  // A file with no section throws a RangeError. Only a cast or a broken file leaves it out.
  // An order that is not a whole number of 1 or more throws a RangeError,
  // and the error carries the order as its `cause` (issue #237).
  // A version that is not a whole number of 1 or more throws a RangeError too,
  // and the error carries the version as its `cause` (#48). The first copy of a level has
  // the version 1 (DS-6).
  static of(level: {
    levelId: string;
    order: number;
    version: number;
    topology: string;
    section: unknown;
  }): LevelDefinition {
    const section = JSON.stringify(level.section) as string | undefined;
    if (section === undefined) throw new RangeError('A level file needs a section.');
    if (!isWholeFromOne(level.order)) {
      throw new RangeError('A level order needs a whole number of 1 or more.', {
        cause: level.order,
      });
    }
    if (!isWholeFromOne(level.version)) {
      throw new RangeError('A level version needs a whole number of 1 or more.', {
        cause: level.version,
      });
    }
    return new LevelDefinition(
      LevelId.of(level.levelId),
      level.order,
      level.version,
      TopologyId.of(level.topology),
      section,
    );
  }

  // Director of the Builder pattern (classes.md decision 15): the definition gives the builder
  // its topology, then a new copy of its section, and then it asks the builder for the level.
  buildWith<TLevel>(builder: ILevelBuilder<TLevel>): TLevel {
    return builder.withTopology(this.topology).withSection(JSON.parse(this.section)).build();
  }

  // Gives the parts that `of()` takes to `receiver`, with the level id and the topology as value
  // objects and a new copy of the section. It returns nothing. Only an adapter of the edge calls
  // it, to save the copy that the player played (#531, rule R-no-delivery-call), and `of()`
  // builds the definition again from the saved parts.
  deliverTo(
    receiver: ValueReceiver<
      readonly [
        levelId: LevelId,
        order: number,
        version: number,
        topology: TopologyId,
        section: unknown,
      ]
    >,
  ): void {
    receiver.receive([
      this.id,
      this.order,
      this.version,
      this.topology,
      JSON.parse(this.section) as unknown,
    ]);
  }

  // The id of the level. The list of levels names each level with it, and the progress
  // keeps the result of a level under it (#168). A `LevelId` never changes.
  levelId(): LevelId {
    return this.id;
  }

  // Tells if the level is played on the figure `figure`: its topology names that figure
  // (S3-08 in #151). A level builder refuses a level of another figure.
  isPlayedOn(figure: TopologyId): boolean {
    return this.topology.equals(figure);
  }

  // Tells if this level comes before `other` in the list of its game, by the `order` of the file
  // (S3-12 in #151). A level of an equal order does not come before.
  comesBefore(other: LevelDefinition): boolean {
    return this.order < other.order;
  }

  // Tells if this copy of a level replaces the copy `other` (DS-11, #48): both copies have one
  // level id, and this copy has the higher version. A copy of an equal or a lower version does not
  // replace `other`, and a copy of another level never replaces it. `ChooseLevelCopies` knows
  // which copy the app bundles, so it keeps the bundled copy when no copy replaces it.
  replaces(other: LevelDefinition): boolean {
    return this.id.equals(other.id) && this.version > other.version;
  }

  // Two definitions are equal when they hold the same level id, order, version, topology and
  // section text.
  equals(other: LevelDefinition): boolean {
    return (
      this.id.equals(other.id) &&
      this.order === other.order &&
      this.version === other.version &&
      this.topology.equals(other.topology) &&
      this.section === other.section
    );
  }
}

// Whether `value` is a whole number of 1 or more, as the level format asks for the order and
// the version.
function isWholeFromOne(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 1;
}
