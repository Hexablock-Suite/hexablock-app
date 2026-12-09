# Dependencies

This file explains every entry of the `dependencies` and the `devDependencies` maps of [`package.json`](../package.json) with one truthful reason. A package counts as explained only when a list-item line here starts with its backticked name and continues with a reason that is not empty. A prose mention of a package does not explain it. No gate checks this file: a reviewer checks it (rule R-dependencies-doc).

Add Expo and React Native packages with `npx expo install` (rule R-expo-install), and add the line here in the same pull request.

## Dependencies

- `@expo/ui` — part of the dependency set of the Expo SDK 58 default template (commit `28bdbb4`), and `expo-router` lists it as an optional peer; no source file or test imports it today. Keeping or removing it is a separate team decision, recorded on [#186](https://github.com/Hexablock-Suite/hexablock-app/issues/186).
- `@react-native-async-storage/async-storage` — the device storage: `DeviceKeyValueStore` in `src/infrastructure/device-key-value-store.ts` keeps the text values of the local repositories, such as `LocalProgressRepository`, over AsyncStorage.- `expo` — the Expo SDK 58: the `expo start` and `expo export` scripts, the `expo` section of `app.json`, the `expo/tsconfig.base` that `tsconfig.json` extends, and the `npx expo prebuild` of the APK release.
- `expo-asset` — a required peer of `expo-audio`, which loads a bundled audio file with it, and a dependency of `expo`. A native module peer must be a direct dependency (`npx expo-doctor`). Its config plugin is in `app.json` with no option. No source file imports it.
- `expo-audio` — the sound effects and the background music (APP-FR-10, #50): `DeviceSoundPlayer` in `src/infrastructure/sound/device-sound-player.ts` plays the files of `sound-files.ts` with it. It is the audio library of the Expo SDK, so it runs on Android, iOS and the web. Its config plugin is in `app.json` with the microphone permission, the Android `RECORD_AUDIO` permission and the background playback turned off, because the app only plays while it is open.
- `expo-constants` — a required peer of `expo-router`, which reads the app config through it; `expo` and `expo-linking` also depend on it. No source file imports it.
- `expo-device` — part of the dependency set of the Expo SDK 58 default template (commit `28bdbb4`); no source file or test imports it today. Keeping or removing it is a separate team decision, recorded on [#186](https://github.com/Hexablock-Suite/hexablock-app/issues/186).
- `expo-font` — loads Young Serif, the one face of the app, before the first screen (`src/infrastructure/root-provider.tsx`, [#678](https://github.com/Hexablock-Suite/hexablock-app/issues/678)); also a required peer of `expo-symbols` and a dependency of `expo`. The font file and its license are in [`ASSETS.md`](ASSETS.md).
- `expo-glass-effect` — part of the dependency set of the Expo SDK 58 default template (commit `28bdbb4`), and `expo-router` depends on it; no source file or test imports it today. Keeping or removing it is a separate team decision, recorded on [#186](https://github.com/Hexablock-Suite/hexablock-app/issues/186).
- `expo-image` — part of the dependency set of the Expo SDK 58 default template (commit `28bdbb4`); no source file or test imports it today. Keeping or removing it is a separate team decision, recorded on [#186](https://github.com/Hexablock-Suite/hexablock-app/issues/186).
- `expo-linking` — a required peer of `expo-router`, which builds and reads the deep links of the `scheme` of `app.json` with it. No source file imports it.
- `expo-secure-store` — the secure storage of the session (#45): `DeviceSecretStore` in `src/infrastructure/device-secret-store.ts` keeps the bearer token of the signed-in player in the Keychain of iOS or encrypted with the Keystore of Android. Its config plugin is in `app.json`. The web build has no native secure storage.
- `expo-router` — the file-based routes of `app/`: the `main` entry `expo-router/entry`, its config plugin in `app.json`, and `Stack`, `router`, `Redirect` and `useLocalSearchParams` in the screens and in `src/infrastructure/ui/use-home-presenter.ts`.
- `expo-splash-screen` — the launch screen: its config plugin in `app.json` sets the background color and the image.
- `expo-status-bar` — the `StatusBar` of the screens in `app/` and of `src/infrastructure/ui/game-stage.tsx`.
- `expo-symbols` — part of the dependency set of the Expo SDK 58 default template (commit `28bdbb4`), and `expo-router` lists it as an optional peer; no source file or test imports it today. Keeping or removing it is a separate team decision, recorded on [#186](https://github.com/Hexablock-Suite/hexablock-app/issues/186).
- `expo-system-ui` — the native side of the `userInterfaceStyle` of `app.json`: `npx expo prebuild` applies its config plugin by default and writes the style into the native projects. No source file imports it.
- `expo-web-browser` — part of the dependency set of the Expo SDK 58 default template (commit `28bdbb4`); no source file or test imports it today. Keeping or removing it is a separate team decision, recorded on [#186](https://github.com/Hexablock-Suite/hexablock-app/issues/186).
- `openapi-fetch` — the HTTP client of the backend: `createClient` in `src/infrastructure/api/client.ts`, typed by the generated `src/infrastructure/api/schema.d.ts` and `src/adapters/api/dto.d.ts`.
- `react` — the UI library of every screen in `app/` and every component of `src/infrastructure/`, with hooks such as `useState` and `useEffect`.
- `react-dom` — the DOM renderer that `react-native-web` needs for the web build of the team (`pnpm web`, `pnpm web:build`); `expo` lists it as an optional peer. No source file imports it.
- `react-native` — the core components and APIs of the screens: `View`, `Text`, `Pressable`, `ScrollView`, `StyleSheet`, `useWindowDimensions`, and `Platform` in `src/infrastructure/ui/slide-input.ts`, `src/infrastructure/ui/game-scenes.tsx` and `app/_layout.tsx`.
- `react-native-gesture-handler` — the swipe of the Hexa Merge controls (`GestureDetector` and `usePanGesture` in `src/infrastructure/ui/merge-controls.tsx`), the drag of the Hexa Lines pieces (the same two in `src/infrastructure/ui/piece-drag.tsx`) and the `GestureHandlerRootView` of `app/_layout.tsx`.- `react-native-reanimated` — an optional peer of `expo-router`, and the gesture library loads it when it is installed. The Merge swipe sets `disableReanimated`. Since #293 `src/infrastructure/board/board-motion.tsx` imports it for the animation of a move and the reduced-motion setting; only the game stage loads that file, so no test loads it. Since #679 the world animations of the map, the mascot, the signs, the stars and the level tiles also use it (`src/infrastructure/ui/motion.ts`, `loop.ts`, `landmarks.tsx`, `hexi.tsx`, `signboard.tsx`, `stars.tsx`).
- `react-native-safe-area-context` — `useSafeAreaInsets` in the screens of `app/`; also a required peer of `expo-router`.
- `react-native-screens` — the native screen containers under the `Stack` of `expo-router`, which depends on it and lists it as a required peer. No source file imports it.
- `react-native-svg` — the `Svg` and `Polygon` that draw the outline of each board cell in `src/infrastructure/board/cell-outline.tsx`. Since #679 it also draws the scenery of the map, the landmarks, the mascot, the icons, the stars, the ribbon and the arched title of the signs (`TextPath`).
- `react-native-web` — runs the React Native components in the browser for the web build of the team (`pnpm web`, `pnpm web:build`, #287); `expo` lists it as an optional peer.
- `react-native-worklets` — the required peer of `react-native-reanimated` 4 (`0.13.x`); `expo-router` and `@expo/ui` list it as an optional peer. No source file imports it: Reanimated runs its animations on it.

## devDependencies

- `@commitlint/cli` — the `commitlint` of the commit-message hook `.vite-hooks/commit-msg` (rule R-conventional-commits); since #514 the verify job of CI runs it over the whole range of a pull request.
- `@commitlint/config-conventional` — the Conventional Commits preset that `commitlint.config.cjs` extends.
- `@pact-foundation/pact` — both sides of the contract: `PactV4` in `test/contract/` writes the pact of `pacts/`, and the `Verifier` of `scripts/contract/verify-provider.mjs` runs `pnpm contract:verify` in the CI job contract (rule R-api-contract).
- `@types/jest` — the types of the Jest globals: the `types` entry `jest` of `tsconfig.json` loads them, so `pnpm typecheck` checks the tests.
- `@types/node` — the Node types of the `types` entry `node` of `tsconfig.json`, for the `node:fs` and `node:path` imports of the tests and the gates.
- `@types/react` — the types of the `react` imports: the `react` package ships no types of its own.
- `dependency-cruiser` — the layer rules of `.dependency-cruiser.cjs`, run by the `arch` script.
- `jest` — the test runner of the `test` script, configured in `jest.config.js` with the projects `behavior`, `gates` and `contract`.
- `jest-expo` — the Jest preset of the projects `behavior` and `gates` of `jest.config.js`; the `contract` project reuses its TypeScript transform.
- `openapi-typescript` — `scripts/contract/api-types.mjs`: `pnpm api:generate` writes `src/infrastructure/api/schema.d.ts` and `src/adapters/api/dto.d.ts` from the backend OpenAPI document, and `pnpm api:check` compares both in the CI job contract.
- `typescript` — the compiler of the `typecheck` script (`tsc --noEmit`), and the parser with which gate and docs tests read the code, such as `test/gates/engine-game-id-gate.test.ts` and `test/docs/primitive-types.test.ts`.
- `vite-plus` — the `defineConfig` of `vite.config.ts`, the `vp` linter and formatter of the `lint`, `format` and `format:check` scripts, the `vp staged` of the pre-commit hook, the `prepare` script that installs the git hooks, and the plugin API of `scripts/lint/hexablock-plugin.mjs`.

`pnpm-lock.yaml` lists one package that no entry of `package.json` asks for and no file imports: `@testing-library/react-native`. It is an optional peer of `expo-router`, and pnpm resolves an optional peer when a version fits. Issue [#709](https://github.com/Hexablock-Suite/hexablock-app/issues/709) removed it from `devDependencies`.
