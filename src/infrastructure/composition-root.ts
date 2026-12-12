import { AccountPresenter, type AccountUseCases } from '../adapters/account-presenter';
import { NO_ACCOUNT, noSavedGame } from '../adapters/absent-collaborators';
import { AchievementCounterListener } from '../adapters/achievement-counter-listener';
import { AchievementsPresenter } from '../adapters/achievements-presenter';
import type { AccountApi } from '../adapters/api/account-api';
import { ApiDtoMapper } from '../adapters/api/api-dto-mapper';
import { ApiLeaderboardGateway } from '../adapters/api/api-leaderboard-gateway';
import { ApiLevelRepository } from '../adapters/api/api-level-repository';
import { ApiProgressGateway } from '../adapters/api/api-progress-gateway';
import type { LeaderboardApi } from '../adapters/api/leaderboard-api';
import type { LevelsApi } from '../adapters/api/levels-api';
import type { ProgressApi } from '../adapters/api/progress-api';
import { BundledLevelRepository } from '../adapters/bundled-level-repository';
import { CombinedLevelRepository } from '../adapters/combined-level-repository';
import { ConsoleLogger } from '../adapters/console-logger';
import { GameEventBus } from '../adapters/game-event-bus';
import { GamePresenter } from '../adapters/game-presenter';
import { HomePresenter } from '../adapters/home-presenter';
import { LocalPendingScores } from '../adapters/local-pending-scores';
import type { KeyValueStore } from '../adapters/key-value-store';
import { LocalAchievementCounterRepository } from '../adapters/local-achievement-counter-repository';
import { LocalProgressRepository } from '../adapters/local-progress-repository';
import { LocalSettingsStore } from '../adapters/local-settings-store';
import { LevelGameFactories } from '../adapters/level-game-factories';
import { LeaderboardPresenter, type LeaderboardBoards } from '../adapters/leaderboard-presenter';
import { LevelSelectorPresenter } from '../adapters/level-selector-presenter';
import { ResultPresenter } from '../adapters/result-presenter';
import type { AnimationStep } from '../adapters/state-mapper';
import type { SecretStore } from '../adapters/secret-store';
import { SessionManager } from '../adapters/session-manager';
import { languageOf, textCatalog, type Texts } from '../adapters/texts/text-catalog';
import { CountMoveEvent } from '../application/achievements/count-move-event';
import type { GameEventPublisher } from '../application/ports/game-event-publisher';
import { LoadProgress, type LoadProgressRequest } from '../application/progress/load-progress';
import type { ProgressSummary } from '../application/progress/progress-summary';
import {
  ListAchievements,
  type AchievementSummary,
  type ListAchievementsRequest,
} from '../application/achievements/list-achievements';
import type { LevelRepository } from '../application/ports/level-repository';
import type { LevelList } from '../application/levels/level-summary';
import {
  CountStars,
  type CountStarsRequest,
  type StarTotal,
} from '../application/levels/count-stars';
import { ListLevels, type ListLevelsRequest } from '../application/levels/list-levels';
import type { Logger } from '../application/aspects/logger';
import { LoggingAspect } from '../application/aspects/logging-aspect';
import type { ProgressRepository } from '../application/ports/progress-repository';
import type { SavedGame } from '../application/ports/saved-game';
import { type SavedProgress } from '../application/progress/save-progress';
import { AnonymousAdoption } from '../application/progress/anonymous-adoption';
import { SyncProgress, type SyncProgressRequest } from '../application/progress/sync-progress';
import {
  FinishGame,
  type FinishedGame,
  type FinishGameRequest,
} from '../application/game/finish-game';
import { Settings } from '../application/ports/settings';
import type { SettingsStore } from '../application/ports/settings-store';
import { LoadSettings } from '../application/settings/load-settings';
import {
  UpdateSettings,
  type UpdateSettingsRequest,
} from '../application/settings/update-settings';
import type { UseCase } from '../application/use-case';
import { wrapInAspects } from '../application/aspects/use-case-aspect';
import type { Clock } from '../domain/engine/turn/clock';
import type { RandomSource } from '../domain/engine/random/random-source';
import type { GameId } from '../domain/shared/game-id';
import type { LevelId } from '../domain/progress/level-id';
import type { GameResult } from '../domain/progress/progress-model';
import { TopologyId } from '../domain/shared/topology-id';
import type { MatchIdGenerator } from '../domain/engine/factory/match-id-generator';
import type { CellShape } from '../adapters/board/board-layout';
import type { SoundSwitch } from '../application/ports/sound-switch';
import type { GameRoute } from './game-kind';
import { GameRegistry, type RegisteredGame } from './game-registry';
import { registeredAchievements } from './registered-achievements';
import { boardFigures, originShape, registeredGames, type BoardFigure } from './registered-games';
import { SeededRandomSource } from './seeded-random-source';
import { SequentialMatchIds } from './sequential-match-ids';
import { AudioManager } from './sound/audio-manager';
import type { SoundPlayer } from './sound/sound-player';
import { SystemClock } from './system-clock';
import type { GameSession, ScreenServices } from './ui/screen-services';
import type { WorldLook } from './ui/theme';
import { buildAccountUseCases } from './account-use-cases';
import { sessionAspect, type Aspect } from './decorate';
import { buildGameUseCases, type GameUseCases } from './game-use-cases';
import { buildLeaderboardUseCases } from './leaderboard-use-cases';

