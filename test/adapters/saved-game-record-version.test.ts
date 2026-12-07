import type { MoveCodec } from '../../src/adapters/move-codec';
import { savedGameText, savedPlayIn } from '../../src/adapters/saved-game-record';
import type { SavedPlay } from '../../src/application/ports/saved-game';
import { RandomDraw } from '../../src/domain/engine/random/random-draw';
import { Score } from '../../src/domain/shared/score';

// Issue #705: each variant brings the version of its saved record in its move codec, so a change
// of one variant raises one version and leaves the saved games of the other variants readable.
// The cases run the real record writer and reader. Only the codecs are stubs, because the real
// codecs hold one version for each variant today.

const codecOfVersion = (version: number): MoveCodec<number> => ({
  version,
  toData: (move) => move,
  toMove: (data) => data as number,
});

const NO_ACTION_PLAYED: SavedPlay<number> = {
  draw: RandomDraw.of(0.5),
  actions: [],
  score: Score.of(0),
  occupiedSpaces: 0,
};

const OLDER = codecOfVersion(3);
const NEWER = codecOfVersion(4);

describe('the version of a saved record (#705)', () => {
  it('should_write_the_version_of_the_codec_when_a_record_is_written', () => {
    const text = savedGameText(NO_ACTION_PLAYED, NEWER);

    expect((JSON.parse(text) as { version: number }).version).toBe(NEWER.version);
  });

  it('should_read_the_record_when_its_version_is_the_version_of_the_codec', () => {
    const text = savedGameText(NO_ACTION_PLAYED, NEWER);

    expect(() => savedPlayIn(text, NEWER)).not.toThrow();
  });

  it('should_refuse_the_record_when_its_version_is_not_the_version_of_the_codec', () => {
    const text = savedGameText(NO_ACTION_PLAYED, OLDER);

    expect(() => savedPlayIn(text, NEWER)).toThrow(RangeError);
  });

  it('should_keep_the_record_of_another_variant_readable_when_the_version_of_one_codec_goes_up', () => {
    // The same older text: a variant that keeps its codec reads it, and the variant that raised its
    // version refuses it. Two variants never share one version.
    const olderText = savedGameText(NO_ACTION_PLAYED, OLDER);

    expect(() => savedPlayIn(olderText, OLDER)).not.toThrow();
    expect(() => savedPlayIn(olderText, NEWER)).toThrow(RangeError);
  });
});
