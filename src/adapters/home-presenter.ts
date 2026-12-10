import type { CountStarsRequest, StarTotal } from '../application/levels/count-stars';
import type { LevelList } from '../application/levels/level-summary';
import type { ListLevelsRequest } from '../application/levels/list-levels';
import { LANGUAGES, type Settings } from '../application/ports/settings';
import type { UpdateSettingsRequest } from '../application/settings/update-settings';
import type { LoadProgressRequest } from '../application/progress/load-progress';
import type { ProgressSummary } from '../application/progress/progress-summary';
import type { UseCase } from '../application/use-case';
import type { GameId } from '../domain/shared/game-id';
import type { TopologyId } from '../domain/shared/topology-id';
import { onlyValue, valueOf } from './delivered';
import { numberText } from './number-text';
import { languageOf, type TextKey, type Texts } from './texts/text-catalog';

// One board figure of the figure selector (#171).
export interface FigureChoice {
  // The text of the `TopologyId` of the figure, for example `square`.
  // The home screen passes it to the game selector map, and the map to the game route.
  readonly id: string;
  readonly name: string;
}

// One language of the language control (#163).
export interface LanguageChoice {
  // The text of the language, for example `en`. The screen gives it back on a choice.
  readonly id: string;
  readonly name: string;
  // Whether the settings in use hold this language.
  readonly chosen: boolean;
}

// The sound control of the settings (APP-FR-10, #50): one mute for the effects and the music.
// Since #679 a round icon button shows the state, the speaker or the crossed speaker, and the
// screen reader reads `label` as its name, so the control needs no text of the state.
export interface SoundControlModel {
  readonly label: string;
  readonly muted: boolean;
}

// What the controls of the settings need (#163, #50): the settings in use and `UpdateSettings`.
export interface SettingsControl {
  readonly settings: Settings;
  readonly updateSettings: UseCase<UpdateSettingsRequest, Settings>;
  readonly subscribeToChanges: (listener: () => void) => () => void;
}

// The view model of the home screen (MVP, layers.md). It holds plain texts and flags only.
export interface HomeViewModel {
  // The name of the suite. The screen gives it to its logo as the accessible name.
  readonly title: string;
  // The two parts of the logo: the brand and the ribbon below it.
  readonly brand: string;
  readonly suite: string;
  // The label of the button that opens the game selector map.
  readonly play: string;
  // The label of the button that opens the achievements screen (#188).
  readonly achievements: string;
  // The label of the button that opens the account screen (#45).
  readonly account: string;
  // The hint above the play button, «Toca para jugar» (#679).
  readonly tapToPlay: string;
  // The title of the settings sign and the label of the button that opens it (#679).
  readonly settings: string;
  // The label of the button that closes a sign (#679).
  readonly close: string;
  // The label of the figure selector.
  readonly figure: string;
  // The board figures of the composition root, in its order. The first one is the default.
  readonly figures: readonly FigureChoice[];
  // The label of the language control (#163).
  readonly language: string;
  // The languages of the app. A presenter with no control of the settings gives none.
  readonly languages: readonly LanguageChoice[];
  // The sound control. A presenter with no control of the settings gives none.
  readonly sound?: SoundControlModel;
}

// The two texts of a ribbon of a sign (#679): its label on the left and its value on the right,
// for example «Tu mejor» and «8 192», or «Niveles» and «3 / 6».
export interface RibbonModel {
  readonly label: string;
  readonly value: string;
}

