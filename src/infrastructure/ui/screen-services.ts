import { createContext, useContext } from 'react';

import type { AccountPresenter } from '../../adapters/account-presenter';
import type { AchievementsPresenter } from '../../adapters/achievements-presenter';
import type { GamePresenter } from '../../adapters/game-presenter';
import type { HomePresenter } from '../../adapters/home-presenter';
import type { LeaderboardPresenter } from '../../adapters/leaderboard-presenter';
import type { LevelSelectorPresenter } from '../../adapters/level-selector-presenter';
import type { ResultPresenter } from '../../adapters/result-presenter';
import type { BoardLayout, CellShape } from '../../adapters/board/board-layout';
import type { AnimationStep } from '../../adapters/state-mapper';
import type { Texts } from '../../adapters/texts/text-catalog';
import type { LevelId } from '../../domain/progress/level-id';
import type { GameId } from '../../domain/shared/game-id';
import type { TopologyId } from '../../domain/shared/topology-id';
import type { CellRenderer } from '../board/cell-renderer';
import type { GameRoute } from '../game-kind';
import type { GameScene } from './game-scenes';
import type { MoveControls } from './move-controls';
import type { WorldLook } from './theme';

// What the game screen needs to show one game (issue #170): the presenter over the use cases
// of the game, the cell renderer, the move controls and the figure layout of its registry entry,
// and the texts of the screen (#175). The registry hides the type of a cell view,
// so the session keeps it hidden too. `result` is the presenter of the victory screen and of
// the defeat screen, which hears the end of each game of `presenter` (#180). `scene` is the scene
// of the game behind the stage (#678).
export interface GameSession {
  readonly presenter: GamePresenter<unknown, unknown, unknown, unknown, unknown, unknown, unknown>;
  readonly result: ResultPresenter;
  readonly renderer: CellRenderer<unknown>;
  readonly controls: MoveControls<unknown, unknown, unknown, unknown>;
  readonly layoutOf: (size: number) => BoardLayout<unknown>;
  readonly scene: GameScene;
  readonly texts: Texts;
}

// The closed interface of the screens (issue #411, decision 18 of the class diagram).
// The composition root implements it, and the React context of the routes holds the root
// as this interface only. So a hook or a route asks for these pieces and for no other piece
// of the root. The root builds a new presenter on each call, and the hook of a screen keeps it
// in React state for the life of that screen. A new method is a new decision of the team.
export interface ScreenServices {
  // A new presenter of the home screen and of the game selector map of the board figure
  // `figure` (#169). It reads the saved progress of the games when the map opens (#181, #519).
  homePresenter(figure: TopologyId): HomePresenter;
  // The ids of the registered games of the board figure `figure`, in the order of the registry.
  gameIds(figure: TopologyId): GameId[];
  // The world colors of the game `gameId` on the map of the board figure `figure` (#298).
  gameTone(figure: TopologyId, gameId: GameId): WorldLook;
  // The route that a tap on the game `gameId` opens on the board figure `figure` (#173): the level
  // selector or the game screen, as the kind of the game gives it (#808).
  gameRoute(figure: TopologyId, gameId: GameId): GameRoute;
  // The shape of the origin cell of the board figure `figure`, `size` points long (#297).
  figureShape(figure: TopologyId, size: number): CellShape;
  // A new presenter of the achievements screen (#188).
  achievementsPresenter(): AchievementsPresenter;
  // A new presenter of the level selector of the game `gameId` on the figure `figure` (#173).
  levelSelectorPresenter(gameId: GameId, figure: TopologyId): LevelSelectorPresenter;
  // A new session of the game `gameId` on the board figure `figure` (#170, #171).
  gameSession(gameId: GameId, figure: TopologyId): GameSession;
  // A new presenter of the account screen, which signs the player up, in or out (#45, #462).
  accountPresenter(): AccountPresenter;
  // A new presenter of the leaderboard screen of the game `gameId` (#47): the board of the level
  // `levelId`, or the global board of the game with no level. `levelNumber` is the number of the
  // level on the level selector, for the title (#482).
  leaderboardPresenter(
    gameId: GameId,
    levelId?: LevelId,
    levelNumber?: number,
  ): LeaderboardPresenter;
  // Plays the press of a button through `AudioManager`, under the one mute of the app (#50).
  tap(): void;
  // Plays the sound of a move that the game refuses through `AudioManager`, under the same mute
  // (#294): a drop on a red place, or the sign of a move that the rules reject.
  invalid(): void;
  // Drops the sounds of the last move that still wait for their step, through `AudioManager`
  // (#293). The game stage calls it when the player undoes or redoes a move.
  dropMoveSounds(): void;
  // Plays the cue of each step of the animation of a new answer when its step starts, through
  // `AudioManager`, under the same mute (#699). The state mapper of the game names each cue, so the
  // screen only hands the steps over. The game stage calls it for each new animation turn.
  playCues(steps: readonly AnimationStep<unknown>[]): void;
}

// The screen services of the app for the routes below the root layout.
// `CompositionRootProvider` gives it the composition root.
export const ScreenServicesContext = createContext<ScreenServices | undefined>(undefined);

// The screen services of the app. A component outside the root layout throws an Error.
export function useScreenServices(): ScreenServices {
  const services = useContext(ScreenServicesContext);
  if (services === undefined) {
    throw new Error(
      'The composition root is missing: render the component inside the root layout.',
    );
  }
  return services;
}
