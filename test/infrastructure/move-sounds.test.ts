/** @jest-environment node */
import { FitStateMapper } from '../../src/adapters/fit-state-mapper';
import { GameEventBus } from '../../src/adapters/game-event-bus';
import { LinesStateMapper } from '../../src/adapters/lines-state-mapper';
import { MergeStateMapper } from '../../src/adapters/merge-state-mapper';
import { SortStateMapper } from '../../src/adapters/sort-state-mapper';
import { type StateMapper, withDefaultAnswers } from '../../src/adapters/state-mapper';
import type { ApplyMoveRequest } from '../../src/application/game/apply-move';
import type { MoveResult } from '../../src/application/game/move-result';
import type { UseCase } from '../../src/application/use-case';
import { HexAxis, type HexCoord } from '../../src/domain/engine/geometry/hex-topology';
import { PlacePiece } from '../../src/domain/variants/hexa-lines/place-piece';
import { TrayPosition } from '../../src/domain/variants/hexa-lines/tray-position';
import { Slide, SlideSense } from '../../src/domain/variants/hexa-merge/slide';
import { AudioManager } from '../../src/infrastructure/sound/audio-manager';
import {
  FLASH_IN_MS,
  FLASH_OUT_MS,
  SLIDE_MS,
  SNAP_MS,
  STEP_MS,
  TRAVEL_MS,
} from '../../src/infrastructure/board/move-timing';
import { gameUseCases, valueOf } from '../support/application/game-use-cases';
import { ManualTimeline } from '../support/doubles/manual-timeline';
import { RecordingSoundPlayer } from '../support/doubles/recording-sound-player';
import { square, squareTopology, type SquareCoord } from '../support/engine/square-topology';
import { MergeMoveMother } from '../support/mothers/move-merge-mother';
import { FitMoveMother } from '../support/mothers/move-fit-mother';
import { LinesMoveMother } from '../support/mothers/move-lines-mother';
import { SortMoveMother } from '../support/mothers/move-sort-mother';
import { threeDominoFitFactory } from '../support/variants/hexa-fit/fit-game';
import {
  linesFactory,
  linesGame,
  linesState,
  piece,
} from '../support/variants/hexa-lines/lines-game';
import { mergeFactory, mergeGame } from '../support/variants/hexa-merge/merge-game';
import {
  placeFrom,
  row,
  sortFactory,
  sortGame,
  sortState,
  stack,
} from '../support/variants/hexa-sort/sort-game';

// Issue #699: the state mapper of a game says which sound each step of the animation of a move
// plays, and `AudioManager` plays it when the step starts. Each test plays one move through the
// real engine, `ApplyMove` and the event bus, gives the events of the move to the real state mapper
// of its game, and hands the steps to `AudioManager`, as `GameStage` hands them to the root.
// The sound player is the boundary, so a recording player replaces it. The timeline of the sound
// is a boundary too: a manual timeline replaces the timers, so a test names the time of each sound.

const END = 10_000;
const MOTION_ON = { isOn: () => false };
const MOTION_REDUCED = { isOn: () => true };

// An `AudioManager` that is on, over a recording player and a manual timeline, subscribed to a bus.
function listening(motion = MOTION_ON) {
  const timeline = new ManualTimeline();
  const player = new RecordingSoundPlayer(timeline.now);
  const audio = new AudioManager(player, motion, timeline.later);
  audio.setMuted(false);
  const bus = new GameEventBus();
  bus.subscribe(audio);
  return { timeline, player, audio, bus };
}

// Plays `move` and hands the steps that `mapper` gives for its events to `audio`. A sound reads no
// view of a space, so the mapper gets no cells of the board before the move.
async function play<TCell, TView, TCellView, TPayloadView, TCoord, TMove>(
  applyMove: UseCase<ApplyMoveRequest<TMove>, MoveResult<TCell, TCoord, TView>>,
  mapper: StateMapper<TCell, TView, TCellView, TPayloadView, TCoord>,
  audio: AudioManager,
  move: TMove,
): Promise<void> {
  const answer = valueOf(await applyMove.execute({ move }));
  audio.playCues(withDefaultAnswers(mapper).animationOf(answer.events ?? [], []));
}

// A Lines game on the 3 x 3 square: two pieces of one cell in the tray, and no line to clear.
async function linesPlacing(bus: GameEventBus, audio: AudioManager) {
  const { games, applyMove } = gameUseCases(linesFactory(), bus);
  games.replace(
    linesGame(linesState(squareTopology, 3, { tray: [piece(square(0, 0)), piece(square(0, 0))] }))
      .engine,
  );
  await play(
    applyMove,
    new LinesStateMapper<SquareCoord>(),
    audio,
    new PlacePiece(TrayPosition.of(0), square(0, 0)),
  );
}

// A Fit game of three dominoes: the first placement ends no game.
async function fitPlacing(bus: GameEventBus, audio: AudioManager) {
  const { startGame, applyMove } = gameUseCases(threeDominoFitFactory(), bus);
  valueOf(await startGame.execute({}));
  await play(applyMove, new FitStateMapper(squareTopology), audio, FitMoveMother.firstDomino());
}

// A Sort game on a row of 3 cells: the placed stack has no neighbor, so nothing cascades.
async function sortPlacing(bus: GameEventBus, audio: AudioManager) {
  const { games, applyMove } = gameUseCases(sortFactory(), bus);
  games.replace(sortGame(sortState({ board: row(3, []), offered: [stack('red'), stack('blue')] })));
  await play(applyMove, new SortStateMapper(squareTopology), audio, placeFrom(0, 1));
}