// One game of the game selector map.
export interface GameChoice {
  // The text of the `GameId` of the game. The selector opens the game route with it.
  readonly id: string;
  readonly name: string;
  // The place of the game on the map, for example «Estación Línea».
  readonly place: string;
  // The saved high score of the game for the ribbon of its zone sign, «Tu mejor 8 192» (#181,
  // #679). It exists only when the saved progress of the game keeps a high score.
  readonly best?: RibbonModel;
  // The completed levels of the game on the figure of the map, out of its levels, for the ribbon
  // of its zone sign, «Niveles 3 / 6» (#679). It exists only when the game has levels on the
  // figure and `ListLevels` answered.
  readonly levels?: RibbonModel;
  // The stars that the levels of the game on the figure keep, as `ListLevels` adds them (#679).
  // It exists only when `levels` exists.
  readonly stars?: number;
  // The how-to-play tutorial of the game (#187). It exists only when the catalog holds at least
  // one step of the game.
  readonly tutorial?: TutorialModel;
  // The entry line of the game (#295): a big verb and a short line that cover the board when
  // a game starts. It exists only when the catalog holds both texts of the game.
  readonly entry?: EntryModel;
}

// The entry line of one game (#295), «¡Completa!» over «Llena líneas en cada eje».
export interface EntryModel {
  readonly verb: string;
  readonly line: string;
}

// The how-to-play tutorial of one game (#187): plain texts for the overlay that shows it.
// The overlay shows one step at a time. «Next» goes to the next step, and on the last step
// «done» closes it. «Skip» closes it at any step. The overlay keeps the step on screen only.
export interface TutorialModel {
  // The title of the tutorial, which is also the label of the entry that opens it.
  readonly title: string;
  // The name of the game, below the title.
  readonly game: string;
  // The steps in their order, one text each.
  readonly steps: readonly string[];
  readonly next: string;
  readonly skip: string;
  readonly done: string;
}

// The view model of the game selector map.
export interface GameSelectorViewModel {
  readonly title: string;
  // The label of the button that goes back to the home screen.
  readonly back: string;
  // The label of the button of each zone sign that opens the global leaderboard of its game (#47).
  readonly leaderboard: string;
  // The label of the main button of a zone sign, which opens the game (#679).
  readonly play: string;
  // The label of the button that closes a zone sign (#679).
  readonly close: string;
  // The label of the stars of the map and of a zone, «Estrellas» (#679).
  readonly starsLabel: string;
  // The total of the stars of every world of the map, for the counter at its top (#679). It comes
  // from `CountStars` (#712).
  readonly totalStars: number;
  // The registered games, in the order of the registry.
  readonly games: readonly GameChoice[];
}

// The key of one step of the tutorial of a game in the text catalog: `tutorial.<id>.step.<n>`.
const TUTORIAL_STEP = /^tutorial\.([a-z0-9-]+)\.step\.([0-9]+)$/;

// What the map needs to list the levels of each game (#679): `ListLevels`, `CountStars` for the
// total of the map (#712) and the board figure of the map.
export interface LevelLister {
  readonly listLevels: UseCase<ListLevelsRequest, LevelList>;
  readonly countStars: UseCase<CountStarsRequest, StarTotal>;
  readonly figure: TopologyId;
}

// The view of MVP: the game selector map, which shows each new view model (#519).
export interface GameSelectorView {
  show(model: GameSelectorViewModel): void;
}

