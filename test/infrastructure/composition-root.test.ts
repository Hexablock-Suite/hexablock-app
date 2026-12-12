/** @jest-environment node */
import type { Delivers } from '../../src/adapters/delivered';
import { LocalProgressRepository } from '../../src/adapters/local-progress-repository';
import { textCatalog, type TextKey } from '../../src/adapters/texts/text-catalog';
import { GameId } from '../../src/domain/shared/game-id';
import { GameProgress } from '../../src/domain/progress/game-progress';
import { TopologyId } from '../../src/domain/shared/topology-id';
import { LevelId } from '../../src/domain/progress/level-id';
import { LevelStatus } from '../../src/domain/progress/level-status';
import { ProgressRecord } from '../../src/domain/progress/progress-model';
import { Score } from '../../src/domain/shared/score';
import { Stars } from '../../src/domain/progress/stars';
import { Outcome } from '../../src/domain/engine/events/outcome';
import { HexGeometry } from '../../src/domain/engine/geometry/hex-geometry';
import { SquareGeometry } from '../../src/domain/engine/geometry/square-geometry';
import { TriangleGeometry } from '../../src/domain/engine/geometry/triangle-geometry';
import { Turns } from '../../src/domain/engine/geometry/turns';
import { PlaceFitPiece } from '../../src/domain/variants/hexa-fit/fit-move';
import { PieceId } from '../../src/domain/variants/hexa-fit/piece-id';
import { SeededRandomSource } from '../../src/infrastructure/seeded-random-source';
import { CompositionRoot } from '../../src/infrastructure/composition-root';
import { EndlessGameKind, LevelGameKind, type GameKind } from '../../src/infrastructure/game-kind';
import { registered, type RegisteredGame } from '../../src/infrastructure/game-registry';
import { registeredGames, type BoardFigure } from '../../src/infrastructure/registered-games';
import type { Clock } from '../../src/domain/engine/turn/clock';
import { InMemoryKeyValueStore } from '../support/adapters/in-memory-key-value-store';
import { errorOf, valueOf } from '../support/application/game-use-cases';
import { RecordingLogger } from '../support/application/recording-logger';
import { delivered } from '../support/engine/value-receiver';
import { ManualClock } from '../support/engine/manual-clock';
import { firstMoveOf } from '../support/engine/variant-game';
import { variantIdOf } from '../support/variants/variant-id';
import { saveIn } from '../support/adapters/saved-progress';
import { SavedGameStoreDouble } from '../support/doubles/saved-game-store-double';
import { RecordingSoundPlayer } from '../support/doubles/recording-sound-player';
import { rootWithLevels } from '../support/infrastructure/root-with-levels';
import { type LevelFile, LevelFileMother } from '../support/mothers/level-file-mother';
import { LevelMother } from '../support/mothers/level-mother';
import { ProgressMother } from '../support/mothers/progress-mother';

// Issue #162: the composition root wires the layers in one place. It builds the drivers and
// the adapters, the game use cases of each registered game and the aspects around them.
// The tests build it with a manual clock and a recording logger, and render nothing.

const FOUR_VARIANTS = ['hexa-lines', 'hexa-fit', 'hexa-sort', 'hexa-merge'];

function testRoot(logger = new RecordingLogger()): CompositionRoot {
  return new CompositionRoot({ clock: new ManualClock(), logger });
}

// The draws of the new games of a test root. Each root draws from a source that takes its seed
// from the clock (issue #417), and each test root takes the same manual clock reading. So the
// n-th start of a test root takes the n-th draw of this source.
const drawsOfTestRoot = () => SeededRandomSource.fromClock(new ManualClock());

// The first valid move of a new game of the draw `draw` of the registered game `gameId` on the
// board figure `figure`, by default the hexagon.
function firstMoveIn(
  root: CompositionRoot,
  gameId: GameId,
  draw = drawsOfTestRoot().next(),
  figure = TopologyId.hex,
): unknown {
  return root
    .registry(figure)
    .gameOf(gameId)
    .withFactory({ use: (_gameId, factory) => firstMoveOf(factory, draw) });
}