// The game use cases of one game are built in `game-use-cases.ts`. The root re-exports their type,
// so a test reads it from the root as before.
export type { GameUseCases };

// The drivers and the logger that a test may replace. The app takes the system clock, the console
// logger of layer 3 and `DeviceKeyValueStore`, which `CompositionRootProvider` builds (#188).
// The store stays optional. A root with no store reads no saved progress,
// so it lists no achievements and loads no progress.
// `api` is the transport of the auth, the progress, the leaderboard and the levels resources of
// hexablock-api, and `secrets` the secure storage of the session (#45, #46, #47, #48): the app
// takes `ApiClient` and, on a phone, `DeviceSecretStore`. The web build has no secure storage, so its
// provider gives no `secrets` (#466). Both stay optional. A root that lacks one signs no
// player in, syncs no progress and shows no leaderboard. A root with no `api` plays the bundled
// levels only.
// `sounds` is the native sound player (#50): the app takes `DeviceSoundPlayer`. It stays optional,
// and a root without it plays nothing.
export interface RootDrivers {
  readonly clock: Clock;
  readonly logger: Logger;
  readonly store?: KeyValueStore;
  readonly api?: AccountApi & ProgressApi & LeaderboardApi & LevelsApi;
  readonly secrets?: SecretStore;
  readonly sounds?: SoundPlayer;
}