// The presenter of the home screen and of the game selector map (MVP, issue #169).
// It lives in layer 3 and imports no React. A route gives it the ids of the registered games,
// the board figures of the composition root (#171), the texts of one language and, since #181,
// the saved progress of each game, so a test builds it without a screen.
// The selector lists the games in the order of the registry. So a fifth variant adds one entry
// to the registry and its texts to the catalog, and this presenter does not change.
// `GameId` and `TopologyId` keep their text private and deliver it to a receiver (issues #237,
// #635). A presenter is an adapter of the edge, so it takes that text as the id of a game and finds
// its texts under `game.<id>.name`, and it takes the text of a figure and finds its name under
// `figure.<id>`. No code reads a game id out of a key of the catalog.
// When the map opens, `onOpen()` calls `LoadProgress` through the `UseCase` input port
// (decision 9) once for each registered game (#181, #519). It reads only the plain
// `ProgressSummary` of each game. The choice of a game whose summary has a high score also
// carries the ribbon of the record: the presenter reads the `Score` through `deliverTo()`, the one
// exit of a value (rule R-no-delivery-call), and pairs it with the `map.best` text of the
// catalog. A failed `Result` never throws (decision 28): the game of a failed load shows no
// record, because the `LoggingAspect` of the root already logged the failure.
// A view attaches to see each new view model of the map. It sees the current one at once.
// The choice of each game carries its how-to-play tutorial (#187): the steps under the keys
// `tutorial.<id>.step.<n>` of the catalog, in the order of `<n>`. The map opens it from the world
// of the game, and the game route gives it to the pause sign. So a fifth variant adds its steps
// to the catalog, and no code changes. In the same way it carries the entry line of the game,
// under `game.<id>.verb` and `game.<id>.line` (#295), which the game route shows when a game starts.
// With `levels`, `onOpen()` also lists the levels of each game on the figure of the map through
// `ListLevels` (#679). The choice of a game with levels on that figure then carries the ribbon
// «Niveles N / M», from the count of completed levels that the list gives, and the stars that the
// list adds. The counter of the map shows the total that `CountStars` gives (#712), so the
// presenter adds no stars. A failed list shows no levels and no stars for its game.
// The settings sign of the home screen and of the map holds the controls of the settings: the
// language (#163) and the sound (#50), since #679.
// `onChooseLanguage()` and `onChooseSound()` save the choice through `UpdateSettings`.
// The presenter keeps its texts and its settings: the composition root gives the saved settings,
// and the texts of their language, to each presenter that it creates next.
// A home-screen hook subscribes through the presenter so it can refresh after a successful
// settings update from another retained presenter, including when that save finishes after focus
// returns to the home screen.
export class HomePresenter {
  // The read record of each game whose load succeeded, after `onOpen()`.
  private summaries: readonly (readonly [GameId, ProgressSummary])[] = [];
  // The list of the levels of each game whose list succeeded, after `onOpen()` (#679).
  private lists: readonly (readonly [GameId, LevelList])[] = [];
  // The total of the stars of the map, after `onOpen()` (#712). A failed count gives zero.
  private total = 0;
  private view: GameSelectorView | undefined;

  constructor(
    private readonly games: readonly GameId[],
    private readonly figures: readonly TopologyId[],
    private readonly texts: Texts,
    private readonly loadProgress?: UseCase<LoadProgressRequest, ProgressSummary | undefined>,
    private readonly settingsControl?: SettingsControl,
    private readonly levels?: LevelLister,
  ) {}

  // Saves the language `id` through `UpdateSettings`, which keeps the saved muted flag (#645).
  // A failed save changes nothing, and the `LoggingAspect` of the root logs it.
  // A presenter with no control of the settings saves nothing.
  // A text that names no language rejects with a RangeError.
  async onChooseLanguage(id: string): Promise<void> {
    const language = LANGUAGES.find((known) => known === id);
    if (language === undefined) throw new RangeError('The app has no language with this id.');
    const control = this.settingsControl;
    if (control === undefined) return;
    await control.updateSettings.execute({ language });
  }

  // Saves the muted flag `muted` through `UpdateSettings`, which keeps the saved language and
  // also sets the sound (#645). A failed save changes nothing.
  // A presenter with no control of the settings saves nothing.
  async onChooseSound(muted: boolean): Promise<void> {
    const control = this.settingsControl;
    if (control === undefined) return;
    await control.updateSettings.execute({ muted });
  }

  // Subscribes a retained home screen to successful settings updates in the composition root.
  // The returned function removes the listener when the screen or presenter is no longer active.
  subscribeToSettingsChanges(listener: () => void): () => void {
    return this.settingsControl?.subscribeToChanges(listener) ?? (() => {});
  }

  // The view sees the current view model of the map at once, and each later one.
  attach(view: GameSelectorView): void {
    this.view = view;
    view.show(this.gameSelector());
  }

  // The view sees no later view model.
  detach(): void {
    this.view = undefined;
  }

