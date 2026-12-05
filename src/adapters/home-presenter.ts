import { LANGUAGES, type Settings } from '../application/ports/settings';
import type { LoadProgressRequest } from '../application/progress/load-progress';
import type { ProgressSummary } from '../application/progress/progress-summary';
import type { UseCase } from '../application/use-case';
import { GameId } from '../domain/shared/game-id';
import type { TopologyId } from '../domain/shared/topology-id';
import { onlyValue, valueOf } from './delivered';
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
export interface SoundControlModel {
  readonly label: string;
  // The text of the state in use, for example «Silenciado».
  readonly state: string;
  readonly muted: boolean;
}

// What the controls of the settings need (#163, #50): the settings in use and `UpdateSettings`.
export interface SettingsControl {
  readonly settings: Settings;
  readonly updateSettings: UseCase<Settings, Settings>;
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

// One game of the game selector map.
export interface GameChoice {
  // The text of the `GameId` of the game. The selector opens the game route with it.
  readonly id: string;
  readonly name: string;
  // The place of the game on the map, for example «Estación Línea».
  readonly place: string;
  // The saved high score of the game as one text, for example «Récord 36» (#181).
  // It exists only when the saved progress of the game keeps a high score.
  readonly highScore?: string;
  // The how-to-play tutorial of the game (#187). It exists only when the catalog holds at least
  // one step of the game.
  readonly tutorial?: TutorialModel;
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
  // The label of the button of each world that opens the global leaderboard of its game (#47).
  readonly leaderboard: string;
  // The registered games, in the order of the registry.
  readonly games: readonly GameChoice[];
}

// The key of the name of a game in the text catalog: `game.<id>.name`.
const GAME_NAME = /^game\.([a-z0-9-]+)\.name$/;

// The key of one step of the tutorial of a game in the text catalog: `tutorial.<id>.step.<n>`.
const TUTORIAL_STEP = /^tutorial\.([a-z0-9-]+)\.step\.([0-9]+)$/;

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
// `GameId` keeps its text private. The presenter finds the texts of a game with `GameId.equals()`:
// it compares the id of each game that the catalog names with the registered id.
// `TopologyId` delivers its text to a receiver (issue #237). A presenter is an adapter of the
// edge, so it takes that text as the id of a figure and finds its name under `figure.<id>`.
// When the map opens, `onOpen()` calls `LoadProgress` through the `UseCase` input port
// (decision 9) once for each registered game (#181, #519). It reads only the plain
// `ProgressSummary` of each game. The choice of a game whose summary has a high score also
// carries the record text: the presenter reads the `Score` through `deliverTo()`, the one exit
// of a value (rule R-no-delivery-call), and composes it with the `map.highScore` text of the
// catalog. A failed `Result` never throws (decision 28): the game of a failed load shows no
// record, because the `LoggingAspect` of the root already logged the failure.
// A view attaches to see each new view model of the map. It sees the current one at once.
// The choice of each game carries its how-to-play tutorial (#187): the steps under the keys
// `tutorial.<id>.step.<n>` of the catalog, in the order of `<n>`. The map opens it from the world
// of the game, and the game route gives it to the pause sign. So a fifth variant adds its steps
// to the catalog, and no code changes.
// The home screen holds the controls of the settings: the language (#163) and the sound (#50).
// `onChooseLanguage()` and `onChooseSound()` save the choice through `UpdateSettings`.
// The presenter keeps its texts and its settings: the composition root gives the saved settings,
// and the texts of their language, to each presenter that it creates next.
export class HomePresenter {
  // The read record of each game whose load succeeded, after `onOpen()`.
  private summaries: readonly (readonly [GameId, ProgressSummary])[] = [];
  private view: GameSelectorView | undefined;

  constructor(
    private readonly games: readonly GameId[],
    private readonly figures: readonly TopologyId[],
    private readonly texts: Texts,
    private readonly loadProgress?: UseCase<LoadProgressRequest, ProgressSummary | undefined>,
    private readonly settingsControl?: SettingsControl,
  ) {}

  // Saves the settings in use with the language `id` through `UpdateSettings`. The muted flag
  // does not change. A failed save changes nothing, and the `LoggingAspect` of the root logs it.
  // A presenter with no control of the settings saves nothing.
  // A text that names no language rejects with a RangeError.
  async onChooseLanguage(id: string): Promise<void> {
    const language = LANGUAGES.find((known) => known === id);
    if (language === undefined) throw new RangeError('The app has no language with this id.');
    const control = this.settingsControl;
    if (control === undefined) return;
    await control.updateSettings.execute(control.settings.withLanguage(language));
  }

  // Saves the settings in use with the muted flag `muted` through `UpdateSettings`, which also
  // sets the sound. The language does not change. A failed save changes nothing.
  // A presenter with no control of the settings saves nothing.
  async onChooseSound(muted: boolean): Promise<void> {
    const control = this.settingsControl;
    if (control === undefined) return;
    await control.updateSettings.execute(control.settings.withMuted(muted));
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
  async onOpen(): Promise<void> {
    const load = this.loadProgress;
    if (load === undefined) return;
    const answers = await Promise.all(
      this.games.map(async (gameId) => [gameId, await load.execute({ gameId })] as const),
    );
    this.summaries = answers.flatMap(([gameId, result]) =>
      result.ok && result.value !== undefined ? [[gameId, result.value] as const] : [],
    );
    this.view?.show(this.gameSelector());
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
      state: this.texts[muted ? 'sound.muted' : 'sound.on'],
      muted,
    };
  }

  private choiceOf(gameId: GameId): GameChoice {
    const id = this.namedIds().find((candidate) => GameId.of(candidate).equals(gameId));
    if (id === undefined) throw new RangeError('The text catalog names no game with this id.');
    const name = this.text(`game.${id}.name`);
    const choice = { id, name, place: this.text(`game.${id}.place`) };
    const highScore = this.highScoreText(gameId);
    const tutorial = this.tutorialOf(id, name);
    return {
      ...choice,
      ...(highScore === undefined ? {} : { highScore }),
      ...(tutorial === undefined ? {} : { tutorial }),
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

  // The record text of the saved progress of `gameId`, or `undefined` when the game has no
  // read record or its record has no high score. The presenter is an adapter of the edge,
  // so it receives the score with `valueOf()` of `delivered.ts`, which calls `deliverTo()`
  // (rule R-no-delivery-call, issue #408).
  private highScoreText(gameId: GameId): string | undefined {
    const highScore = this.summaries.find(([game]) => game.equals(gameId))?.[1].highScore;
    if (highScore === undefined) return undefined;
    return `${this.text('map.highScore')} ${valueOf(highScore)}`;
  }

  // The id of each game that the catalog names, from its keys `game.<id>.name`.
  private namedIds(): string[] {
    return Object.keys(this.texts).flatMap((key) => {
      const match = GAME_NAME.exec(key);
      return match === null ? [] : [match[1]];
    });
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
