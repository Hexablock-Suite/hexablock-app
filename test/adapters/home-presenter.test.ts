/** @jest-environment node */
import { HomePresenter, type GameSelectorViewModel } from '../../src/adapters/home-presenter';
import { LocalProgressRepository } from '../../src/adapters/local-progress-repository';
import { textCatalog } from '../../src/adapters/texts/text-catalog';
import { ProgressOwner } from '../../src/application/ports/progress-owner';
import type { ProgressRepository } from '../../src/application/ports/progress-repository';
import { LoadProgress } from '../../src/application/progress/load-progress';
import { GameId } from '../../src/domain/shared/game-id';
import { GameProgress } from '../../src/domain/progress/game-progress';
import { TopologyId } from '../../src/domain/shared/topology-id';
import { ProgressRecord } from '../../src/domain/progress/progress-model';
import { Score } from '../../src/domain/shared/score';
import { InMemoryKeyValueStore } from '../support/adapters/in-memory-key-value-store';
import { saveIn } from '../support/adapters/saved-progress';

// Issue #169: `HomePresenter` gives the view models of the home screen and of the game
// selector map. It takes the ids of the registered games, the board figures of the root
// (#171) and the texts of one language.
// The selector lists the games in the order of the registry, so a fifth variant adds one
// registry entry and its names in the text catalog.

function gameIds(...ids: string[]): GameId[] {
  return ids.map((id) => GameId.of(id));
}

const FOUR_GAMES = gameIds('hexa-lines', 'hexa-fit', 'hexa-sort', 'hexa-merge');
const LINES = GameId.of('hexa-lines');
const MERGE = GameId.of('hexa-merge');

// A progress of `gameId` whose high score has `score` points.
function highScoreProgress(gameId: GameId, score: number): GameProgress {
  const progress = GameProgress.start(gameId);
  progress.recordScore(ProgressRecord.of({ gameId, score: Score.of(score) }));
  return progress;
}

// The three board figures of the root, in the order of the figure selector (#171).
const THREE_FIGURES = [TopologyId.hex, TopologyId.square, TopologyId.triangle];

