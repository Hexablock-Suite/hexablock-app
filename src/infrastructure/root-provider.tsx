import { useEffect, useState, type ReactNode } from 'react';

import { ConsoleLogger } from '../adapters/console-logger';
import { apiBaseUrl } from './api/api-url';
import { createApiClient } from './api/client';
import { CompositionRoot } from './composition-root';
import { DeviceKeyValueStore } from './device-key-value-store';
import { DeviceSecretStore } from './device-secret-store';
import { DeviceSoundPlayer } from './sound/device-sound-player';
import { SystemClock } from './system-clock';
import { ScreenServicesContext } from './ui/screen-services';

// Builds the composition root once for the life of the app and gives it to every route below.
// `app/_layout.tsx` renders it around the routes, so the layout holds no wiring (issue #162).
// The root takes the system clock, the console logger of layer 3 and the storage
// of the device, which keeps the saved progress after a restart (#188). It also takes the HTTP
// client of hexablock-api at the address of the build and the secure storage of the session (#45),
// and the native sound player (#50).
// The context holds the root as `ScreenServices`, the closed interface of the screens (#411).
// This module is the only importer of the root (rule `only-provider-imports-root`).
// It loads the saved settings before the first render of a screen (#163): until then it renders
// no route, so no presenter takes the texts of another language. The same load sets the sound,
// so the stored mute is in use before any sound plays (#50). `loadSettings()` never rejects.
export function CompositionRootProvider({ children }: { readonly children: ReactNode }) {
  const [root] = useState(
    () =>
      new CompositionRoot({
        clock: new SystemClock(),
        logger: new ConsoleLogger(),
        store: new DeviceKeyValueStore(),
        api: createApiClient(apiBaseUrl()),
        secrets: new DeviceSecretStore(),
        sounds: new DeviceSoundPlayer(),
      }),
  );
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    void root.loadSettings().then(() => setLoaded(true));
  }, [root]);
  if (!loaded) return null;
  return <ScreenServicesContext value={root}>{children}</ScreenServicesContext>;
}
