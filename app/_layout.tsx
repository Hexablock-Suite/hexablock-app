import { Stack } from 'expo-router';
import { Platform, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { CompositionRootProvider } from '../src/infrastructure/root-provider';
import { CurtainProvider, ScreenFade } from '../src/infrastructure/ui/curtain';
import { useMotion } from '../src/infrastructure/ui/motion';
import { duration } from '../src/infrastructure/ui/theme';

// The root layout only calls the composition root (issue #162). The provider builds it once,
// and every route reads the closed interface `ScreenServices` of it (#411). The wiring lives
// in `CompositionRoot` of `src/infrastructure/`.
// The root view of `react-native-gesture-handler` wraps the app, so a gesture of a screen
// is recognized, as the swipe of Hexa Merge (#292).
// Each screen fades in when it opens, as in the team prototype (#295): the stack fades on the
// phone, and `ScreenFade` fades each route on the web, where the stack has no animation.
// With reduced motion on, a screen shows at once. `CurtainProvider` draws the curtain of
// hexagons over the routes that ask for it.
export default function RootLayout() {
  const motion = useMotion();
  return (
    <GestureHandlerRootView style={styles.root}>
      <CompositionRootProvider>
        <CurtainProvider>
          <Stack
            screenOptions={{
              headerShown: false,
              animation: motion ? 'fade' : 'none',
              animationDuration: duration.base,
            }}
            {...(Platform.OS === 'web' ? { screenLayout: ScreenFade } : {})}
          />
        </CurtainProvider>
      </CompositionRootProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