// The composition root (layers.md, Q9, S3-06 in #151, issue #162). It is the only place
// that imports from every layer. `app/_layout.tsx` only calls it, through
// `CompositionRootProvider`, so `app/` keeps routes only.
// It builds each driver and adapter once and injects it (single scope, classes.md decision 18):
// the clock, the random source, the logger, the one id generator of `MatchId`,
// the event bus and the one level repository. With the transport `api` of its drivers, the level
// repository is a `CombinedLevelRepository` over the bundled levels and one `ApiLevelRepository`
// (#48, decision 68): every use case of the levels reads the levels of both, and a backend that
// does not answer leaves the bundled levels. The root starts one refresh of the backend levels
// when it builds the adapter, and no use case waits for it (D27). With no transport, the level
// repository is the `BundledLevelRepository` alone.
// No class has a static `instance()`, so a test passes its own drivers.
// The games of each registry come from `gamesOf`, by default `registeredGames()`, so a test can also
// register a game of a kind that the app does not have yet (#808).
// The game registry maps each `GameId` to its game and the variant factory of that game.
// The registry pairs each id with its factory in one place, and the root gives that id
// to `GameFactory` with that factory (issue #234).
// The root builds one registry for each board figure that the player can choose (#171).
// Each variant factory of a registry takes the `GeometryFactory` of its figure, so the choice
// of the figure changes only that argument (APP-FR-16). The hexagon is the default figure.
// It builds the use cases of a game the first time a caller asks for them.
// The one `GameEventBus` goes to every `ApplyMove`, which delivers the events of each turn (#233).
// The root subscribes the listeners to it once: `AchievementCounterListener` (#362) and, with a
// native sound player, `AudioManager` (#50).
// With the local store of its drivers, the root builds one `LocalAchievementCounterRepository`
// and, over it and the one `LocalProgressRepository`, one `CountMoveEvent` through `decorate()`
// (#557). It gives that use case to the listener, which saves the counters of the achievements
// through it (#363). `CountMoveEvent` reads the owner of the counters from the progress repository
// (ACH-11, #467). So `LoggingAspect` writes each failed save of the counters to the log (#384).
// A root with no store has no place for the counters, so it subscribes no counter listener.
// Every use case of the root goes through `decorate()`, which gives it its aspects (#323).
// Each use case has its own chain: `LoggingAspect` first, then the aspects of that use case.
// The leaderboards and the sync add `SessionAspect` over the one `SessionManager` (#481).
// With the local store of its drivers, the root builds one `LocalProgressRepository` and keeps it
// for every consumer of the saved progress (#323). Over it, the root builds `ListAchievements` once
// (#188), with its one level repository, the one counter repository of the listener (#364)
// and the achievements of `registeredAchievements()`. Over the same repository it builds
// `LoadProgress` once (#181, #410): its request names the game, so it reads every game. It also
// takes `LocalPendingScores` over the same store and every board figure (#529).
// Over the same two repositories, it builds `ListLevels` once for the level selector
// (#173), and over that `ListLevels` it builds `CountStars` once for the total of the map (#712).
// The store is optional: a root with no store offers none of the four, and asking for
// one throws a `RangeError`, as for a board figure that the root does not offer.
// The use cases of each game come from `buildGameUseCases()` of `game-use-cases.ts` (#707): the root
// gives it the one level repository, the progress repository, the random source, the event bus and
// `decorate()`, so a new game or service edits one builder. Its file says what it builds for each game.
// The root implements `ScreenServices`, the closed interface of the screens (#411). It builds
// the presenter of each screen over its use cases: `HomePresenter`, `AchievementsPresenter`,
// `LevelSelectorPresenter`, and the `GamePresenter` and the `ResultPresenter` of a game session. Each call builds a new
// presenter, and the hook of a screen keeps it for the life of that screen. The React context
// holds the root as `ScreenServices`, so a hook asks for no other piece of the root.
// The account (#45, APP-FR-12): with the transport and the secure storage of its drivers, the root
// calls `buildAccountUseCases()` of `account-use-cases.ts` over the one `SessionManager`, and
// `accountPresenter()` gives a new `AccountPresenter` over its four use cases.
// A root with no secure storage has no session (#466): `accountPresenter()` gives a presenter with the
// notice that says why and no use case. A root with the secure storage and no transport throws a
// `RangeError` from it.
// The sync (#46, APP-FR-13, D27): the root gives the one `SessionManager` to the
// `LocalProgressRepository`, so the key of the local progress carries the owner: the last
// signed-in user, which a refused token does not clear (classes.md decision 66). With the local
// store, the root builds one `AnonymousAdoption` over the repository in its two roles, the counter
// repository in its anonymous role and the id of each registered game (#565, #467). `Register` and `Login` take it, so a sign-in merges the progress
// played with no account into the account. `adoptAnonymousProgress()` runs its app start operation
// through `decorate()`, and the provider calls it once before the first screen, next to
// `loadSettings()`. A failed adoption gives a failed result that the log keeps, and the app starts.
// With the transport, the secure storage and the local store, it builds `SyncProgress` once
// through `decorate()` with a `SessionAspect` that clears a refused session, over the session manager, the local repository in its two roles and one
// `ApiProgressGateway` with the same `ApiDtoMapper`. It gives that one decorated use case, with its
// `SessionAspect`, to `Register` and `Login` with the id of each registered game, and to the
// `FinishGame` of each game session (#518). Each one hands back the pending sync, and the
// presenter runs it after it shows the answer. A root that lacks one of the three drivers syncs
// nothing.
// The leaderboards (#47, APP-FR-14): with the transport and the secure storage, the root calls
// `buildLeaderboardUseCases()` of `leaderboard-use-cases.ts` over the one `SessionManager`.
// `decorate()` with a `SessionAspect` that requires the session. `leaderboardPresenter()` gives a
// new `LeaderboardPresenter` over both. A root with no secure storage gives one with the notice
// and no board (#466). A root with the secure storage and no transport throws a `RangeError` from
// `leaderboardPresenter()`.
// The settings (#163, APP-FR-11): with a local store, the root builds one `LocalSettingsStore` over
// it, and `LoadSettings` and `UpdateSettings` once, each through `decorate()`. `loadSettings()`
// reads the saved settings, and the provider waits for it before the first screen. The root keeps
// the settings in use: the saved ones, and then each change that `UpdateSettings` saves. It gives
// the texts of their language to each presenter and to each game session that it creates.
// `homePresenter()` also gives the language control. A root with no local store keeps
// `Settings.initial` and gives no control of the settings.
// The sound (#50, APP-FR-10): with the native player of its drivers, the root builds one
// `AudioManager` (single scope, classes.md decision 18), subscribes it to the one bus and gives it
// to `LoadSettings` and `UpdateSettings` as their `SoundSwitch`. It starts muted, so nothing plays
// before `loadSettings()`, and a root with no local store stays silent. With no player, the two use
// cases take a switch that does nothing, and the bus gets no sound listener.
export class CompositionRoot implements ScreenServices {
  private readonly games: ReadonlyMap<TopologyId, GameRegistry>;
  private readonly boards: ReadonlyMap<TopologyId, BoardFigure<unknown>>;
  private readonly logger: Logger;
  private readonly clock: Clock;
  private readonly ids: MatchIdGenerator;
  private readonly random: RandomSource;
  private readonly events: GameEventPublisher;
  private readonly audio: AudioManager | undefined;
  private readonly levels: LevelRepository;
  private readonly progress: ProgressRepository | undefined;
  // The owner of the repository of the progress that rejects when it cannot be read (SAV-15).
  private readonly savedGameOwner: Pick<ProgressRepository, 'owner'> | undefined;
  private readonly store: KeyValueStore | undefined;
  private readonly wired = new Map<RegisteredGame, GameUseCases>();
  // The saved game of each game and figure that the root wired, once each (SAV-17, #532).
  private readonly savedGames: SavedGame[] = [];
  private readonly achievements: UseCase<ListAchievementsRequest, AchievementSummary[]> | undefined;
  private readonly levelList: UseCase<ListLevelsRequest, LevelList> | undefined;
  private readonly starCount: UseCase<CountStarsRequest, StarTotal> | undefined;
  private settings: Settings = Settings.initial;
  private readonly settingsChangeListeners = new Set<() => void>();
  private readonly settingsUseCases: SettingsUseCases | undefined;
  private readonly progressLoad:
    | UseCase<LoadProgressRequest, ProgressSummary | undefined>
    | undefined;
  private readonly account: AccountUseCases | undefined;
  private readonly adoptionAtStart: UseCase<void, void> | undefined;
  private readonly sync: UseCase<SyncProgressRequest, void> | undefined;
  private readonly leaderboards: LeaderboardBoards | undefined;
  // Whether the drivers hold a secure storage for the session. The web build has none (#466).
  private readonly keepsSession: boolean;

