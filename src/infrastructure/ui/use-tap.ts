import { useContext } from 'react';

import { ScreenServicesContext } from './screen-services';

// A press handler that first plays the tap of a button (#50), through `AudioManager` of the root,
// and then runs `onPress`. The mute of the app silences the tap too. A button drawn outside the
// root layout has no root, so it only runs `onPress`.
export function useTap<TArgs extends unknown[]>(
  onPress: (...args: TArgs) => void,
): (...args: TArgs) => void {
  const services = useContext(ScreenServicesContext);
  return (...args: TArgs) => {
    services?.tap();
    onPress(...args);
  };
}