// A Sort game where the placed stack gives its tiles to a stack that then clears.
async function sortCascading(bus: GameEventBus, audio: AudioManager) {
  const { games, applyMove } = gameUseCases(sortFactory(), bus);
  games.replace(sortGame(SortMoveMother.oneClearState()));
  await play(applyMove, new SortStateMapper(squareTopology), audio, placeFrom(0, 1));
}

// A Sort game whose one goal clears with the placed stack, so the move ends the game.
async function sortWinning(bus: GameEventBus, audio: AudioManager) {
  const { games, applyMove } = gameUseCases(sortFactory(), bus);
  games.replace(sortGame(SortMoveMother.lastGoalState()));
  await play(applyMove, new SortStateMapper(squareTopology), audio, placeFrom(0, 1));
}

describe('The sound of a move', () => {
  it('should_play_the_place_sound_when_a_move_of_each_variant_puts_a_piece', async () => {
    const heard: Record<string, readonly (readonly [number, string])[]> = {};
    for (const [variant, put] of [
      ['lines', linesPlacing],
      ['fit', fitPlacing],
      ['sort', sortPlacing],
    ] as const) {
      const { timeline, player, audio, bus } = listening();
      await put(bus, audio);
      timeline.elapse(END);
      heard[variant] = player.played();
    }

    expect(heard).toEqual({ lines: [[0, 'place']], fit: [[0, 'place']], sort: [[0, 'place']] });
  });

  it('should_play_the_lines_cleared_sound_after_the_snap_when_a_lines_move_clears_a_line', async () => {
    const { timeline, player, audio, bus } = listening();
    const { games, applyMove } = gameUseCases(linesFactory(), bus);
    games.replace(linesGame(LinesMoveMother.threeLineBoard()).engine);

    await play(
      applyMove,
      new LinesStateMapper<SquareCoord>(),
      audio,
      new PlacePiece(TrayPosition.of(0), square(0, 0)),
    );
    timeline.elapse(END);

    expect(player.played()).toEqual([
      [0, 'place'],
      [SNAP_MS, 'lines-cleared'],
    ]);
  });

  it('should_play_the_stack_cleared_sound_after_the_transfers_before_it_when_a_sort_move_cascades', async () => {
    const { timeline, player, audio, bus } = listening();

    await sortCascading(bus, audio);
    timeline.elapse(END);

    expect(player.played()).toEqual([
      [0, 'place'],
      [SNAP_MS + TRAVEL_MS + STEP_MS, 'stack-cleared'],
    ]);
  });

  it('should_play_the_tile_merged_sound_after_the_slide_when_a_merge_move_merges_tiles', async () => {
    const { timeline, player, audio, bus } = listening();
    const { games, applyMove } = gameUseCases(mergeFactory(), bus);
    games.replace(mergeGame(MergeMoveMother.twoTilesOf2()).engine);

    await play(
      applyMove,
      new MergeStateMapper<HexCoord>(),
      audio,
      Slide.of(HexAxis.q, SlideSense.forward),
    );
    timeline.elapse(END);

    expect(player.played()).toEqual([[SLIDE_MS, 'tile-merged']]);
  });

  it('should_play_no_waiting_sound_when_the_player_undoes_a_move_during_a_cascade', async () => {
    const { timeline, player, audio, bus } = listening();
    await sortCascading(bus, audio);
    timeline.elapse(SNAP_MS);

    audio.dropMoveSounds();
    timeline.elapse(END);

    expect(player.played()).toEqual([[0, 'place']]);
  });

  it('should_play_no_sound_when_the_step_of_the_move_declares_no_cue', () => {
    const { timeline, player, audio } = listening();

    audio.playCues([
      { kind: 'snap', spaces: [] },
      { kind: 'bump', spaces: [] },
      { kind: 'wave', spaces: [] },
      { kind: 'shake' },
    ]);
    timeline.elapse(END);

    expect(player.played()).toEqual([]);
  });

  it('should_play_the_victory_sound_when_the_last_step_ends_after_a_move_that_ends_the_game', async () => {
    const { timeline, player, audio, bus } = listening();

    await sortWinning(bus, audio);
    timeline.elapse(END);

    expect(player.played()).toEqual([
      [0, 'place'],
      [SNAP_MS + TRAVEL_MS + STEP_MS, 'stack-cleared'],
      [SNAP_MS + TRAVEL_MS + STEP_MS + FLASH_IN_MS + FLASH_OUT_MS, 'victory'],
    ]);
  });

  it('should_play_every_sound_at_once_when_the_system_reduces_motion', async () => {
    const { timeline, player, audio, bus } = listening(MOTION_REDUCED);

    await sortWinning(bus, audio);
    timeline.elapse(END);

    expect(player.played()).toEqual([
      [0, 'place'],
      [0, 'stack-cleared'],
      [0, 'victory'],
    ]);
  });

  it('should_drop_the_waiting_sounds_when_a_new_move_starts', async () => {
    const { timeline, player, audio, bus } = listening();
    await sortCascading(bus, audio);
    timeline.elapse(SNAP_MS);

    audio.playCues([]);
    timeline.elapse(END);

    expect(player.played()).toEqual([[0, 'place']]);
  });

  it('should_play_no_sound_when_the_sound_is_off', async () => {
    const { timeline, player, audio, bus } = listening();
    audio.setMuted(true);

    await sortWinning(bus, audio);
    timeline.elapse(END);

    expect(player.played()).toEqual([]);
  });
});