  constructor(
    drivers: RootDrivers = { clock: new SystemClock(), logger: new ConsoleLogger() },
    gamesOf: (figure: BoardFigure<unknown>, clock: Clock) => RegisteredGame[] = registeredGames,
  ) {
    const random = SeededRandomSource.fromClock(drivers.clock);
    const figures = boardFigures();
    this.boards = new Map(figures.map((figure) => [figure.id, figure]));
    this.games = new Map(
      figures.map((figure) => [figure.id, new GameRegistry(gamesOf(figure, drivers.clock))]),
    );
    this.random = random;
    this.logger = drivers.logger;
    this.clock = drivers.clock;
    this.ids = new SequentialMatchIds(drivers.clock);
    const events = new GameEventBus();
    this.keepsSession = drivers.secrets !== undefined;
    const sessions =
      drivers.secrets === undefined ? undefined : new SessionManager(drivers.secrets);
    const local =
      drivers.store === undefined
        ? undefined
        : new LocalProgressRepository(drivers.store, sessions, drivers.logger);
    const counters =
      drivers.store === undefined
        ? undefined
        : new LocalAchievementCounterRepository(drivers.store);
    if (counters !== undefined && local !== undefined) {
      events.subscribe(
        new AchievementCounterListener(
          this.decorate(new CountMoveEvent(counters, local), 'CountMoveEvent'),
        ),
      );
    }
    this.events = events;
    const audio = drivers.sounds === undefined ? undefined : new AudioManager(drivers.sounds);
    if (audio !== undefined) events.subscribe(audio);
    this.audio = audio;
    this.settingsUseCases =
      drivers.store === undefined
        ? undefined
        : this.settingsOver(new LocalSettingsStore(drivers.store), audio ?? NO_SOUND);
    this.levels = levelRepositoryOf(drivers.api, drivers.logger);
    this.progress = local;
    const adoption =
      local === undefined || counters === undefined
        ? undefined
        : new AnonymousAdoption(local, local, counters, this.allGameIds(), {
            all: () => this.everySavedGame(),
          });
    this.adoptionAtStart =
      adoption === undefined
        ? undefined
        : this.decorate({ execute: () => adoption.atAppStart() }, 'AnonymousAdoption');
    this.savedGameOwner = local === undefined ? undefined : { owner: () => local.readableOwner() };
    this.store = drivers.store;
    this.achievements =
      this.progress === undefined || counters === undefined
        ? undefined
        : this.decorate(
            new ListAchievements(this.levels, this.progress, counters, registeredAchievements()),
            'ListAchievements',
          );
    this.levelList =
      this.progress === undefined
        ? undefined
        : this.decorate(new ListLevels(this.levels, this.progress), 'ListLevels');
    this.starCount =
      this.levelList === undefined
        ? undefined
        : this.decorate(new CountStars(this.levelList), 'CountStars');
    this.progressLoad =
      this.progress === undefined || drivers.store === undefined
        ? undefined
        : this.decorate(
            new LoadProgress(
              this.progress,
              new LocalPendingScores(drivers.store, [...this.games.keys()]),
            ),
            'LoadProgress',
          );
    const mapper = new ApiDtoMapper();
    this.sync =
      drivers.api === undefined || sessions === undefined || local === undefined
        ? undefined
        : this.decorate(
            new SyncProgress(sessions, local, local, new ApiProgressGateway(drivers.api, mapper)),
            'SyncProgress',
            [sessionAspect(sessions, 'optional')],
          );
    this.account =
      drivers.api === undefined || sessions === undefined
        ? undefined
        : buildAccountUseCases(
            drivers.api,
            sessions,
            mapper,
            (useCase, name) => this.decorate(useCase, name),
            adoption,
            this.sync === undefined
              ? undefined
              : { syncProgress: this.sync, gameIds: this.allGameIds() },
          );
    this.leaderboards =
      drivers.api === undefined || sessions === undefined
        ? undefined
        : buildLeaderboardUseCases(
            new ApiLeaderboardGateway(drivers.api, mapper),
            sessions,
            (u, n, a) => this.decorate(u, n, a),
          );
  }