  // Reads the saved progress of each registered game through `LoadProgress`. The view then sees
  // the map with the record of each game. A presenter with no `LoadProgress` reads nothing.
  // With `levels`, it also lists the levels of each game on the figure of the map (#679).
  async onOpen(): Promise<void> {
    const [summaries, lists, total] = await Promise.all([
      this.readSummaries(),
      this.readLists(),
      this.readTotal(),
    ]);
    this.summaries = summaries;
    this.lists = lists;
    this.total = total;
    this.view?.show(this.gameSelector());
  }

  // The read record of each game whose load succeeded. A presenter with no `LoadProgress`
  // reads none.
  private async readSummaries(): Promise<(readonly [GameId, ProgressSummary])[]> {
    const load = this.loadProgress;
    if (load === undefined) return [];
    const answers = await Promise.all(
      this.games.map(async (gameId) => [gameId, await load.execute({ gameId })] as const),
    );
    return answers.flatMap(([gameId, result]) =>
      result.ok && result.value !== undefined ? [[gameId, result.value] as const] : [],
    );
  }

  // The list of the levels of each game whose list succeeded and holds a level of the figure.
  // A presenter with no `levels` lists none.
  private async readLists(): Promise<(readonly [GameId, LevelList])[]> {
    const lister = this.levels;
    if (lister === undefined) return [];
    const answers = await Promise.all(
      this.games.map(
        async (gameId) =>
          [gameId, await lister.listLevels.execute({ gameId, figure: lister.figure })] as const,
      ),
    );
    return answers.flatMap(([gameId, result]) =>
      result.ok && result.value.levels.length > 0 ? [[gameId, result.value] as const] : [],
    );
  }

  // The total of the stars of the map from `CountStars` (#712). A presenter with no `levels`, or a
  // failed count, gives zero.
  private async readTotal(): Promise<number> {
    const lister = this.levels;
    if (lister === undefined) return 0;
    const result = await lister.countStars.execute({
      gameIds: this.games,
      figure: lister.figure,
    });
    return result.ok ? valueOf(result.value.stars) : 0;
  }

  // A figure that the catalog does not name throws a RangeError.
  home(): HomeViewModel {
    return {
      title: this.texts['home.title'],
      brand: this.texts['home.brand'],
      suite: this.texts['home.suite'],
      play: this.texts['home.play'],
      achievements: this.texts['home.achievements'],
      account: this.texts['home.account'],
      tapToPlay: this.texts['home.tapToPlay'],
      settings: this.texts['settings.title'],
      close: this.texts['sign.close'],
      figure: this.texts['home.figure'],
      figures: this.figures.map((figure) => this.figureChoiceOf(figure)),
      language: this.texts['home.language'],
      languages: this.languageChoices(),
      sound: this.soundControl(),
    };
  }

  // A registered game that the catalog does not name throws a RangeError.
  gameSelector(): GameSelectorViewModel {
    return {
      title: this.texts['map.title'],
      back: this.texts['map.back'],
      leaderboard: this.texts['leaderboard.open'],
      play: this.texts['map.play'],
      close: this.texts['sign.close'],
      starsLabel: this.texts['map.stars'],
      totalStars: this.total,
      games: this.games.map((gameId) => this.choiceOf(gameId)),
    };
  }

  private figureChoiceOf(figure: TopologyId): FigureChoice {
    const id = valueOf(figure);
    return { id, name: this.text(`figure.${id}`) };
  }

  private languageChoices(): LanguageChoice[] {
    if (this.settingsControl === undefined) return [];
    const current = languageOf(this.settingsControl.settings);
    return LANGUAGES.map((id) => ({
      id,
      name: this.text(`language.${id}`),
      chosen: id === current,
    }));
  }

  private soundControl(): SoundControlModel | undefined {
    if (this.settingsControl === undefined) return undefined;
    const muted = mutedOf(this.settingsControl.settings);
    return {
      label: this.texts['home.sound'],
      muted,
    };
  }

