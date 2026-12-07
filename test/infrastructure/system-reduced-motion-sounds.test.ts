import { AccessibilityInfo } from 'react-native';

import type { AnimationStep } from '../../src/adapters/state-mapper';
import { SNAP_MS } from '../../src/infrastructure/board/move-timing';
import { AudioManager } from '../../src/infrastructure/sound/audio-manager';
import { ManualTimeline } from '../support/doubles/manual-timeline';
import { RecordingSoundPlayer } from '../support/doubles/recording-sound-player';

// Issue #714: one reader of the reduced-motion setting of the system serves the sound, the scenes
// and the drag. `AudioManager` builds that reader when no test gives one, so these cases play
// the cues of a move through the real reader. The platform is the boundary: `AccessibilityInfo`
// answers what a test says, and a manual timeline replaces the timers.

// Two steps: the second one starts after the snap of the first.
const STEPS: readonly AnimationStep<number>[] = [
  { kind: 'snap', spaces: [], cue: 'place' },
  { kind: 'bump', spaces: [], cue: 'stack-cleared' },
];

type Change = (on: boolean) => void;

// A platform that answers `answer` to the first read and keeps the listener of the changes.
function platform(answer: boolean | Error) {
  const listeners: Change[] = [];
  const remove = jest.fn();
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockImplementation(() =>
      answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer),
    );
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation((_name, listener) => {
    listeners.push(listener as Change);
    return { remove };
  });
  return { change: (on: boolean) => listeners.forEach((listener) => listener(on)) };
}

// An `AudioManager` that is on, with the reader of the system, after its first answer.
async function listening() {
  const timeline = new ManualTimeline();
  const player = new RecordingSoundPlayer(timeline.now);
  const audio = new AudioManager(player, undefined, timeline.later);
  audio.setMuted(false);
  await Promise.resolve();
  await Promise.resolve();
  return { timeline, player, audio };
}

describe('The sound of a move with the reader of the system', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should_play_every_sound_at_once_when_the_system_answers_reduced_motion_on', async () => {
    platform(true);
    const { timeline, player, audio } = await listening();

    audio.playCues(STEPS);
    timeline.elapse(SNAP_MS);

    expect(player.played()).toEqual([
      [0, 'place'],
      [0, 'stack-cleared'],
    ]);
  });

  it('should_play_each_sound_with_its_step_when_the_system_answers_reduced_motion_off', async () => {
    platform(false);
    const { timeline, player, audio } = await listening();

    audio.playCues(STEPS);
    timeline.elapse(SNAP_MS);

    expect(player.played()).toEqual([
      [0, 'place'],
      [SNAP_MS, 'stack-cleared'],
    ]);
  });

  it('should_play_each_sound_with_its_step_when_the_system_has_no_such_setting', async () => {
    platform(new Error('no setting'));
    const { timeline, player, audio } = await listening();

    audio.playCues(STEPS);
    timeline.elapse(SNAP_MS);

    expect(player.played()).toEqual([
      [0, 'place'],
      [SNAP_MS, 'stack-cleared'],
    ]);
  });

  it('should_play_every_sound_at_once_when_the_player_turns_reduced_motion_on_later', async () => {
    const system = platform(false);
    const { timeline, player, audio } = await listening();

    system.change(true);
    audio.playCues(STEPS);
    timeline.elapse(SNAP_MS);

    expect(player.played()).toEqual([
      [0, 'place'],
      [0, 'stack-cleared'],
    ]);
  });
});