  // Reads the saved settings of the device through `LoadSettings` (#163). The provider calls it
  // once, before the first screen. A root with no local store reads nothing. A failed read keeps
  // `Settings.initial`, Spanish and not muted (SET-01), and `LoadSettings` already set the sound
  // from it. The log of the aspect keeps the cause (#644).
  async loadSettings(): Promise<void> {
    const result = await this.settingsUseCases?.load.execute();
    if (result?.ok) this.settings = result.value;
  }

  // Gives the anonymous progress to the signed-in owner of the device through `AnonymousAdoption`
  // (MRG-04, #565). The provider calls it once, before the first screen, so the first screen reads
  // the adopted progress. A root with no local store adopts nothing. It never rejects: a failed
  // adoption gives a failed result, the log of the aspect keeps it, and the anonymous progress
  // stays.
  async adoptAnonymousProgress(): Promise<void> {
    await this.adoptionAtStart?.execute();
  }

  // The board figures that the player can choose, in the order of the figure selector (#171).
  figures(): TopologyId[] {
    return [...this.games.keys()];
  }

  // The shape of the origin cell of the board figure `figure`, with `size` points on the longer
  // side of its box (#297). The stones of the home screen and of the map and the glyphs of the
  // figure selector take it, so they show the figure as the board does.
  // A figure that the root does not offer throws a RangeError.
  figureShape(figure: TopologyId, size: number): CellShape {
    const board = this.boards.get(figure);
    if (board === undefined) throw new RangeError('The root offers no board figure with this id.');
    return originShape(board, size);
  }

  // The game registry of the board figure `figure`, by default the hexagon.
  // The game selector reads the registered games from it (#169).
  // A figure that the root does not offer throws a RangeError.
  registry(figure: TopologyId = TopologyId.hex): GameRegistry {
    const games = this.games.get(figure);
    if (games === undefined) throw new RangeError('The root offers no board figure with this id.');
    return games;
  }

  // The game use cases of the game `gameId` on the board figure `figure`, by default the hexagon.
  // Each call for one game on one figure gives the same use cases, so the screens of that game
  // share its running game. The game on another figure has its own use cases.
  // An id that the registry of the figure does not hold throws a RangeError.
  gameUseCases(gameId: GameId, figure: TopologyId = TopologyId.hex): GameUseCases {
    const game = this.registry(figure).gameOf(gameId);
    const known = this.wired.get(game);
    if (known !== undefined) return known;
    const built = game.withFactory({
      use: (id, variant, levels, offer, codec) =>
        buildGameUseCases(
          new LevelGameFactories(id, variant, this.ids, levels),
          { levels: this.levels, progress: this.progress, gameId: id, figure },
          this.random,
          this.events,
          (useCase, name) => this.decorate(useCase, name),
          offer,
          this.store === undefined || this.savedGameOwner === undefined || codec === undefined
            ? undefined
            : {
                store: this.store,
                codec,
                kind: game.kind,
                syncProgress: this.sync,
                readableOwner: this.savedGameOwner,
                register: (savedGame) => void this.savedGames.push(savedGame),
              },
        ),
    });
    this.wired.set(game, built);
    return built;
  }

  // `ListAchievements` over the saved progress of the device (#188). Each call gives
  // the same use case. A root with no local store does not offer it, so it throws a RangeError,
  // as for a board figure that it does not offer.
  listAchievements(): UseCase<ListAchievementsRequest, AchievementSummary[]> {
    if (this.achievements === undefined) {
      throw new RangeError('The root has no local store, so it lists no achievements.');
    }
    return this.achievements;
  }