// Lets every pending step of the app run.
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

// The tiles of the first board of a new Merge game of `root`, each with its place.
async function firstMergeTilesOf(root: CompositionRoot): Promise<unknown[]> {
  const start = valueOf(await root.gameUseCases(GameId.of('hexa-merge')).startGame.execute({}));
  return start.cells.map(([at, tile]) => [
    delivered(at as Delivers<unknown>),
    delivered(tile as Delivers<unknown>),
  ]);
}

// The languages that the home screen of `root` shows as chosen.
const chosenLanguagesOf = (root: CompositionRoot) =>
  root
    .homePresenter()
    .home()
    .languages.filter(({ chosen }) => chosen)
    .map(({ id }) => id);

// What a home screen that stays open shows at each notice of a change of the settings. The list
// grows while the test runs.
function homesShownByTheRetainedPresenterOf(root: CompositionRoot) {
  const shown: { chosenLanguages: string[]; play: string }[] = [];
  root.homePresenter().subscribeToSettingsChanges(() => {
    shown.push({
      chosenLanguages: chosenLanguagesOf(root),
      play: root.homePresenter().home().play,
    });
  });
  return shown;
}

// A root with the sound on and Spanish in use, whose store refuses each later save of the settings.
async function rootThatCannotSaveTheSettings() {
  const store = new SavedGameStoreDouble();
  const sounds = new RecordingSoundPlayer();
  const root = new CompositionRoot({
    clock: new ManualClock(),
    logger: new RecordingLogger(),
    store,
    sounds,
  });
  await root.homePresenter().onChooseSound(false);
  store.refuseWritesOf('settings');
  return { root, sounds };
}

// The kind of a game with levels and a high score at the same time (#808). It takes the route,
// the keeper of the saved game and the end of a game with levels, and the best score of a game
// with no levels.
class LevelsAndHighScore implements GameKind {
  private readonly levels: GameKind = new LevelGameKind();
  private readonly highScore: GameKind = new EndlessGameKind();
  readonly route = this.levels.route;
  readonly takesLevels = this.levels.takesLevels;

  endOf(...args: Parameters<GameKind['endOf']>) {
    return this.levels.endOf(...args);
  }

  keeperOf(...args: Parameters<GameKind['keeperOf']>) {
    return this.levels.keeperOf(...args);
  }

  bestScoreOf(...args: Parameters<GameKind['bestScoreOf']>) {
    return this.highScore.bestScoreOf(...args);
  }
}

