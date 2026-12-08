# The web build

The web build lets the team open every screen in a browser (#287). It is a tool for the team, not a deliverable (decision of 2026-11-16): the repository has no web test suite and no place that publishes the build. The phone stays the first target. **The web does not prove the phone: no screen of this page was seen on a phone.** Touch, the safe areas, the speed and the storage of a device still need a phone or an emulator.

## Build and open it

```bash
pnpm web:build        # expo export --platform web: one static HTML page per route in dist/
npx expo serve        # serves dist/ on a local address
```

`app.json` sets `web.output` to `static`. The README explains the choice in [Getting Started](../../README.md#getting-started). `dist/` is git-ignored.

## The screenshots

Each screenshot shows one screen of the export at a phone width (430 × 932) and at a desktop width (1280 × 800). Each one is the viewport only, at a device scale of 1.

| Screen                 | Phone                                                       | Desktop                                                         |
| ---------------------- | ----------------------------------------------------------- | --------------------------------------------------------------- |
| Home                   | ![Home, phone](screenshots/home-phone.png)                  | ![Home, desktop](screenshots/home-desktop.png)                  |
| Game selector map      | ![Map, phone](screenshots/map-phone.png)                    | ![Map, desktop](screenshots/map-desktop.png)                    |
| Hexa Lines game screen | ![Hexa Lines, phone](screenshots/game-hexa-lines-phone.png) | ![Hexa Lines, desktop](screenshots/game-hexa-lines-desktop.png) |
| Hexa Fit game screen   | ![Hexa Fit, phone](screenshots/game-hexa-fit-phone.png)     | ![Hexa Fit, desktop](screenshots/game-hexa-fit-desktop.png)     |
| Hexa Sort game screen  | ![Hexa Sort, phone](screenshots/game-hexa-sort-phone.png)   | ![Hexa Sort, desktop](screenshots/game-hexa-sort-desktop.png)   |
| Hexa Merge game screen | ![Hexa Merge, phone](screenshots/game-hexa-merge-phone.png) | ![Hexa Merge, desktop](screenshots/game-hexa-merge-desktop.png) |
| Achievements           | ![Achievements, phone](screenshots/achievements-phone.png)  | ![Achievements, desktop](screenshots/achievements-desktop.png)  |
| Account                | ![Account, phone](screenshots/account-phone.png)            | ![Account, desktop](screenshots/account-desktop.png)            |
| Leaderboard            | ![Leaderboard, phone](screenshots/leaderboard-phone.png)    | ![Leaderboard, desktop](screenshots/leaderboard-desktop.png)    |

How they were taken, on 2026-11-22:

- The code is `main` at `c8bf267` with the changes of #287, before their commit.
- `pnpm web:build` built the export, and `npx expo serve` served `dist/` on `localhost`.
- A Playwright 1.64.1 script outside the repository drove headless Chromium with a fresh profile. The script set the viewport with `viewport: { width, height }`. A `--window-size` flag gives a wrong width in headless Chromium (#319): the window cannot be narrower than 500 px, so a picture at 430 px is cut from a page laid out at 500 px. The script never used it.
- The home screen, the map and the achievements screen opened by their address. Each game screen opened with a click on its world on the map, on the hexagon. A reload of each game screen also opens it.
- The script kept the browser console of each screen. With the hexagon, the default figure, no screen showed an error or a warning. The console shows only the log lines of the use cases, such as `StartGame: success`.

The two Hexa Sort screenshots were taken again on 2026-11-28 (#469), because the tray offers three stacks since #453:

- The code is `main` at `dc12b75`. `expo export --platform web` wrote the export to a temporary directory outside the repository, and a small static server outside the repository served it on `127.0.0.1`.
- The same kind of Playwright script drove headless Chromium with a fresh context, at the same two viewports and a device scale of 1.
- Since #173 the map opens the level selector for Hexa Sort. The script clicked Hexa Sort on the map, then «Nivel 1», so the game screen shows the level `sort-01` with its tray of three stacks.
- The console showed only the log lines of the use cases, such as `StartGame: success`, and no error or warning.

The two Hexa Merge screenshots were taken again on 2026-12-07 (#711), because they showed the ring of six slide buttons that #678 removed:

- The code is `main` at `11b2bea`. `expo export --platform web` wrote the export to a directory outside the repository, and a small static server outside the repository served it on `127.0.0.1`.
- A Playwright script outside the repository drove headless Chromium with a fresh context, at 430 × 932 and 1280 × 800, at a device scale of 1. It clicked Hexa Merge on the map, then «Jugar», and waited for the board.
- The console showed no error and no warning. The tiles of the first state come from the seed of the match, so they can differ from the picture.

The two screenshots of the account and of the leaderboard were taken on 2026-12-08 (#466), because the web build has no session since that issue:

- The code is `main` at `5555e2ba` with the changes of #466, before their commit. `expo export --platform web` wrote the export to a directory outside the repository, and a small static server outside the repository served it on `127.0.0.1`.
- A Node script outside the repository drove the headless shell of Chromium 1248 through the DevTools protocol, with a fresh browser context for each screen, at 430 × 932 and 1280 × 800, at a device scale of 1. It opened `/account` and `/leaderboard/hexa-lines` by their address and waited for the text of the notice.
- No backend ran, so the console also shows `ApiLevelRepository: failure load-failed`, the refresh of `GET /v1/levels` that has no server to answer. It is not part of #466.

## What works on the web

Measured in the export on 2026-11-22, in headless Chromium:

- Each screen of the table opens at both widths, and the flow between them works: home, map, game screen and back, and the achievements screen.
- The four game screens start their game and draw the board. With the hexagon, each page hydrates with no error or warning, also after a reload of a game screen. A reload with the square or the triangle logs no hydration error either (#333).
- On a wide window the content of each screen stays in a centered column of at most 560 points (`CONTENT_WIDTH` in `src/infrastructure/ui/theme.ts`), and the scenery fills the window. On a phone the column fills the screen.
- The device storage works on the web with no second adapter. `DeviceKeyValueStore` uses AsyncStorage, and AsyncStorage keeps each value in the `localStorage` of the browser. The test wrote the key `progress:hexa-fit` with three won Fit levels into `localStorage` and reloaded the achievements screen. The screen listed «Gana 3 niveles de Hexa Fit» as completed. No screen of the app writes a value yet, so the test proved the read only. The write of the AsyncStorage web module is `window.localStorage.setItem()`.
- Hexa Merge also takes the arrow keys and Q, E, Z and C on the web (#292).
- No page is wider than the window (#331). The hills and the grass of the scenery reach past its sides, and since #331 the scenery clips them. Measured on 2026-12-05 in the export of the branch of #331, in headless Chromium 1.64.1 (Playwright) at a device scale of 1: `document.documentElement.scrollWidth` equals `window.innerWidth` on each of 12 screens (home, map, account, achievements, the levels of Hexa Fit and Hexa Sort, the leaderboards of Hexa Lines and Hexa Fit, and the four game screens) at 360, 375, 430 and 1280 px wide. Before the change, `scrollWidth` was 468, 488, 559 and 1664 at these widths. The script waited for the text of each screen before it measured. The pages look the same as before.
- The web build has no account (#466, decision of 2026-11-28). The root gets no secure store there, so it has no session. Measured on 2026-12-08 in the export of the branch of #466, in the headless shell of Chromium 1248, at 430 × 932 and 1280 × 800: `/account` shows the title «Cuenta» and the notice «La versión web no tiene cuentas, porque el navegador no tiene almacenamiento seguro para la sesión.», with no field and no button. `/leaderboard/hexa-lines` shows «Clasificación global» and the same notice, with no loading text, no error and no sign-in button. The console of each of the four runs held no `leaderboard-failed`, no `getValueWithKeyAsync` and no error or warning. `scrollWidth` equals `innerWidth` on each screen.
- A game on the web still saves with no account (#466). In the same export, a fresh browser context opened the map, clicked Hexa Merge and «JUGAR», and played twelve moves with the arrow keys: the score went from 0 to 52. The context then went back to the map, which showed «Tu mejor 52», and `localStorage` held `saved-game:hex:hexa-merge` and `achievement-counters:hexa-merge`. A new page of `/game/hexa-merge` asked «¿Continuar la partida guardada?». No sync ran and no log line named the session.
- The hints of Hexa Fit, Hexa Lines and Hexa Sort name no touch, so they read well with a mouse too (#334). One wording serves both inputs, such as «Elige una casilla libre para colocar la pila», because the text catalog is in layer 3 and does not read the platform (rule R-platform-layer).

## What does not work yet

- Accounts: the web build has no sign-up, no sign-in and no leaderboard, by the decision of 2026-11-28 on #466. A token in `localStorage` is open to the scripts of the page, and a player must not create an account that the device cannot keep. The account screen and the leaderboard screen say so. A phone keeps the session in its secure storage.
- Sound: the app plays seven synthesized WAV files ([ASSETS.md](../ASSETS.md), #50). A browser can also block the background music until the player acts on the page; the mute turned off again starts it.
- A page of the export is rendered at build time with no query, so the server HTML cannot hold the figure of the query. A reload of the map or of a game screen with a figure other than the hexagon, such as `/map?figure=square`, once gave the React hydration error #418. Since #163 `CompositionRootProvider` renders no route until the saved settings are loaded, so the server HTML of a page holds no screen and the first render of the browser matches it; the route reads its figure only after that. Measured on 2026-12-06 in the export of `main` (`pnpm web:build`), served as static files, in headless Chrome: `/map?figure=square`, `/map?figure=triangle`, `/levels/hexa-fit?figure=square`, `/game/hexa-merge?figure=square`, `/game/hexa-merge?figure=triangle` and `/map` logged no error and no warning (#333). The only error line of the run came from `/leaderboard/hexa-lines?figure=triangle`: `getValueWithKeyAsync is not a function` in the secure store of the session, which is not a hydration error and is not part of #333. Since #466 the web root has no secure store, and that line no longer appears.
- A press is a mouse click: the web build proves no touch, no swipe on a touch screen and no safe area.