  // `ListLevels` over the levels of the root and the saved progress of the device (#173).
  // The level selector lists the levels of one game on one figure with it. Each call gives
  // the same use case. A root with no local store does not offer it, so it throws a RangeError,
  // as for a board figure that it does not offer.
  listLevels(): UseCase<ListLevelsRequest, LevelList> {
    if (this.levelList === undefined) {
      throw new RangeError('The root has no local store, so it lists no levels.');
    }
    return this.levelList;
  }

  // `CountStars` over the one `ListLevels` of the root (STA-08, #712). The map gives it the games
  // of its figure and gets the total of their stars. Each call gives the same use case. A root with
  // no local store does not offer it, so it throws a `RangeError`, as `listLevels()` does.
  countStars(): UseCase<CountStarsRequest, StarTotal> {
    if (this.starCount === undefined) {
      throw new RangeError('The root has no local store, so it counts no stars.');
    }
    return this.starCount;
  }

  // `LoadProgress` over the saved progress of the device (S3-16 in #151, #181). Its request
  // names the game (#410), so each call gives the same use case for every game. A root with
  // no local store does not offer it, so it throws a RangeError, as for a board figure that
  // it does not offer.
  loadProgress(): UseCase<LoadProgressRequest, ProgressSummary | undefined> {
    if (this.progressLoad === undefined) {
      throw new RangeError('The root has no local store, so it loads no progress.');
    }
    return this.progressLoad;
  }

  // A new presenter of the home screen and of the game selector map of the board figure
  // `figure`, by default the hexagon (#169, #411). It holds the ids of the registry of that
  // figure, the board figures of the root and the one `LoadProgress` of the root, which it calls
  // when the map opens (#519). A root with no local store gives it no `LoadProgress`, so the
  // home screen still opens and the map shows no record.
  // It also holds the settings in use and `UpdateSettings` for the controls of the settings:
  // the language (#163) and the sound (#50).
  // With a local store it also holds the one `ListLevels` and the one `CountStars` of the root and
  // the figure, so the map shows the levels and the stars of each world and their total (#679, #712).
  homePresenter(figure: TopologyId = TopologyId.hex): HomePresenter {
    return new HomePresenter(
      this.registry(figure).gameIds(),
      this.figures(),
      this.texts,
      this.progressLoad,
      this.settingsUseCases === undefined
        ? undefined
        : {
            settings: this.settings,
            updateSettings: this.settingsUseCases.update,
            subscribeToChanges: (listener) => {
              this.settingsChangeListeners.add(listener);
              return () => {
                this.settingsChangeListeners.delete(listener);
              };
            },
          },
      this.levelList === undefined || this.starCount === undefined
        ? undefined
        : { listLevels: this.levelList, countStars: this.starCount, figure },
    );
  }

  // The ids of the registered games of the board figure `figure`, in the order of its registry.
  // A figure that the root does not offer throws a RangeError.
  gameIds(figure: TopologyId): GameId[] {
    return this.registry(figure).gameIds();
  }

  // The world colors of the game `gameId` on the board figure `figure` (#298), from its entry.
  // An id that the registry of the figure does not hold throws a RangeError.
  gameTone(figure: TopologyId, gameId: GameId): WorldLook {
    return this.registry(figure).gameOf(gameId).tone;
  }

  // The route that a tap on the game `gameId` opens on the board figure `figure` (#173): the kind of
  // its entry gives it (#808). An id that the registry of the figure does not hold throws a RangeError.
  gameRoute(figure: TopologyId, gameId: GameId): GameRoute {
    return this.registry(figure).gameOf(gameId).kind.route;
  }

  // A new presenter of the achievements screen over `listAchievements()` (#188, #411).
  // A root with no local store throws the RangeError of `listAchievements()`.
  achievementsPresenter(): AchievementsPresenter {
    return new AchievementsPresenter(this.listAchievements(), this.texts);
  }

  // A new presenter of the level selector of the game `gameId` on the board figure `figure`,
  // over `listLevels()` (#173, #411). A root with no local store throws the RangeError
  // of `listLevels()`.
  levelSelectorPresenter(gameId: GameId, figure: TopologyId): LevelSelectorPresenter {
    return new LevelSelectorPresenter(this.listLevels(), { gameId, figure }, this.texts);
  }

