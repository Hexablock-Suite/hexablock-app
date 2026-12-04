import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import type { LeaderboardViewModel } from '../../adapters/leaderboard-presenter';
import type { LevelId } from '../../domain/progress/level-id';
import type { GameId } from '../../domain/shared/game-id';
import { useScreenServices } from './screen-services';

// The view model of the leaderboard screen of the game `gameId` (#47): the board of the level
// `levelId`, or the global board of the game with no level. `levelNumber` is the number of the
// level on the level selector, for the title (#482). The composition root builds one
// `LeaderboardPresenter` over its two leaderboard use cases (#411), and the hook keeps it for the
// life of the screen. The screen attaches as the view of the presenter when it opens, and it
// detaches when it closes. It reads the board each time it gains the focus (#478): when it opens,
// and when the player comes back to it, for example from the sign-in of the account screen.
export function useLeaderboard(
  gameId: GameId,
  levelId: LevelId | undefined,
  levelNumber: number | undefined,
): LeaderboardViewModel {
  const services = useScreenServices();
  const [presenter] = useState(() => services.leaderboardPresenter(gameId, levelId, levelNumber));
  const [model, setModel] = useState(() => presenter.viewModel());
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