describe('HomePresenter', () => {
  it('should_give_the_home_texts_of_the_language_when_the_home_screen_is_presented', () => {
    expect(new HomePresenter(FOUR_GAMES, THREE_FIGURES, textCatalog.es).home()).toEqual({
      title: 'HexaBlock Suite',
      brand: 'HexaBlock',
      suite: 'Suite',
      play: 'Jugar',
      achievements: 'Logros',
      account: 'Cuenta',
      figure: 'Figura del tablero',
      figures: [
        { id: 'hex', name: 'Hexágono' },
        { id: 'square', name: 'Cuadrado' },
        { id: 'triangle', name: 'Triángulo' },
      ],
    });
    expect(new HomePresenter(FOUR_GAMES, THREE_FIGURES, textCatalog.en).home()).toEqual({
      title: 'HexaBlock Suite',
      brand: 'HexaBlock',
      suite: 'Suite',
      play: 'Play',
      achievements: 'Achievements',
      account: 'Account',
      figure: 'Board figure',
      figures: [
        { id: 'hex', name: 'Hexagon' },
        { id: 'square', name: 'Square' },
        { id: 'triangle', name: 'Triangle' },
      ],
    });
  });

  // Issue #171: the home screen offers the board figures of the root, in its order.
  it('should_list_each_figure_in_the_order_of_the_root_when_the_home_screen_is_presented', () => {
    const presenter = new HomePresenter(
      FOUR_GAMES,
      [TopologyId.triangle, TopologyId.hex],
      textCatalog.es,
    );

    expect(presenter.home().figures).toEqual([
      { id: 'triangle', name: 'Triángulo' },
      { id: 'hex', name: 'Hexágono' },
    ]);
  });

  it('should_throw_a_range_error_when_the_catalog_lacks_the_name_of_a_figure', () => {
    const { 'figure.square': _square, ...texts } = textCatalog.es;
    const presenter = new HomePresenter(FOUR_GAMES, THREE_FIGURES, texts as typeof textCatalog.es);

    expect(() => presenter.home()).toThrow(
      new RangeError('The text catalog has no text for the key "figure.square".'),
    );
  });

  it('should_list_each_game_in_the_order_of_the_registry_when_the_selector_is_presented', () => {
    const presenter = new HomePresenter(
      gameIds('hexa-merge', 'hexa-lines', 'hexa-sort', 'hexa-fit'),
      THREE_FIGURES,
      textCatalog.es,
    );

    expect(presenter.gameSelector()).toEqual({
      title: 'Mapa de mundos',
      back: 'Atrás',
      leaderboard: 'Clasificación',
      games: [
        { id: 'hexa-merge', name: 'Hexa Merge', place: 'Fuente Fusión' },
        { id: 'hexa-lines', name: 'Hexa Lines', place: 'Estación Línea' },
        { id: 'hexa-sort', name: 'Hexa Sort', place: 'Pilópolis' },
        { id: 'hexa-fit', name: 'Hexa Fit', place: 'La Colmena' },
      ],
    });
  });

  it('should_give_the_english_texts_when_the_selector_is_presented_in_english', () => {
    expect(new HomePresenter(FOUR_GAMES, THREE_FIGURES, textCatalog.en).gameSelector()).toEqual({
      title: 'World map',
      back: 'Back',
      leaderboard: 'Leaderboard',
      games: [
        { id: 'hexa-lines', name: 'Hexa Lines', place: 'Line Station' },
        { id: 'hexa-fit', name: 'Hexa Fit', place: 'The Hive' },
        { id: 'hexa-sort', name: 'Hexa Sort', place: 'Stackville' },
        { id: 'hexa-merge', name: 'Hexa Merge', place: 'Merge Fountain' },
      ],
    });
  });

  it('should_list_a_fifth_game_when_the_registry_holds_it_and_the_catalog_names_it', () => {
    const texts = {
      ...textCatalog.es,
      'game.hexa-fill.name': 'Hexa Fill',
      'game.hexa-fill.place': 'Isla Pintura',
    };
    const presenter = new HomePresenter(
      [...FOUR_GAMES, GameId.of('hexa-fill')],
      THREE_FIGURES,
      texts,
    );

    expect(presenter.gameSelector().games.map((game) => game.id)).toEqual([
      'hexa-lines',
      'hexa-fit',
      'hexa-sort',
      'hexa-merge',
      'hexa-fill',
    ]);
    expect(presenter.gameSelector().games[4]).toEqual({
      id: 'hexa-fill',
      name: 'Hexa Fill',
      place: 'Isla Pintura',
    });
  });

  it('should_throw_a_range_error_when_the_catalog_names_no_game_with_the_id', () => {
    const presenter = new HomePresenter([GameId.of('hexa-fill')], THREE_FIGURES, textCatalog.es);

    expect(() => presenter.gameSelector()).toThrow(
      new RangeError('The text catalog names no game with this id.'),
    );
  });

  it('should_throw_a_range_error_when_the_catalog_lacks_the_place_of_a_game', () => {
    const texts = { ...textCatalog.es, 'game.hexa-fill.name': 'Hexa Fill' };
    const presenter = new HomePresenter([GameId.of('hexa-fill')], THREE_FIGURES, texts);

    expect(() => presenter.gameSelector()).toThrow(
      new RangeError('The text catalog has no text for the key "game.hexa-fill.place".'),
    );
  });

  // Issue #519: the presenter calls `LoadProgress` for each game when the map opens, and the
  // choice of a game with a high score carries the composed record text. The view sees the map
  // at once with no record, and again when the loads end. The test runs the real `LoadProgress`
  // over the real `LocalProgressRepository` on a store in memory.
  it('should_add_the_record_text_to_a_choice_when_the_map_opens_and_the_saved_progress_keeps_a_high_score', async () => {
    const repository = new LocalProgressRepository(new InMemoryKeyValueStore());
    await saveIn(repository, highScoreProgress(LINES, 36));
    const presenter = new HomePresenter(
      FOUR_GAMES,
      THREE_FIGURES,
      textCatalog.es,
      new LoadProgress(repository),
    );
    const shown: GameSelectorViewModel[] = [];
    presenter.attach({ show: (model) => shown.push(model) });

    await presenter.onOpen();

    expect(shown.map(({ games }) => games[0]?.highScore)).toEqual([undefined, 'Récord 36']);
    expect(shown[1]?.games[0]).toEqual({
      id: 'hexa-lines',
      name: 'Hexa Lines',
      place: 'Estación Línea',
      highScore: 'Récord 36',
    });
    expect(shown[1]?.games[1]).toEqual({ id: 'hexa-fit', name: 'Hexa Fit', place: 'La Colmena' });
  });

  // The record text composes the `map.highScore` text of each language with the score, so
  // both catalogs show it.
  it('should_compose_the_record_text_of_each_language_when_the_presenter_reads_the_catalog', async () => {
    const repository = new LocalProgressRepository(new InMemoryKeyValueStore());
    await saveIn(repository, highScoreProgress(LINES, 2048));
    const spanish = new HomePresenter(
      FOUR_GAMES,
      THREE_FIGURES,
      textCatalog.es,
      new LoadProgress(repository),
    );
    const english = new HomePresenter(
      FOUR_GAMES,
      THREE_FIGURES,
      textCatalog.en,
      new LoadProgress(repository),
    );

    await Promise.all([spanish.onOpen(), english.onOpen()]);

    expect(spanish.gameSelector().games[0]?.highScore).toBe('Récord 2048');
    expect(english.gameSelector().games[0]?.highScore).toBe('High score 2048');
  });

  // Issue #519: a failed load of one game shows no record for that game and keeps the record of
  // every other game. The `LoggingAspect` of the root logs the failure, so the presenter drops it.
  it('should_show_no_record_text_for_a_game_when_the_load_of_its_progress_fails', async () => {
    const merge = highScoreProgress(MERGE, 2048);
    const repository: ProgressRepository = {
      owner: () => Promise.resolve(ProgressOwner.anonymous),
      load: (_owner, gameId) =>
        gameId.equals(LINES)
          ? Promise.reject(new Error('The store is gone.'))
          : Promise.resolve(gameId.equals(MERGE) ? merge : undefined),
      update: () => Promise.resolve(),
    };
    const presenter = new HomePresenter(
      FOUR_GAMES,
      THREE_FIGURES,
      textCatalog.es,
      new LoadProgress(repository),
    );

    await presenter.onOpen();

    expect(presenter.gameSelector().games.map(({ highScore }) => highScore)).toEqual([
      undefined,
      undefined,
      undefined,
      'Récord 2048',
    ]);
  });
});