  // A new session of the game `gameId` on the board figure `figure`, by default the hexagon
  // (#170, #171, #411). Its `GamePresenter` takes the four game use cases of `gameUseCases()`,
  // so two sessions of one game on one figure share its running game. It also takes the state
  // mapper and the move mapper (#405) of the registry entry. The session also holds the screen
  // parts of the registry entry. The `GamePresenter` also takes `PauseGame` and `ResumeGame` of
  // the game for the pause sign (#295), `ReadPlayTime` for the clock of the screen (#685) and
  // `PreviewMove` for the preview of a dragged piece (#291). Its `ResultPresenter` hears the end of each game of the
  // `GamePresenter` (#180) and calls the `FinishGame` of the game (#518). The kind of the game gives
  // where its `GamePresenter` reads the best score of the score sign (#678, #808): a game with no
  // levels reads its high score through the one `LoadProgress` of the root. A root with no local
  // store reads none. Each
  // part that the game or the root lacks is a null object of `absent-collaborators.ts` (#707): the
  // presenter takes every collaborator and tests no `undefined`. It takes them as one object with a
  // name for each (#809). The saved game of the game is its `savedGame`, and `noSavedGame()` stands
  // in when the game has none.
  // An id that the registry of the figure does not hold throws a RangeError.
  gameSession(gameId: GameId, figure: TopologyId = TopologyId.hex): GameSession {
    const { screen, kind } = this.registry(figure).gameOf(gameId);
    const game = this.gameUseCases(gameId, figure);
    const {
      startGame,
      applyMove,
      undoMove,
      redoMove,
      pauseGame,
      resumeGame,
      readPlayTime,
      previewMove,
    } = game;
    // A root with a local store starts each game through `StartNewGame`, which ends the left one.
    const start = game.savedGame?.startNewGame ?? startGame;
    const savedGame = game.savedGame ?? noSavedGame(start);
    const record = this.progressLoad;
    const result = new ResultPresenter(this.finishGame(gameId, figure, game), this.texts);
    return {
      presenter: new GamePresenter({
        startGame: start,
        applyMove,
        undoMove,
        redoMove,
        mapper: screen.mapper,
        moves: screen.moves,
        texts: this.texts,
        ended: result,
        savedGame,
        pauseUseCases: { pauseGame, resumeGame },
        bestScore: kind.bestScoreOf(gameId, record),
        playTime: readPlayTime,
        previewMove,
        account: this.account?.loadAccount ?? NO_ACCOUNT,
      }),
      result,
      renderer: screen.renderer,
      controls: screen.controls,
      layoutOf: (size) => screen.layoutOf(size),
      scene: screen.scene,
      texts: this.texts,
    };
  }

  // A new presenter of the account screen over the account use cases of the root (#45, #462).
  // A root with no secure storage among its drivers has no session, so the presenter holds the
  // notice that says why and no use case (#466). A root with the secure storage and no transport
  // throws a RangeError.
  accountPresenter(): AccountPresenter {
    if (!this.keepsSession) return new AccountPresenter(undefined, this.texts);
    if (this.account === undefined) {
      throw new RangeError('The root has no backend, so it signs no player in.');
    }
    return new AccountPresenter(this.account, this.texts);
  }

  tap(): void {
    this.audio?.tap();
  }

  invalid(): void {
    this.audio?.invalid();
  }

  dropMoveSounds(): void {
    this.audio?.dropMoveSounds();
  }

  playCues(steps: readonly AnimationStep<unknown>[]): void {
    this.audio?.playCues(steps);
  }

  // A new presenter of the leaderboard screen of the game `gameId` (#47): the board of the level
  // `levelId`, or the global board of the game with no level. `levelNumber` is the number of the
  // level on the level selector, for the title (#482). It reads the boards through
  // `GetGlobalLeaderboard` and `GetLevelLeaderboard` of the root. A root with no secure storage
  // among its drivers has no session, so the presenter holds the notice that says why and reads no
  // board (#466). A root with the secure storage and no transport throws a RangeError.
  leaderboardPresenter(
    gameId: GameId,
    levelId?: LevelId,
    levelNumber?: number,
  ): LeaderboardPresenter {
    const request = levelId === undefined ? { gameId } : { gameId, levelId, levelNumber };
    if (!this.keepsSession) return new LeaderboardPresenter(undefined, request, this.texts);
    if (this.leaderboards === undefined) {
      throw new RangeError('The root has no backend, so it shows no leaderboard.');
    }
    return new LeaderboardPresenter(this.leaderboards, request, this.texts);
  }