describe('CompositionRoot', () => {
  // The first move of a new game of the draw of a start is valid in the game that `StartGame` of
  // the root opens with that draw.
  it('should_start_each_game_and_accept_one_move_when_the_use_cases_come_from_the_root', async () => {
    const root = testRoot();
    const draws = drawsOfTestRoot();
    const played: string[] = [];

    for (const gameId of root.registry().gameIds()) {
      const { startGame, applyMove } = root.gameUseCases(gameId);
      valueOf(await startGame.execute({}));
      const move = firstMoveIn(root, gameId, draws.next());
      valueOf(await applyMove.execute({ move }));
      played.push(variantIdOf(gameId));
    }

    expect(played).toEqual(FOUR_VARIANTS);
  });

  // Issue #713: the entry card of a game needs the keys `game.<id>.verb` and `game.<id>.line`.
  // `HomePresenter` leaves the card out when one key is missing, and nothing else fails. So a
  // fifth variant that forgets the keys fails here and not in the demo.
  it('should_give_every_registered_game_its_entry_line_when_the_root_builds_the_home_presenter', () => {
    const root = testRoot();

    const games = root.homePresenter().gameSelector().games;
    const withoutEntry = games.filter((game) => game.entry === undefined).map((game) => game.id);

    expect(games.map((game) => game.id)).toEqual(FOUR_VARIANTS);
    expect(withoutEntry).toEqual([]);
  });

  // Issue #635: the presenter takes the text id of each game from its `GameId`, so the name and the
  // place of each game come from the catalog keys of that id, in the order of the registry.
  it('should_name_each_registered_game_with_its_catalog_texts_when_the_root_builds_the_home_presenter', () => {
    const root = testRoot();

    const games = root.homePresenter().gameSelector().games;

    expect(games.map((game) => [game.id, game.name, game.place])).toEqual(
      FOUR_VARIANTS.map((id) => [
        id,
        textCatalog.es[`game.${id}.name` as TextKey],
        textCatalog.es[`game.${id}.place` as TextKey],
      ]),
    );
  });

  it.each([
    ['en', 'es'],
    ['es', 'en'],
  ] as const)(
    'should_use_the_saved_language_in_a_new_home_presenter_when_switching_languages',
    async (language, previousLanguage) => {
      const root = new CompositionRoot({
        clock: new ManualClock(),
        logger: new RecordingLogger(),
        store: new InMemoryKeyValueStore(),
      });

      await root.homePresenter().onChooseLanguage(previousLanguage);
      await root.homePresenter().onChooseLanguage(language);

      expect(
        root
          .homePresenter()
          .home()
          .languages.map(({ id, chosen }) => [id, chosen]),
      ).toEqual([
        ['es', language === 'es'],
        ['en', language === 'en'],
      ]);
    },
  );

  // A home screen that stays open behind the map shows the chosen language when the late save ends,
  // and not before (APP-FR-11).
  it.each([
    ['en', 'es'],
    ['es', 'en'],
  ] as const)(
    'should_refresh_the_retained_home_language_when_a_late_map_save_completes',
    async (language, previousLanguage) => {
      const store = new SavedGameStoreDouble();
      const root = new CompositionRoot({
        clock: new ManualClock(),
        logger: new RecordingLogger(),
        store,
      });
      await root.homePresenter().onChooseLanguage(previousLanguage);
      const shown = homesShownByTheRetainedPresenterOf(root);
      const pendingWrite = store.holdNextWriteOf('settings');

      const mapChoice = root.homePresenter().onChooseLanguage(language);
      await pendingWrite.reached;
      const shownBeforeTheSaveEnds = [...shown];
      pendingWrite.release();
      await mapChoice;

      expect(shownBeforeTheSaveEnds).toEqual([]);
      expect(shown).toEqual([
        { chosenLanguages: [language], play: textCatalog[language]['home.play'] },
      ]);
    },
  );

  it('should_keep_the_sound_off_when_the_player_chooses_another_language', async () => {
    const sounds = new RecordingSoundPlayer();
    const root = new CompositionRoot({
      clock: new ManualClock(),
      logger: new RecordingLogger(),
      store: new InMemoryKeyValueStore(),
      sounds,
    });
    await root.homePresenter().onChooseSound(true);

    await root.homePresenter().onChooseLanguage('en');
    root.tap();

    expect(root.homePresenter().home().sound?.muted).toBe(true);
    expect(sounds.effects()).toEqual([]);
  });

  it('should_not_notify_retained_presenters_when_a_language_save_fails', async () => {
    const { root } = await rootThatCannotSaveTheSettings();
    const shown = homesShownByTheRetainedPresenterOf(root);

    await root.homePresenter().onChooseLanguage('en');

    expect(shown).toEqual([]);
  });

  it('should_keep_the_language_in_use_when_a_language_save_fails', async () => {
    const { root } = await rootThatCannotSaveTheSettings();

    await root.homePresenter().onChooseLanguage('en');

    expect(chosenLanguagesOf(root)).toEqual(['es']);
  });

  it('should_keep_the_sound_on_when_a_language_save_fails', async () => {
    const { root, sounds } = await rootThatCannotSaveTheSettings();

    await root.homePresenter().onChooseLanguage('en');
    root.tap();

    expect(sounds.effects()).toEqual(['tap']);
  });

  it('should_stop_notifying_a_home_presenter_when_its_subscription_is_removed', async () => {
    const root = new CompositionRoot({
      clock: new ManualClock(),
      logger: new RecordingLogger(),
      store: new InMemoryKeyValueStore(),
    });
    const retainedHome = root.homePresenter();
    let refreshes = 0;
    const unsubscribe = retainedHome.subscribeToSettingsChanges(() => {
      refreshes += 1;
    });
    unsubscribe();

    await root.homePresenter().onChooseLanguage('en');

    expect(refreshes).toBe(0);
  });

  it('should_log_each_call_when_the_root_wraps_the_use_cases_in_the_logging_aspect', async () => {
    const logger = new RecordingLogger();
    const { startGame, undoMove } = testRoot(logger).gameUseCases(GameId.of('hexa-lines'));

    await startGame.execute({});
    await undoMove.execute({});

    expect(logger.entries.map((entry) => [entry.useCase, entry.outcome])).toEqual([
      ['StartGame', 'success'],
      ['UndoMove', 'failure'],
    ]);
  });

  // Issue #178: the root wires `RedoMove` over the repository of each game, inside the aspect.
  // The redo of a Fit move that was undone gives back the answer of that move.
  it('should_redo_the_undone_fit_move_and_log_each_call_when_the_root_wires_redo_move', async () => {
    const logger = new RecordingLogger();
    const root = testRoot(logger);
    const { startGame, applyMove, undoMove, redoMove } = root.gameUseCases(GameId.of('hexa-fit'));
    valueOf(await startGame.execute({}));
    // A redo carries no events (#189) and no points of a turn (#294), so both are left out.
    const {
      events: _events,
      points: _points,
      ...played
    } = valueOf(await applyMove.execute({ move: firstMoveIn(root, GameId.of('hexa-fit')) }));
    valueOf(await undoMove.execute({}));

    const redone = valueOf(await redoMove.execute({}));
    const second = errorOf(await redoMove.execute({}));

    expect(redone).toEqual(played);
    expect(second.code).toBe('nothing-to-redo');
    expect(logger.entries.map((entry) => [entry.useCase, entry.outcome])).toEqual([
      ['StartGame', 'success'],
      ['ApplyMove', 'success'],
      ['UndoMove', 'success'],
      ['RedoMove', 'success'],
      ['RedoMove', 'failure'],
    ]);
  });

  it('should_answer_no_running_game_when_only_another_game_has_started', async () => {
    const root = testRoot();
    await root.gameUseCases(GameId.of('hexa-merge')).startGame.execute({});

    const move = firstMoveIn(root, GameId.of('hexa-lines'));
    const result = await root.gameUseCases(GameId.of('hexa-lines')).applyMove.execute({ move });

    expect(errorOf(result).code).toBe('no-running-game');
  });

  // Issue #410: the request of `LoadProgress` names the game, so the one `LoadProgress` of the root
  // reads the saved progress of every game.
  it('should_load_the_progress_of_the_game_of_each_request_when_the_root_has_a_store', async () => {
    const LINES = GameId.of('hexa-lines');
    const store = new InMemoryKeyValueStore();
    const root = new CompositionRoot({
      clock: new ManualClock(),
      logger: new RecordingLogger(),
      store,
    });
    await saveIn(new LocalProgressRepository(store), ProgressMother.scored(36, LINES));

    const lines = valueOf(await root.loadProgress().execute({ gameId: LINES }));
    const merge = valueOf(await root.loadProgress().execute({ gameId: GameId.of('hexa-merge') }));

    expect(lines).toStrictEqual({ highScore: Score.of(36) });
    expect(merge).toBeUndefined();
  });

  // The level selector and `LoadProgress` read one saved progress: a won level that the device
  // keeps is completed in the list, and the next level opens (#323). `LoadProgress` reads the
  // progress too, and a progress of levels only has no high score (#519).
  it('should_list_the_saved_level_as_completed_when_the_root_has_a_store', async () => {
    const FIT = GameId.of('hexa-fit');
    const store = new InMemoryKeyValueStore();
    const root = new CompositionRoot({
      clock: new ManualClock(),
      logger: new RecordingLogger(),
      store,
    });
    const won = ProgressRecord.of({
      gameId: FIT,
      score: Score.of(0),
      levelId: LevelId.of('fit-01'),
      stars: Stars.of(2),
    });
    const saved = GameProgress.start(FIT);
    saved.recordLevel(won);
    await saveIn(new LocalProgressRepository(store), saved);

    const listed = await root.listLevels().execute({ gameId: FIT, figure: TopologyId.hex });
    const loaded = await root.loadProgress().execute({ gameId: FIT });

    const summaries = listed.ok ? listed.value.levels : [];
    expect(root.listLevels()).toBe(root.listLevels());
    expect(summaries).toHaveLength(15);
    expect(
      summaries
        .slice(0, 3)
        .map(({ levelId, status, stars }) => [
          delivered(levelId),
          [LevelStatus.completed, LevelStatus.open, LevelStatus.locked].findIndex((each) =>
            each.equals(status),
          ),
          stars === undefined ? undefined : delivered(stars),
        ]),
    ).toEqual([
      ['fit-01', 0, 2],
      ['fit-02', 1, undefined],
      ['fit-03', 2, undefined],
    ]);
    expect(valueOf(loaded)).toStrictEqual({});
  });

  // Issue #581: the root takes the seed of its random source from the clock (#417), so an app
  // that starts at another time draws other games. A twin root at the same time draws the same.
  it('should_start_the_same_merge_tiles_when_two_apps_start_at_the_same_time', async () => {
    const first = await firstMergeTilesOf(testRoot());
    const twin = await firstMergeTilesOf(testRoot());

    expect(twin).toEqual(first);
  });

  it('should_start_other_merge_tiles_when_the_app_starts_at_another_time', async () => {
    const later = new ManualClock();
    later.advance(1);

    const first = await firstMergeTilesOf(testRoot());
    const other = await firstMergeTilesOf(
      new CompositionRoot({ clock: later, logger: new RecordingLogger() }),
    );

    expect(other).not.toEqual(first);
  });

  // Issue #171: the player chooses the board figure on the home screen (APP-FR-16).
  // The root builds one registry for each figure, and the hexagon is the default figure.
  describe('board figures', () => {
    const FIGURES = [TopologyId.hex, TopologyId.square, TopologyId.triangle];

    it.each(FIGURES.flatMap((figure) => FOUR_VARIANTS.map((id) => [id, figure] as const)))(
      'should_start_the_game_and_accept_one_move_when_the_game_runs_on_the_figure',
      async (id, figure) => {
        const root = testRoot();
        const gameId = GameId.of(id);
        const { startGame, applyMove } = root.gameUseCases(gameId, figure);
        valueOf(await startGame.execute({}));

        const moved = await applyMove.execute({
          move: firstMoveIn(root, gameId, undefined, figure),
        });

        expect(moved).toMatchObject({ ok: true });
      },
    );

    it('should_answer_no_running_game_when_the_game_started_only_on_another_figure', async () => {
      const root = testRoot();
      const lines = GameId.of('hexa-lines');
      await root.gameUseCases(lines, TopologyId.hex).startGame.execute({});

      const move = firstMoveIn(root, lines, undefined, TopologyId.square);
      const result = await root.gameUseCases(lines, TopologyId.square).applyMove.execute({ move });

      expect(errorOf(result).code).toBe('no-running-game');
    });
  });

  // Issue #172 (S3-13 in #151, option D): the root builds one `StartGame` for each game,
  // and its `GameFactories` port gives the factory of a bundled level by its id.
  describe('levels', () => {
    // `fit-02` has seven cells. The Fit level of a start with no level id has three.
    // Since #397 `StartGame` reads the saved progress of the one progress repository of the root,
    // the repository of `ListLevels`: the device keeps a won `fit-01`, so `fit-02` is open
    // and `fit-03` is locked.
    it('should_start_the_open_bundled_level_and_refuse_the_locked_one_when_the_start_game_of_the_root_gets_their_level_ids', async () => {
      const FIT = GameId.of('hexa-fit');
      const store = new InMemoryKeyValueStore();
      const root = new CompositionRoot({
        clock: new ManualClock(),
        logger: new RecordingLogger(),
        store,
      });
      const saved = GameProgress.start(FIT);
      saved.recordLevel(
        ProgressRecord.of({
          gameId: FIT,
          score: Score.of(0),
          levelId: LevelId.of('fit-01'),
          stars: Stars.of(2),
        }),
      );
      await saveIn(new LocalProgressRepository(store), saved);
      const { startGame } = root.gameUseCases(FIT);

      const started = valueOf(await startGame.execute({ levelId: LevelId.of('fit-02') }));
      const locked = errorOf(await startGame.execute({ levelId: LevelId.of('fit-03') }));

      expect(started.freeSpaces).toHaveLength(7);
      expect([locked.code, locked.message]).toEqual(['level-locked', 'The level is locked.']);
    });

    // Issue #397: a root with no store has no saved progress, so only the first level
    // of the figure is open, as `LevelStatus.ofFigure()` gives it with no progress.
    it('should_start_only_the_first_level_when_the_root_has_no_store', async () => {
      const { startGame } = testRoot().gameUseCases(GameId.of('hexa-fit'));

      const first = valueOf(await startGame.execute({ levelId: LevelId.of('fit-01') }));
      const second = errorOf(await startGame.execute({ levelId: LevelId.of('fit-02') }));

      expect(first.freeSpaces).toHaveLength(6);
      expect(second.code).toBe('level-locked');
    });

    // Hexa Lines has no levels. `sort-01` is a hex level, so the square refuses it (S3-08).
    it('should_answer_level_not_found_or_start_failed_when_the_game_on_the_figure_has_no_level_with_the_id', async () => {
      const root = testRoot();

      const errors = [
        errorOf(
          await root
            .gameUseCases(GameId.of('hexa-lines'))
            .startGame.execute({ levelId: LevelId.of('fit-01') }),
        ),
        errorOf(
          await root
            .gameUseCases(GameId.of('hexa-sort'), TopologyId.square)
            .startGame.execute({ levelId: LevelId.of('sort-01') }),
        ),
      ];

      expect(errors.map((error) => [error.code, error.message])).toEqual([
        ['level-not-found', 'The game has no level with this id.'],
        ['start-failed', 'A Sort level builder cannot build the board of another topology.'],
      ]);
    });

    // Issue #354: the square and the triangle have their own Fit and Sort levels. A start with the
    // id of a level of the figure starts that level. The levels are invented: each Fit level has six
    // cells, and a Sort board of radius 1 has 4 squares or 8 triangles. So each board differs from the
    // board of a start with no level id, which has 3 cells for Fit and 9 squares or 18 triangles for Sort.
    const smallSort = (levelId: string) =>
      LevelMother.withSectionField(
        LevelFileMother.invented(levelId) as LevelFile & { gameId: string; section: object },
        'radius',
        1,
      );

    it.each([
      [TopologyId.square, LevelFileMother.invented('fit-square-01'), 6],
      [TopologyId.triangle, LevelFileMother.invented('fit-triangle-01'), 6],
      [TopologyId.square, smallSort('sort-square-01'), 4],
      [TopologyId.triangle, smallSort('sort-triangle-01'), 8],
    ])(
      'should_start_the_level_of_the_figure_when_the_start_on_the_square_or_the_triangle_names_it',
      async (figure, file, spaces) => {
        const root = await rootWithLevels([file]);
        const { startGame } = root.gameUseCases(GameId.of(file.gameId), figure);

        const started = valueOf(await startGame.execute({ levelId: LevelId.of(file.levelId) }));

        expect(started.freeSpaces).toHaveLength(spaces);
      },
    );

    // Issue #582: a start with no level id starts the first Fit level of the figure, and that
    // level can be won. The level is code of the registry and no bundled file. The domino `a`
    // covers the first two cells of the row, and the single cell `b` covers the third one. On the
    // triangle an offset counts lattice cells, so the offset of the third cell is one step (#365).
    it.each([
      [TopologyId.hex, new HexGeometry(), 2],
      [TopologyId.square, new SquareGeometry(), 2],
      [TopologyId.triangle, new TriangleGeometry(), 1],
    ] as const)(
      'should_win_the_first_fit_level_of_the_figure_when_its_two_pieces_cover_the_row',
      async (figure, geometry, third) => {
        const { startGame, applyMove } = testRoot().gameUseCases(GameId.of('hexa-fit'), figure);
        valueOf(await startGame.execute({}));
        const place = async (id: string, col: number) => {
          const at: unknown = geometry.createCoord([col, 0]);
          const move = new PlaceFitPiece(PieceId.of(id), Turns.of(0), at);
          return valueOf(await applyMove.execute({ move })).outcome;
        };

        const outcomes = [await place('a', 0), await place('b', third)];

        expect(outcomes).toEqual([Outcome.playing, Outcome.victory]);
      },
    );
  });
  // Issue #808: a game kind that none of the four games has, with levels and a high score at the
  // same time. The registry entry of the game gives its kind, and the root asks the kind for the
  // route, the best score of the score sign, the keeper of the saved game and the end of the game.
  // So the mix is one class of the kind and one entry, and no reader of the root changes.
  describe('game kinds', () => {
    // The hexagon registry of the app, with Hexa Fit of the kind `LevelsAndHighScore`.
    const withMixedFit = (figure: BoardFigure<unknown>, clock: Clock): RegisteredGame[] =>
      registeredGames(figure, clock).map((game) =>
        game.gameId.equals(GameId.of('hexa-fit'))
          ? { ...game, kind: new LevelsAndHighScore() }
          : game,
      );

    const FIT = GameId.of('hexa-fit');
    const FIT_01 = LevelId.of('fit-01');

    // The screen of the mixed game on the invented level `fit-01`, with nothing saved before.
    async function openedLevel() {
      const root = await rootWithLevels(
        [LevelFileMother.fit()],
        { store: new InMemoryKeyValueStore() },
        withMixedFit,
      );
      const session = root.gameSession(FIT);
      await session.presenter.onOpen(FIT_01);
      await settle();
      return { root, session };
    }

    // Plays the first `count` moves of the witness of the level, and gives the last answer.
    async function play(root: CompositionRoot, count: number) {
      const hex = new HexGeometry();
      const witness = [
        new PlaceFitPiece(PieceId.of('a'), Turns.of(0), hex.createCoord([0, 0])),
        new PlaceFitPiece(PieceId.of('b'), Turns.of(1), hex.createCoord([2, 0])),
        new PlaceFitPiece(PieceId.of('c'), Turns.of(0), hex.createCoord([1, 1])),
      ];
      const answers = [];
      for (const move of witness.slice(0, count)) {
        answers.push(valueOf(await root.gameUseCases(FIT).applyMove.execute({ move })));
      }
      return answers[answers.length - 1]!;
    }

    // The screen of the mixed game after its level is won and its result is saved.
    async function wonLevel() {
      const { root, session } = await openedLevel();
      const last = await play(root, 3);
      if (!last.outcome.equals(Outcome.victory)) throw new RangeError('The play wins no level.');
      await session.result.onFinish(last);
      return { root, session };
    }

    // Whether the device keeps a saved game of the level.
    const keepsSavedGame = async (root: CompositionRoot) =>
      valueOf(await root.gameUseCases(FIT).savedGame!.findSavedGame.execute({ levelId: FIT_01 }))
        .saved;

    it('should_open_the_level_selector_when_a_game_has_levels_and_a_high_score', () => {
      const root = new CompositionRoot(
        { clock: new ManualClock(), logger: new RecordingLogger() },
        withMixedFit,
      );

      expect(root.gameRoute(TopologyId.hex, FIT)).toBe('/levels/[gameId]');
    });

    it('should_show_a_best_score_when_a_game_has_levels_and_a_high_score', async () => {
      const { session } = await openedLevel();

      expect(session.presenter.viewModel().best?.value).toBe(0);
    });

    it('should_keep_the_saved_game_when_a_level_of_a_game_with_a_high_score_is_in_play', async () => {
      const { root } = await openedLevel();

      await play(root, 1);

      expect(await keepsSavedGame(root)).toBe(true);
    });

    it('should_end_the_saved_game_when_a_level_of_a_game_with_a_high_score_is_won', async () => {
      const { root } = await wonLevel();

      expect(await keepsSavedGame(root)).toBe(false);
    });

    it('should_show_the_stars_when_a_level_of_a_game_with_a_high_score_is_won', async () => {
      const { session } = await wonLevel();

      expect(session.result.viewModel()?.stars).toBe(3);
    });

    it('should_save_the_level_with_its_stars_when_a_level_of_a_game_with_a_high_score_is_won', async () => {
      const { root } = await wonLevel();

      const listed = valueOf(
        await root.listLevels().execute({ gameId: FIT, figure: TopologyId.hex }),
      );
      expect(listed.levels.find(({ levelId }) => levelId.equals(FIT_01))).toMatchObject({
        status: LevelStatus.completed,
        stars: Stars.of(3),
      });
    });

    // A kind that takes levels needs a `LevelVariant`, and a kind with no levels takes none. So
    // `registered()` rejects Sort, which has a level variant, with `EndlessGameKind`, and Lines,
    // which has none, with `LevelGameKind`.
    it.each([
      ['hexa-sort', new EndlessGameKind()],
      ['hexa-lines', new LevelGameKind()],
    ])(
      'should_throw_a_range_error_when_the_kind_of_a_game_and_its_level_variant_disagree',
      (id, kind) => {
        const game = testRoot().registry(TopologyId.hex).gameOf(GameId.of(id));

        const register = () =>
          game.withFactory({
            use: (gameId, factory, levels, offer, codec) =>
              registered(gameId, factory, game.screen, game.tone, kind, { levels, offer, codec }),
          });

        expect(register).toThrow(RangeError);
      },
    );

    // The four games of the app keep their routes: the level selector of Fit and Sort, and the
    // game screen of Lines and Merge, on each board figure (#173, #808).
    it('should_open_the_level_selector_of_fit_and_sort_and_the_game_screen_of_lines_and_merge_when_the_map_asks_the_route_of_each_game', () => {
      const root = testRoot();

      const routes = root
        .figures()
        .map((figure) =>
          root.gameIds(figure).map((id) => [delivered(id), root.gameRoute(figure, id)]),
        );

      expect(routes).toEqual(
        root.figures().map(() => [
          ['hexa-lines', '/game/[gameId]'],
          ['hexa-fit', '/levels/[gameId]'],
          ['hexa-sort', '/levels/[gameId]'],
          ['hexa-merge', '/game/[gameId]'],
        ]),
      );
    });
  });
});