  // The id text of the game comes from its `GameId`, as the id text of a figure comes from its
  // `TopologyId`. A game that the catalog has no name for throws a RangeError.
  private choiceOf(gameId: GameId): GameChoice {
    const id = valueOf(gameId);
    const name = this.text(`game.${id}.name`);
    const choice = { id, name, place: this.text(`game.${id}.place`) };
    const best = this.bestOf(gameId);
    const tutorial = this.tutorialOf(id, name);
    const entry = this.entryOf(id);
    return {
      ...choice,
      ...(best === undefined ? {} : { best }),
      ...this.levelsOf(gameId),
      ...(tutorial === undefined ? {} : { tutorial }),
      ...(entry === undefined ? {} : { entry }),
    };
  }

  // The entry line of the game whose id text is `id`, from the keys `game.<id>.verb` and
  // `game.<id>.line` of the catalog, or `undefined` when the catalog lacks one of them (#295).
  private entryOf(id: string): EntryModel | undefined {
    const verb = `game.${id}.verb`;
    const line = `game.${id}.line`;
    if (!holds(this.texts, verb) || !holds(this.texts, line)) return undefined;
    return { verb: this.texts[verb], line: this.texts[line] };
  }

  // The ribbon of the completed levels of `gameId` and the stars that its list adds (#679), or
  // nothing when the game has no list of levels on the figure. `ListLevels` counts the completed
  // levels, and the presenter only gives the count its format.
  private levelsOf(gameId: GameId): Pick<GameChoice, 'levels' | 'stars'> {
    const list = this.lists.find(([game]) => game.equals(gameId))?.[1];
    if (list === undefined) return {};
    const completed = valueOf(list.completed);
    return {
      levels: { label: this.texts['map.levels'], value: `${completed} / ${list.levels.length}` },
      stars: valueOf(list.stars),
    };
  }

  // The tutorial of the game whose id text is `id` and whose name is `name`, or `undefined` when
  // the catalog holds no step of it. The steps follow the number `<n>` of their keys.
  private tutorialOf(id: string, name: string): TutorialModel | undefined {
    const steps = Object.entries(this.texts)
      .flatMap(([key, text]) => {
        const match = TUTORIAL_STEP.exec(key);
        return match === null || match[1] !== id ? [] : [[Number(match[2]), text] as const];
      })
      .sort(([first], [second]) => first - second)
      .map(([, text]) => text);
    if (steps.length === 0) return undefined;
    return {
      title: this.texts['tutorial.title'],
      game: name,
      steps,
      next: this.texts['tutorial.next'],
      skip: this.texts['tutorial.skip'],
      done: this.texts['tutorial.done'],
    };
  }

  // The ribbon of the high score of the saved progress of `gameId`, «Tu mejor 8 192», or
  // `undefined` when the game has no read record or its record has no high score. The presenter is
  // an adapter of the edge, so it receives the score with `valueOf()` of `delivered.ts`, which
  // calls `deliverTo()` (rule R-no-delivery-call, issue #408).
  private bestOf(gameId: GameId): RibbonModel | undefined {
    const highScore = this.summaries.find(([game]) => game.equals(gameId))?.[1].highScore;
    if (highScore === undefined) return undefined;
    return { label: this.texts['map.best'], value: numberText(valueOf(highScore)) };
  }

  // A key that the catalog does not hold throws a RangeError.
  private text(key: string): string {
    if (!holds(this.texts, key)) {
      throw new RangeError(`The text catalog has no text for the key "${key}".`);
    }
    return this.texts[key];
  }
}

// The muted flag of `settings`. A presenter is an adapter of the edge, so it receives the flag
// with `deliverTo()` (rule R-no-delivery-call).
function mutedOf(settings: Settings): boolean {
  return onlyValue<boolean>((keep) =>
    settings.deliverTo({ receive: (_language, muted) => keep(muted) }),
  );
}

// Whether `texts` holds the key `key`. `Object.hasOwn` reads only the own keys.
function holds(texts: Texts, key: string): key is TextKey {
  return Object.hasOwn(texts, key);
}