  // `FinishGame` of the game `gameId` on the board figure `figure`, through `decorate()` (#518).
  // It saves through `saveProgress()` of the game, lists the levels through `listLevels()` and
  // syncs through the one decorated `SyncProgress`. The kind of the registry entry gives its
  // `GameEnd`: a game with no levels also reads the high score of the result sign through the one
  // `LoadProgress` of the root (#679, #704, #808). A root with no local store throws its RangeError from `saveProgress()` and
  // `listLevels()` at each call, so `FinishGame` answers `save-failed` and `list-failed`.
  private finishGame(
    gameId: GameId,
    figure: TopologyId,
    { saveProgress, savedGame }: Pick<GameUseCases, 'saveProgress' | 'savedGame'>,
  ): UseCase<FinishGameRequest, FinishedGame> {
    // Each call reaches the use case with no `await` before it, so `SaveProgress` reads the
    // played copy of the game that ended.
    const save: UseCase<GameResult, SavedProgress> = {
      execute: async (result) => saveProgress().execute(result),
    };
    const listLevels: UseCase<ListLevelsRequest, LevelList> = {
      execute: (request) => this.listLevels().execute(request),
    };
    return this.decorate(
      new FinishGame(
        { gameId, figure },
        // The kind of the game gives the end of the game (#704, #808, decision 61).
        this.registry(figure).gameOf(gameId).kind.endOf(gameId, this.progressLoad),
        save,
        listLevels,
        this.sync,
        savedGame?.keeper,
      ),
      'FinishGame',
    );
  }

  // The texts of the language of the settings in use (#163).
  private get texts(): Texts {
    return textCatalog[languageOf(this.settings)];
  }

  // `LoadSettings` and `UpdateSettings` over `store` and `sound`, each through `decorate()`
  // (#163, #50). A change that `UpdateSettings` saves is in use from then on.
  private settingsOver(store: SettingsStore, sound: SoundSwitch): SettingsUseCases {
    const update = this.decorate(new UpdateSettings(store, sound), 'UpdateSettings');
    return {
      load: this.decorate(new LoadSettings(store, sound), 'LoadSettings'),
      update: {
        execute: async (request) => {
          const result = await update.execute(request);
          if (result.ok) {
            this.settings = result.value;
            this.settingsChangeListeners.forEach((listener) => listener());
          }
          return result;
        },
      },
    };
  }

  // The saved game of each game on each board figure, once each (SAV-17, #532). It wires the use
  // cases of a game that nobody opened yet, so its repository exists. A root with no local store
  // has none.
  private everySavedGame(): readonly SavedGame[] {
    for (const [figure, registry] of this.games) {
      for (const gameId of registry.gameIds()) this.gameUseCases(gameId, figure);
    }
    return this.savedGames;
  }

  // The id of each registered game of every board figure, once each, in the order of the figures.
  // The progress of a game is one for every figure, so the sync takes each game once.
  private allGameIds(): GameId[] {
    const ids: GameId[] = [];
    for (const registry of this.games.values()) {
      for (const id of registry.gameIds()) {
        if (!ids.some((known) => known.equals(id))) ids.push(id);
      }
    }
    return ids;
  }

  // The one place that gives a use case of the root its aspects (#323). `name` names the use case
  // in the log. The chain runs from the outside in. `LoggingAspect` is always the outer aspect, so
  // the log keeps each call, also a call that an inner aspect rejects (APP-NFR-11, #481).
  // `LoggingAspect` gets the logger and the clock of the drivers, so each entry carries its duration (#343).
  // `aspects` are the inner aspects of this one use case, from the outside in.
  // Today only the leaderboards and the sync have one: `SessionAspect`.
  private decorate<TRequest, TResponse>(
    useCase: UseCase<TRequest, TResponse>,
    name: string,
    aspects: readonly Aspect<TRequest, TResponse>[] = [],
  ): UseCase<TRequest, TResponse> {
    return wrapInAspects(useCase, [
      (inner) => new LoggingAspect(inner, this.logger, name, this.clock),
      ...aspects,
    ]);
  }
}

// The `SoundSwitch` of a root with no native player: there is nothing to mute.
const NO_SOUND: SoundSwitch = { setMuted: () => undefined };

// The use cases of the settings, each inside its aspects (#163).
interface SettingsUseCases {
  readonly load: UseCase<void, Settings>;
  readonly update: UseCase<UpdateSettingsRequest, Settings>;
}

// The one level repository of the root (#48). With the transport `api`, it joins the bundled
// levels and the levels of the backend, and it starts the first refresh of the backend levels.
// The refresh never rejects, and no caller waits for it. With no transport, it gives the bundled
// levels.
function levelRepositoryOf(api: LevelsApi | undefined, logger: Logger): LevelRepository {
  const bundled = new BundledLevelRepository();
  if (api === undefined) return bundled;
  const backend = new ApiLevelRepository(api, logger);
  void backend.refresh();
  return new CombinedLevelRepository(bundled, backend);
}
