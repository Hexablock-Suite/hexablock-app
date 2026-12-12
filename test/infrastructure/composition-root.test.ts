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

  it.each([
    ['en', 'es'],
    ['es', 'en'],
  ] as const)(
    'should_refresh_the_retained_home_language_when_a_late_map_save_completes',
    async (language, previousLanguage) => {
      const store = new SavedGameStoreDouble();
      const sounds = new RecordingSoundPlayer();
      const root = new CompositionRoot({
        clock: new ManualClock(),
        logger: new RecordingLogger(),
        store,
        sounds,
      });
      await root.homePresenter().onChooseLanguage(previousLanguage);
      await root.homePresenter().onChooseSound(true);
      const retainedHome = root.homePresenter();
      let refreshed: ReturnType<typeof retainedHome.home> | undefined;
      let refreshes = 0;
      const unsubscribe = retainedHome.subscribeToSettingsChanges(() => {
        refreshes += 1;
        refreshed = root.homePresenter().home();
      });
      const pendingWrite = store.holdNextWriteOf('settings');
      const mapChoice = root.homePresenter().onChooseLanguage(language);

      await pendingWrite.reached;
      expect(refreshes).toBe(0);
      pendingWrite.release();
      await mapChoice;

      expect(refreshes).toBe(1);
      expect(refreshed?.play).toBe(textCatalog[language]['home.play']);
      expect(refreshed?.languages.map(({ id, chosen }) => [id, chosen])).toEqual([
        ['es', language === 'es'],
        ['en', language === 'en'],
      ]);
      expect(refreshed?.sound?.muted).toBe(true);
      root.tap();
      expect(sounds.effects()).toEqual([]);

      unsubscribe();
    },
  );

  it('should_not_notify_retained_presenters_when_a_language_save_fails', async () => {
    const store = new SavedGameStoreDouble();
    const sounds = new RecordingSoundPlayer();
    const root = new CompositionRoot({
      clock: new ManualClock(),
      logger: new RecordingLogger(),
      store,
      sounds,
    });
    await root.homePresenter().onChooseSound(false);
    const retainedHome = root.homePresenter();
    let refreshes = 0;
    const unsubscribe = retainedHome.subscribeToSettingsChanges(() => {
      refreshes += 1;
    });
    store.refuseWritesOf('settings');

    await root.homePresenter().onChooseLanguage('en');

    expect(refreshes).toBe(0);
    expect(
      root
        .homePresenter()
        .home()
        .languages.map(({ id, chosen }) => [id, chosen]),
    ).toEqual([
      ['es', true],
      ['en', false],
    ]);
    root.tap();
    expect(sounds.effects()).toEqual(['tap']);

    unsubscribe();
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

  // Issue #410: the request of `LoadProgress` names the game, so the root builds one
  // `LoadProgress`, as it builds one `ListLevels`. Each call gives that one use case,
  // and it reads the saved progress of every game.
  it('should_give_one_load_progress_for_every_game_when_the_root_has_a_store', async () => {
    const LINES = GameId.of('hexa-lines');
    const store = new InMemoryKeyValueStore();
    const root = new CompositionRoot({
      clock: new ManualClock(),
      logger: new RecordingLogger(),
      store,
    });
    const saved = GameProgress.start(LINES);
    saved.recordScore(ProgressRecord.of({ gameId: LINES, score: Score.of(36) }));
    await saveIn(new LocalProgressRepository(store), saved);
    const load = root.loadProgress();

    const lines = await load.execute({ gameId: LINES });
    const merge = await load.execute({ gameId: GameId.of('hexa-merge') });

    expect(root.loadProgress() === load).toBe(true);
    expect(valueOf(lines)).toStrictEqual({ highScore: Score.of(36) });
    expect(merge.ok ? merge.value : 'failed').toBeUndefined();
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
  it('should_start_other_merge_tiles_when_the_app_starts_at_another_time', async () => {
    const later = new ManualClock();
    later.advance(1);
    const tilesOf = async (root: CompositionRoot) => {
      const start = valueOf(await root.gameUseCases(GameId.of('hexa-merge')).startGame.execute({}));
      return start.cells.map(([at, tile]) => [
        delivered(at as Delivers<unknown>),
        delivered(tile as Delivers<unknown>),
      ]);
    };

    const first = await tilesOf(testRoot());
    const twin = await tilesOf(testRoot());
    const other = await tilesOf(
      new CompositionRoot({ clock: later, logger: new RecordingLogger() }),
    );

    expect(twin).toEqual(first);
    expect(other).not.toEqual(first);
  });

  // Issue #171: the player chooses the board figure on the home screen (APP-FR-16).
  // The root builds one registry for each figure, and the hexagon is the default figure.
  describe('board figures', () => {
    const FIGURES = [TopologyId.hex, TopologyId.square, TopologyId.triangle];

    it('should_start_each_game_and_accept_one_move_when_the_game_runs_on_each_figure', async () => {
      const root = testRoot();
      const draws = drawsOfTestRoot();
      const played: string[][] = [];

      for (const figure of FIGURES) {
        const ids: string[] = [];
        for (const gameId of root.registry(figure).gameIds()) {
          const { startGame, applyMove } = root.gameUseCases(gameId, figure);
          valueOf(await startGame.execute({}));
          const move = firstMoveIn(root, gameId, draws.next(), figure);
          valueOf(await applyMove.execute({ move }));
          ids.push(variantIdOf(gameId));
        }
        played.push(ids);
      }

      expect(played).toEqual([FOUR_VARIANTS, FOUR_VARIANTS, FOUR_VARIANTS]);
    });

    it('should_answer_no_running_game_when_the_game_started_only_on_another_figure', async () => {
      const root = testRoot();
      const lines = GameId.of('hexa-lines');
      await root.gameUseCases(lines, TopologyId.hex).startGame.execute({});

      const move = firstMoveIn(root, lines, undefined, TopologyId.square);
      const result = await root.gameUseCases(lines, TopologyId.square).applyMove.execute({ move });

      expect(
        root.gameUseCases(lines, TopologyId.hex) === root.gameUseCases(lines, TopologyId.square),
      ).toBe(false);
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

    // Issue #354: the square and the triangle have their own Fit and Sort levels.
    // A start with no level id starts the first Fit level of the figure: three cells in a row.
    // A start with the id of the first bundled level of the figure starts that level:
    // the Fit level `fit-<figure>-01` has six cells, and a Sort board of radius 2
    // has 9 squares or 18 triangles.
    it('should_start_the_first_fit_and_sort_levels_of_the_figure_when_the_square_or_the_triangle_is_chosen', async () => {
      const root = testRoot();
      const FIT = GameId.of('hexa-fit');
      const SORT = GameId.of('hexa-sort');
      const started: [string, number, number, number][] = [];

      for (const [figure, name] of [
        [TopologyId.square, 'square'],
        [TopologyId.triangle, 'triangle'],
      ] as const) {
        const fit = root.gameUseCases(FIT, figure).startGame;
        const sort = root.gameUseCases(SORT, figure).startGame;
        const first = valueOf(await fit.execute({}));
        const fitLevel = valueOf(await fit.execute({ levelId: LevelId.of(`fit-${name}-01`) }));
        const sortLevel = valueOf(await sort.execute({ levelId: LevelId.of(`sort-${name}-01`) }));
        started.push([
          name,
          first.freeSpaces.length,
          fitLevel.freeSpaces.length,
          sortLevel.freeSpaces.length,
        ]);
      }

      expect(started).toEqual([
        ['square', 3, 6, 9],
        ['triangle', 3, 6, 18],
      ]);
    });

    // Issue #582: a start with no level id starts the first Fit level of the figure, and that
    // level can be won. The domino `a` covers the first two cells of the row, and the single
    // cell `b` covers the third one. On the triangle an offset counts lattice cells, so the
    // offset of the third cell is one step (#365).
    it('should_win_the_first_fit_level_of_each_figure_when_its_two_pieces_cover_the_row', async () => {
      const root = testRoot();
      const outcomes: Outcome[][] = [];

      for (const [figure, geometry, third] of [
        [TopologyId.hex, new HexGeometry(), 2],
        [TopologyId.square, new SquareGeometry(), 2],
        [TopologyId.triangle, new TriangleGeometry(), 1],
      ] as const) {
        const { startGame, applyMove } = root.gameUseCases(GameId.of('hexa-fit'), figure);
        valueOf(await startGame.execute({}));
        const place = async (id: string, col: number) => {
          const at: unknown = geometry.createCoord([col, 0]);
          const move = new PlaceFitPiece(PieceId.of(id), Turns.of(0), at);
          return valueOf(await applyMove.execute({ move })).outcome;
        };
        outcomes.push([await place('a', 0), await place('b', third)]);
      }

      expect(outcomes).toEqual([1, 2, 3].map(() => [Outcome.playing, Outcome.victory]));
    });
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

    it('should_open_the_level_selector_show_a_best_score_and_save_the_won_level_when_a_game_has_levels_and_a_high_score', async () => {
      const FIT = GameId.of('hexa-fit');
      const FIT_01 = LevelId.of('fit-01');
      const hex = new HexGeometry();
      const witness = [
        new PlaceFitPiece(PieceId.of('a'), Turns.of(0), hex.createCoord([0, 0])),
        new PlaceFitPiece(PieceId.of('b'), Turns.of(1), hex.createCoord([2, 0])),
        new PlaceFitPiece(PieceId.of('c'), Turns.of(0), hex.createCoord([1, 1])),
      ];
      const root = new CompositionRoot(
        {
          clock: new ManualClock(),
          logger: new RecordingLogger(),
          store: new InMemoryKeyValueStore(),
        },
        withMixedFit,
      );
      const session = root.gameSession(FIT);
      const { applyMove, savedGame } = root.gameUseCases(FIT);
      const find = async () =>
        valueOf(await savedGame!.findSavedGame.execute({ levelId: FIT_01 })).saved;

      await session.presenter.onOpen(FIT_01);
      await settle();
      const best = session.presenter.viewModel().best?.value;
      valueOf(await applyMove.execute({ move: witness[0] }));
      const keptInPlay = await find();
      valueOf(await applyMove.execute({ move: witness[1] }));
      const last = valueOf(await applyMove.execute({ move: witness[2] }));
      await session.result.onFinish(last);
      const listed = valueOf(
        await root.listLevels().execute({ gameId: FIT, figure: TopologyId.hex }),
      );

      expect(root.gameRoute(TopologyId.hex, FIT)).toBe('/levels/[gameId]');
      expect(best).toBe(0);
      expect(keptInPlay).toBe(true);
      expect(last.outcome).toBe(Outcome.victory);
      expect(session.result.viewModel()?.stars).toBe(3);
      expect(await find()).toBe(false);
      const won = listed.levels.find((level) => level.levelId.equals(FIT_01));
      expect(won?.status).toBe(LevelStatus.completed);
      expect(won?.stars === undefined ? undefined : delivered(won.stars)).toBe(3);
    });

    // A kind that takes levels needs a `LevelVariant`, and a kind with no levels takes none. So
    // `registered()` rejects Sort, which has a level variant, with `EndlessGameKind`, and Lines,
    // which has none, with `LevelGameKind`.
    it('should_throw_a_range_error_when_the_kind_of_a_game_and_its_level_variant_disagree', () => {
      const registry = testRoot().registry(TopologyId.hex);
      const withKind = (gameId: GameId, kind: GameKind) => () =>
        registry.gameOf(gameId).withFactory({
          use: (id, factory, levels, offer, codec) => {
            const { screen, tone } = registry.gameOf(gameId);
            return registered(id, factory, screen, tone, kind, { levels, offer, codec });
          },
        });

      const errors = [
        withKind(GameId.of('hexa-sort'), new EndlessGameKind()),
        withKind(GameId.of('hexa-lines'), new LevelGameKind()),
      ].map((register) => {
        try {
          register();
          return undefined;
        } catch (error) {
          return error;
        }
      });

      const disagree = new RangeError(
        'The kind of the game does not agree with its level variant.',
      );
      expect(errors).toEqual([disagree, disagree]);
      expect(errors.every((error) => error instanceof RangeError)).toBe(true);
    });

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
