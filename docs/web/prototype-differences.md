# The app and the team prototype

This list compares the web export of the app with the team prototype, https://prototipo-hexablock.vercel.app/ (#287). Only the design tokens of #169 and the achievement list of #188 came from the prototype. Both were opened on 2026-11-22 in the same headless Chromium, at 430 × 932 and at 1280 × 800. The app screens are the screenshots of [README.md](README.md). Each item is a difference that the two screens showed. The list says nothing about which side is right: the team decides that.

## Every screen

- At the desktop width the prototype shows one column 440 px wide in the middle, with a slate-blue band on each side. The app fills the window with its scenery and keeps its content in a centered column of at most 560 points.
- Closed by #678: both draw every text in Young Serif with lining figures. The app bundles the font (`assets/fonts/`, `docs/ASSETS.md`). The prototype also draws a dark outline on its titles; the app does not.
- The prototype has a mascot, a yellow hexagon with a face, on the home screen and on each game screen. The app has none, also after #678.
- The prototype shows a settings screen, «Ajustes», with sound, music, the language (ES or EN), the figure catalog and the tutorials. The app has no settings screen.

## Home

- The prototype shows the logo as outlined letters with the «SUITE» ribbon. The app shows the logo on a wooden plaque with the same ribbon.
- The prototype shows the mascot and floating colored hexagons with faces. The app shows four stones in the shape of the chosen figure.
- The prototype shows the hint «TOCA PARA JUGAR» and one button, «JUGAR». The app shows the figure selector and the language selector, and keeps «JUGAR» alone at the bottom. Since #678 the sound and the account are small icon buttons at the top right.
- The prototype chooses the figure in Ajustes, under «Figuras», «CATÁLOGO». The app chooses it on the home screen.

## Game selector map

- Both show the four worlds in the same order and with the same colors: Estación Línea, La Colmena, Pilópolis and Fuente Fusión, from the bottom.
- The prototype draws each world as a scene: a train, a beehive, colored towers and a fountain with 2048. The app draws each world as a stone in the shape of the figure.
- The sign of a world in the prototype holds the place and three stars. The sign in the app holds the game name and the place, and no stars.
- The prototype shows the total of stars and a settings button at the top. Since #678 both show the trophy of the achievements as a small icon button at the top right. The app shows the back icon button at the top left and the title «Mapa de mundos», and no star total and no settings button: its settings stay on the home screen.
- A tap on a world in the prototype opens a sheet with the place, the game, «Niveles 0 / 6» or «Tu mejor 0», «JUGAR» and «¿CÓMO JUGAR?». A tap in the app opens the game screen.
- Hexa Fit and Hexa Sort open a level selector of six levels in the prototype, with levels 2 to 6 locked. The app also opens a level selector (#173), with every level of the chosen figure shown as completed, open or locked.

## Game screens

- Each game opens with a tutorial in the prototype, «Cómo jugar» with «SIGUIENTE» and «Saltar», and then a short title card such as «¡Fusiona!». The app opens on the board, with no title card. Its tutorial opens only on request (#187): from the «Cómo jugar» button of each world of the map and from the pause sign.
- Closed by #678: both show the round yellow pause button at the top left, and the pause sign holds «CONTINUAR», «REINICIAR», «MAPA», «¿CÓMO JUGAR?» and the sound (#295). The app no longer shows the title of the game on the screen; the screen reader reads it with the score sign.
- Closed by #678: the wood score sign of both holds «Puntos» and «Mejor» on Hexa Lines and Hexa Merge. On Hexa Fit and Hexa Sort, which have no points (decision of #321), the sign of the app holds «Movimientos» and «Tiempo».
- Closed by #678: each game has its own scene in both: a desert sunset for Hexa Lines, a mint field with a beehive for Hexa Fit, a pink city for Hexa Sort and a pale blue sky for Hexa Merge. The app draws its own scenes after the prototype README, and the moving parts stand still with reduced motion.
- Closed by #678: both draw raised cells with a top sheen and a contact shade on a stone platform, in every figure. The prototype draws faces on some pieces; the app draws none.
- Closed by #678: undo, redo and rotate are icon buttons in both: undo and redo on the right of the bar, and the round rotate button of Hexa Fit over the bottom right corner of the board. Each one keeps its label from the text catalog for the screen reader.
- Hexa Lines: both boards have 61 cells, and both show a wood tray of three pieces below the board.
- Hexa Fit: the first level of the prototype has 7 cells and 3 pieces, with the counter «Nivel 1, 0 / 3 piezas» and a progress bar at the top. The first level of the app has 3 cells and 2 pieces, with «TIEMPO» and «MOVIMIENTOS».
- Hexa Sort: both boards have 19 cells. The prototype shows «Nivel 1, 0 / 2 metas» and a «SIGUIENTE» panel with three stacks. The app shows the board alone.
- Hexa Merge: both boards have 19 cells and start with two tiles of 2. The prototype shows the next tile, «NUEVA FICHA», and takes a swipe. The app takes a swipe too, and on the web the keyboard (#292). Since #678 it shows no ring of slide buttons, as the prototype, and gives each slide as an accessibility action of the board for a screen reader.

## Not compared

- The achievements screen. The prototype showed no achievements screen from its home screen, its map, its settings or its pause menu, so the app screen has nothing to compare with.
- The square and triangle boards. The figure catalog of the prototype was opened, but no game was played on another figure.
- Anything after the first view of a game: moves, the end of a game and the stars.
