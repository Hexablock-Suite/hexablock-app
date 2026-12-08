import { useFonts } from 'expo-font';
import { useEffect, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { ConsoleLogger } from '../adapters/console-logger';
import { apiBaseUrl } from './api/api-url';
import { createApiClient } from './api/client';
import { CompositionRoot } from './composition-root';
import { DeviceKeyValueStore } from './device-key-value-store';
import { DeviceSecretStore } from './device-secret-store';
import { DeviceSoundPlayer } from './sound/device-sound-player';
import { SystemClock } from './system-clock';
import { ScreenServicesContext } from './ui/screen-services';
import { FONT_FAMILY } from './ui/theme';

// The file of the one face of the app, Young Serif (#678, docs/ASSETS.md).
const FONT_FILE = require('../../assets/fonts/YoungSerif-Regular.ttf') as number;

// Builds the composition root once for the life of the app and gives it to every route below.
// `app/_layout.tsx` renders it around the routes, so the layout holds no wiring (issue #162).
// The root takes the system clock, the console logger of layer 3 and the storage
// of the device, which keeps the saved progress after a restart (#188). It also takes the HTTP
// client of hexablock-api at the address of the build and the secure storage of the session (#45),
// and the native sound player (#50). The web build has no secure storage, and a token in
// `localStorage` would be open to the scripts of the page, so on the web the root gets no secure
// store: it has no session, and the account and leaderboard screens say why (#466).
// This is the one place that reads the platform for it (rule R-platform-layer).
// The context holds the root as `ScreenServices`, the closed interface of the screens (#411).
// This module is the only importer of the root (rule `only-provider-imports-root`).
// It loads the saved settings before the first render of a screen (#163): until then it renders
// no route, so no presenter takes the texts of another language. The same load sets the sound,
// so the stored mute is in use before any sound plays (#50). `loadSettings()` never rejects.
// It also gives the anonymous progress to a signed-in owner before the first screen, so that screen
// reads the adopted progress (MRG-04, #565). `adoptAnonymousProgress()` never rejects: a failed
// adoption is logged as a use case is, and the app starts all the same.
// It also loads Young Serif with `expo-font` before the first screen (#678), so no text draws first
// in the face of the system and then jumps. A font that fails to load leaves that face.
export function CompositionRootProvider({ children }: { readonly children: ReactNode }) {
  const [root] = useState(
    () =>
      new CompositionRoot({
        clock: new SystemClock(),
        logger: new ConsoleLogger(),
        store: new DeviceKeyValueStore(),
        api: createApiClient(apiBaseUrl()),
        secrets: Platform.OS === 'web' ? undefined : new DeviceSecretStore(),
        sounds: new DeviceSoundPlayer(),
      }),
  );
  const [loaded, setLoaded] = useState(false);
  const [fontLoaded, fontError] = useFonts({ [FONT_FAMILY]: FONT_FILE });
  useEffect(() => {
    void Promise.all([root.loadSettings(), root.adoptAnonymousProgress()]).then(() =>
      setLoaded(true),
    );
  }, [root]);
  if (!loaded || (!fontLoaded && fontError === null)) return null;
  return <ScreenServicesContext value={root}>{children}</ScreenServicesContext>;
}
