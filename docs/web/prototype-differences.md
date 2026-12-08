# The app and the team prototype

This list compares the web export of the app with the team prototype, https://prototipo-hexablock.vercel.app/ (#287). Only the design tokens of #169 and the achievement list of #188 came from the prototype. Both were opened on 2026-11-22 in the same headless Chromium, at 430 × 932 and at 1280 × 800. The app screens are the screenshots of [README.md](README.md). Each item is a difference that the two screens showed. The list says nothing about which side is right: the team decides that.

Since #679 the app follows the prototype on the home screen, the map, the zone sign, the level selector, the pause sign, the tutorial and the result sign, on top of the game look of #678. The items below say what #679 changed and what still differs, from the code of the branch of #679; no screenshot of this page was taken again.

## Every screen

- At the desktop width the prototype shows one column 440 px wide in the middle, with a slate-blue band on each side. The app fills the window with its scenery and keeps its content in a centered column of at most 560 points.
- Closed by #678: both draw every text in Young Serif with lining figures. The app bundles the font (`assets/fonts/`, `docs/ASSETS.md`). The prototype also draws a dark outline on its titles; the app does not.
- Both show Hexi, the mascot, on the home screen and on each game screen since #679. The app draws it with its own geometry, not with the SVG of the prototype.
- Both cover the change of a large screen with the curtain of hexagons since #295: from home to the map, from a zone sign to Hexa Lines or Hexa Merge and from a level tile to its level. A second press during the curtain does not navigate again, and with reduced motion on the curtain is a cut. The app also fades each screen in.
- Both open a settings sign, «Ajustes», from the gear at the top right since #679. The app sign holds the sound as one round icon button (the speaker, or the crossed speaker when muted), the language and the figure. It has no separate music switch and no list of tutorials: the tutorial of a game opens from its zone sign and from the pause sign.

## Home

- Both show the logo as outlined sun-yellow letters with the «SUITE» ribbon, Hexi, the hint «TOCA PARA JUGAR» and one button, «JUGAR», since #679.
- The falling pieces of the app take the shape of the chosen figure and have no faces. With reduced motion on, neither shows them.
- Both choose the figure in Ajustes since #679. The app also shows the account at the top right, beside the gear, which the prototype home does not show.

## Game selector map

- Both show the four worlds in the same order and with the same colors: Estación Línea, La Colmena, Pilópolis and Fuente Fusión, from the bottom.
- Both draw each world as an animated scene since #679: a train, a beehive, colored towers and a fountain with 2048, with clouds, birds and a cart on the path.
- The sign of a world in the prototype holds the place and three stars. The app has no rule for the stars of a zone, so the sign of a game with levels holds the sum of the kept stars of its levels as one star and a number, and a game with no levels shows its best score. Under the place, the app sign also shows the name of the game as a smaller subtitle (Hexa Lines, Hexa Fit, Hexa Sort, Hexa Merge), from the text catalog; the prototype sign has none.
- Both show the total of stars at the top left and the settings at the top right since #679. The app also shows a back button at the top left, as every screen below the home screen, and since #678 the trophy of the achievements at the top right.
- A tap on a world opens the zone sign in both since #679, with the place, the game, «Niveles N / M» or «Tu mejor N», «JUGAR» and «¿CÓMO JUGAR?». The app sign also offers the global leaderboard of the game (#47).
- Hexa Fit and Hexa Sort open a level selector of six levels in the prototype, with levels 2 to 6 locked. The app also opens a level selector (#173), with every level of the chosen figure shown as completed, open or locked.

## Game screens

- Each game opens with a tutorial in the prototype, «Cómo jugar» with «SIGUIENTE» and «Saltar», and then a short title card such as «¡Fusiona!». Since #295 the app shows the same title card when a game starts, after the question about a saved game: the verb and the line in capitals on the color of the world, for 1.1 s or until a touch. The line of Hexa Lines says «Llena líneas en cada eje», because the square figure has no three axes. The tutorial of the app opens only on request (#187): from the «Cómo jugar» button of each world of the map and from the pause sign.
- Closed by #678: both show the round yellow pause button at the top left, and the pause sign holds «CONTINUAR», «REINICIAR», «MAPA», «¿CÓMO JUGAR?» and the sound (#295). The app no longer shows the title of the game on the screen; the screen reader reads it with the score sign.
- Since #679 the pause sign of the app is the wood sign with the arched title, and its sound is one round icon button. The prototype shows a switch for the sound and another for the music. The sign keeps the measures of the prototype: at most 360 points wide, one column of buttons of one width, at least 200 points wide and 52 high, with 22-point capitals, 4 points apart over their lips.
- Both show Hexi at the bottom left of the game screen, over the tray, since #679. In the app its mood follows the move: a combo, a clear, a large piece and a board with few free spaces each change its face.
- Closed by #678: the wood score sign of both holds «Puntos» and «Mejor» on Hexa Lines and Hexa Merge. On Hexa Fit and Hexa Sort, which have no points (decision of #321), the sign of the app holds «Movimientos» and «Tiempo».
- Closed by #678: each game has its own scene in both: a desert sunset for Hexa Lines, a mint field with a beehive for Hexa Fit, a pink city for Hexa Sort and a pale blue sky for Hexa Merge. The app draws its own scenes after the prototype README, and the moving parts stand still with reduced motion.
- Closed by #678: both draw raised cells with a top sheen and a contact shade on a stone platform, in every figure. The prototype draws faces on some pieces; the app draws none.
- Closed by #678: undo, redo and rotate are icon buttons in both: undo and redo on the right of the bar, and the round rotate button of Hexa Fit over the bottom right corner of the board. Each one keeps its label from the text catalog for the screen reader.
- Hexa Lines: both boards have 61 cells, and both show a wood tray of three pieces below the board.
- Hexa Fit: the first level of the prototype has 7 cells and 3 pieces, with the counter «Nivel 1, 0 / 3 piezas» and a progress bar at the top. The first level of the app has 3 cells and 2 pieces, with «TIEMPO» and «MOVIMIENTOS».
- Hexa Sort: both boards have 19 cells. The prototype shows «Nivel 1, 0 / 2 metas» and a «SIGUIENTE» panel with three stacks. The app shows the board alone.
- Hexa Merge: the board of the prototype has 19 cells and the board of the app has 37, and both start with two tiles of 2. The prototype shows the next tile, «NUEVA FICHA», and takes a swipe. The app takes a swipe too, and on the web the keyboard (#292). Since #678 it shows no ring of slide buttons, as the prototype, and gives each slide as an accessibility action of the board for a screen reader.

## Not compared

- The achievements screen. The prototype showed no achievements screen from its home screen, its map, its settings or its pause menu, so the app screen has nothing to compare with.
- The square and triangle boards. The figure catalog of the prototype was opened, but no game was played on another figure.
- Anything after the first view of a game: moves, the end of a game and the stars. Since #679 the result sign of the app follows the result sign of the prototype in the code (posts with pennants, the arched title, the stars that pop, the score that counts up and the ribbon «Tu mejor N»); the ribbon «¡Nuevo récord!» waits for #294. The app sign is smaller than the prototype sign, after the review on an iPhone: at most 320 points wide, a title of 28 points, stars of 36, 44 and 36, a score of 56 points, and the small buttons of the prototype (44 points high, 16-point capitals, at least 170 wide) beside Hexi.
