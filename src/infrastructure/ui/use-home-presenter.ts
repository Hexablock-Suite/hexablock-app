import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import type {
  GameSelectorViewModel,
  HomePresenter,
  HomeViewModel,
} from '../../adapters/home-presenter';
import { GameId } from '../../domain/shared/game-id';
import { TopologyId } from '../../domain/shared/topology-id';
import type { CellShape } from '../../adapters/board/board-layout';
import type { GameRoute } from '../game-kind';
import { useScreenServices } from './screen-services';
import type { WorldLook } from './theme';

// The presenter of the home screen (#169), from the composition root (#411). It holds the ids of
// the registered games of the board figure `figure`, by default the hexagon, and the board
// figures of the root (#171). The home screen and the routes read the names of the games and
// of the figures from it. So a fifth variant adds one registry entry and the selector shows it.
export function useHomePresenter(figure: TopologyId = TopologyId.hex): HomePresenter {
  return useScreenServices().homePresenter(figure);
}

// The home screen with the controls of its settings (#163, #50): its view model, the choice of a
// language and the choice of the sound. The hook keeps the `HomePresenter` in React state. After
// a choice it asks the root for a new presenter, which holds the settings in use and the texts of
// their language, so the screen redraws. It also asks for a fresh presenter when it regains focus:
// the home screen is retained below the map, where the player can change the language.
// `onLanguage` hears each saved language too, so the map can redraw with the new texts (#679).
export function useHomeScreen(onLanguage?: () => void): {
  readonly view: HomeViewModel;
  readonly chooseLanguage: (id: string) => void;
  readonly chooseSound: (muted: boolean) => void;
} {
  const services = useScreenServices();
  const [presenter, setPresenter] = useState(() => services.homePresenter(TopologyId.hex));
  useEffect(
    () =>
      presenter.subscribeToSettingsChanges(() => {
        setPresenter(services.homePresenter(TopologyId.hex));
      }),
    [presenter, services],
  );
  useFocusEffect(
    useCallback(() => {
      setPresenter(services.homePresenter(TopologyId.hex));
    }, [services]),
  );
  const redrawAfter = (choice: Promise<void>, then?: () => void) => {
    void choice.then(() => {
      setPresenter(services.homePresenter(TopologyId.hex));
      then?.();
    });
  };
  return {
    view: presenter.home(),
    chooseLanguage: (id) => redrawAfter(presenter.onChooseLanguage(id), onLanguage),
    chooseSound: (muted) => redrawAfter(presenter.onChooseSound(muted)),
  };
}

// The view model of the game selector map of the board figure `figure` (#169, #181).
// The hook keeps the `HomePresenter` that the root builds in React state for the life of the
// screen, and no other state (#411, #519). The presenter reads the saved progress and the levels
// of each game each time the map takes the focus (#679): when it opens, and when the player comes
// back from a game or a level selector. The map stays mounted under them in the stack, so a read
// on mount only would keep the stars and the record of before the game. The screen renders before
// the progress arrives and re-renders with the record of each game.
export function useGameSelector(figure: TopologyId): GameSelectorViewModel {
  const services = useScreenServices();
  const [presenter] = useState(() => services.homePresenter(figure));
  const [model, setModel] = useState(() => presenter.gameSelector());
  useEffect(() => {
    presenter.attach({ show: setModel });
    return () => presenter.detach();
  }, [presenter]);
  useFocusEffect(
    useCallback(() => {
      void presenter.onOpen();
    }, [presenter]),
  );
  return model;
}

// The world colors of each game on the map of the board figure `figure` (#298), from the entry
// of the game in the registry of that figure. The map passes the `id` of a `GameChoice`.
// The presenter takes its ids from the same registry, so each id has an entry.
// An id that the registry does not hold throws a RangeError.
export function useGameTones(figure: TopologyId): (gameId: string) => WorldLook {
  const services = useScreenServices();
  return (gameId) => services.gameTone(figure, GameId.of(gameId));
}

// The route that a tap on each game on the map of the board figure `figure` opens (#173), from the
// kind of the entry of the game in the registry of that figure (#808). The map opens the level
// selector of a game with levels, Fit and Sort, and the game route of a game with none, Lines and
// Merge. The map passes the `id` of a `GameChoice`, so no screen branches on the game id.
// An id that the registry does not hold throws a RangeError.
export function useGameRoutes(figure: TopologyId): (gameId: string) => GameRoute {
  const services = useScreenServices();
  return (gameId) => services.gameRoute(figure, GameId.of(gameId));
}

// The shape of a board figure for a stone or a glyph (#297), from the composition root.
// A screen passes the text of the figure, as a `FigureChoice` and a route hold it,
// and the size of the longer side of the shape. So no screen branches on the figure.
// A text that names no figure of the root throws a RangeError.
export function useFigureShapes(): (figure: string, size: number) => CellShape {
  const services = useScreenServices();
  return (figure, size) => services.figureShape(TopologyId.of(figure), size);
}

// The board figure of a route (#171): its `TopologyId`, and its text for the next route.
export interface RouteFigure {
  readonly figure: TopologyId;
  readonly param: string;
}

// The board figure that the `figure` parameter of the route names. The home screen passes
// the text of the chosen figure to the game selector map, and the map passes it on to the game
// route. A route with no figure takes the first figure of the root, the hexagon.
// A text that names no figure of the root gives `undefined`, and the route goes back home.
export function useRouteFigure(): RouteFigure | undefined {
  const { figure } = useLocalSearchParams<{ figure?: string }>();
  const figures = useHomePresenter().home().figures;
  const choice = figure === undefined ? figures[0] : figures.find(({ id }) => id === figure);
  return choice === undefined ? undefined : { figure: TopologyId.of(choice.id), param: choice.id };
}
