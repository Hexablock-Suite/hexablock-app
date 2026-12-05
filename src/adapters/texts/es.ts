// The Spanish texts of the app (APP-FR-11). Each key names one visible text.
// `en.ts` holds the same keys. `text-catalog.ts` joins both languages.
// The texts of one game live under `game.<id>.<part>`, where `<id>` is the text
// of its `GameId`: the game selector finds the names of each registered game there (#169).
// The texts of the game screen live under `play.<part>`, so no key of the game screen
// looks like the key of a game (#170). The texts of the move controls of one variant
// live under `play.<variant>.<part>`, such as `play.fit.rotate` (#175).
// The name of each board figure lives under `figure.<id>`, where `<id>` is the text
// of its `TopologyId` (#171).
// The texts of the achievements screen live under `achievements.<part>`, and the name of each
// achievement lives under `achievement.<id>`, where `<id>` is the id that the composition root
// gives to the achievement (#188).
// The texts of the level selector live under `levels.<part>`, and the text of each status
// of a level under `levels.status.<status>` (#173). The section of the unavailable levels has
// its title and its status text there too (#307).
// The texts of the victory screen and of the defeat screen live under `result.<part>` (#180).
// The texts of the account screen live under `account.<part>`, and the text of each failure of
// a sign-up or a sign-in under `account.error.<code>` (#45).
// The texts of the leaderboard screen live under `leaderboard.<part>` (#47).
// The name of each language lives under `language.<id>`, written in that language in both files,
// so a player finds it in any language (#163).
// The texts of the how-to-play tutorial live under `tutorial.<part>`, and the steps of the tutorial
// of one game under `tutorial.<id>.step.<n>`, from 1 on, where `<id>` is the text of its `GameId`
// (#187). The map finds the steps of each game there, so a new step is one new key.
export const es = {
  'home.title': 'HexaBlock Suite',
  'home.brand': 'HexaBlock',
  'home.suite': 'Suite',
  'home.play': 'Jugar',
  'home.achievements': 'Logros',
  'home.account': 'Cuenta',
  'home.figure': 'Figura del tablero',
  'home.language': 'Idioma',
  'home.sound': 'Sonido',
  'sound.on': 'Activado',
  'sound.muted': 'Silenciado',
  'language.es': 'Español',
  'language.en': 'English',
  'figure.hex': 'Hexágono',
  'figure.square': 'Cuadrado',
  'figure.triangle': 'Triángulo',
  'map.title': 'Mapa de mundos',
  'map.back': 'Atrás',
  'map.highScore': 'Récord',
  'play.back': 'Mapa',
  'play.board': 'Tablero',
  'play.score': 'Puntos',
  'play.best': 'Mejor',
  'play.starting': 'Preparando el tablero',
  'play.outcome.playing': 'En juego',
  'play.outcome.victory': '¡Victoria!',
  'play.outcome.game-over': 'Fin del juego',
  'play.error.move-rejected': 'Esa jugada no se puede hacer',
  'play.error': 'No se pudo jugar. Vuelve al mapa y abre el juego otra vez.',
  'play.time': 'Tiempo',
  'play.undo': 'Deshacer',
  'play.redo': 'Rehacer',
  'play.error.nothing-to-undo': 'No hay jugada para deshacer',
  'play.error.nothing-to-redo': 'No hay jugada para rehacer',
  'play.error.level-locked': 'Ese nivel está bloqueado. Gana el nivel anterior para abrirlo.',
  'play.saved.question': '¿Continuar la partida guardada?',
  'play.saved.continue': 'Continuar',
  'play.saved.new-game': 'Partida nueva',
  'play.pause': 'Pausa',
  'play.paused.title': 'Juego en pausa',
  'play.paused.resume': 'Seguir',
  'play.paused.restart': 'Reiniciar',
  'result.victory': '¡Ganaste!',
  'result.defeat': 'Fin de la partida',
  'result.score': 'Puntuación final',
  'result.next-level': 'Siguiente nivel',
  'result.new-game': 'Nueva partida',
  'result.retry': 'Reintentar',
  'result.back': 'Volver al mapa',
  'result.error.save': 'No se pudo guardar el resultado.',
  'result.error': 'No se pudo cerrar la partida. Vuelve al mapa.',
  'result.session-expired':
    'Tu sesión venció. Inicia sesión para guardar tu progreso en el servidor.',
  'result.sign-in': 'Iniciar sesión',
  'play.fit.moves': 'Movimientos',
  'play.fit.tray': 'Bandeja de piezas',
  'play.fit.piece': 'Pieza',
  'play.fit.rotate': 'Girar',
  'play.fit.hint.pick': 'Elige una pieza. Elige una pieza puesta para quitarla.',
  'play.fit.hint.place': 'Elige una casilla libre: el punto de la pieza va ahí.',
  'play.fit.hint.done': 'Todas las piezas están en la figura.',
  'play.lines.tray': 'Bandeja de Lines',
  'play.lines.piece': 'Pieza',
  'play.lines.hint.pick': 'Elige una pieza de la bandeja.',
  'play.lines.hint.place': 'Elige un lugar del tablero para la pieza elegida.',
  'play.lines.combo.double': '¡Doble!',
  'play.lines.combo.triple': '¡Triple!',
  'play.lines.combo.incredible': '¡Increíble!',
  'play.sort.tray': 'Bandeja de pilas',
  'play.sort.stack': 'Pila',
  'play.sort.goals': 'Metas',
  'play.sort.hint.pick': 'Elige una pila de la bandeja.',
  'play.sort.hint.place': 'Elige una casilla libre para colocar la pila.',
  'play.sort.hint.empty': 'No quedan pilas por colocar.',
  'play.merge.slide.east': 'Deslizar al este',
  'play.merge.slide.north-east': 'Deslizar al noreste',
  'play.merge.slide.north': 'Deslizar al norte',
  'play.merge.slide.north-west': 'Deslizar al noroeste',
  'play.merge.slide.west': 'Deslizar al oeste',
  'play.merge.slide.south-west': 'Deslizar al suroeste',
  'play.merge.slide.south': 'Deslizar al sur',
  'play.merge.slide.south-east': 'Deslizar al sureste',
  'play.merge.target.title': '¡Lo lograste!',
  'play.merge.target.body': 'Formaste la ficha objetivo. Sigue jugando para sumar más puntos.',
  'play.merge.target.continue': 'Seguir jugando',
  'tutorial.title': 'Cómo jugar',
  'tutorial.next': 'Siguiente',
  'tutorial.skip': 'Saltar',
  'tutorial.done': '¡A jugar!',
  'tutorial.hexa-lines.step.1':
    'Arrastra una pieza de la bandeja al tablero, o elige una pieza y después una casilla libre.',
  'tutorial.hexa-lines.step.2':
    'Llena una línea entera, en cualquier dirección, para borrarla y sumar puntos.',
  'tutorial.hexa-lines.step.3':
    'Borra varias líneas con una sola pieza para hacer un combo y sumar más puntos.',
  'tutorial.hexa-lines.step.4':
    'El juego termina cuando ninguna pieza de la bandeja cabe en el tablero.',
  'tutorial.hexa-fit.step.1': 'Cubre toda la figura con las piezas del nivel.',
  'tutorial.hexa-fit.step.2':
    'Elige una pieza y después una casilla libre: el punto de la pieza va ahí. «Girar» la rota.',
  'tutorial.hexa-fit.step.3':
    'Elige una pieza puesta para quitarla. Deshacer y rehacer recorren tus movimientos.',
  'tutorial.hexa-fit.step.4':
    'Termina con pocos movimientos y en poco tiempo para ganar más estrellas.',
  'tutorial.hexa-sort.step.1': 'Elige una pila de la bandeja y colócala en una casilla libre.',
  'tutorial.hexa-sort.step.2':
    'Las fichas de arriba de un color saltan a la pila vecina con más fichas de ese color, una y otra vez.',
  'tutorial.hexa-sort.step.3':
    'Diez o más fichas de un color arriba vacían toda la pila y cuentan como una meta.',
  'tutorial.hexa-sort.step.4':
    'Cumple las metas del nivel para ganar. El juego termina si el tablero se llena o se acaban las pilas.',
  'tutorial.hexa-merge.step.1': 'Elige una dirección: todas las fichas se deslizan hacia allá.',
  'tutorial.hexa-merge.step.2':
    'Dos fichas con el mismo número que chocan se funden en una con el doble de valor.',
  'tutorial.hexa-merge.step.3':
    'Tras cada deslizamiento que mueve una ficha aparece una ficha nueva de 2 o de 4.',
  'tutorial.hexa-merge.step.4':
    'Forma la ficha objetivo y sigue jugando para sumar más. El juego termina cuando ningún deslizamiento cambia el tablero.',
  'game.hexa-lines.name': 'Hexa Lines',
  'game.hexa-lines.place': 'Estación Línea',
  'game.hexa-fit.name': 'Hexa Fit',
  'game.hexa-fit.place': 'La Colmena',
  'game.hexa-sort.name': 'Hexa Sort',
  'game.hexa-sort.place': 'Pilópolis',
  'game.hexa-merge.name': 'Hexa Merge',
  'game.hexa-merge.place': 'Fuente Fusión',
  'achievements.title': 'Logros',
  'achievements.back': 'Atrás',
  'achievements.loading': 'Cargando los logros',
  'achievements.error': 'No se pudieron leer los logros. Vuelve atrás y ábrelos otra vez.',
  'achievements.in-progress': 'En progreso',
  'achievements.completed': 'Completados',
  'achievements.none-in-progress': 'Completaste todos los logros.',
  'achievements.none-completed': 'Aún no completas ningún logro.',
  'levels.title': 'Niveles',
  'levels.back': 'Mapa',
  'levels.loading': 'Cargando los niveles',
  'levels.error': 'No se pudieron leer los niveles. Vuelve al mapa y ábrelos otra vez.',
  'levels.none': 'Aún no hay niveles para esta figura.',
  'levels.level': 'Nivel',
  'levels.stars': 'Estrellas',
  'levels.status.completed': 'Completado',
  'levels.status.open': 'Abierto',
  'levels.status.locked': 'Bloqueado',
  'levels.status.unavailable': 'No disponible',
  'levels.unavailable': 'Niveles no disponibles',
  'account.title': 'Cuenta',
  'account.back': 'Atrás',
  'account.username': 'Nombre de usuario',
  'account.password': 'Contraseña',
  'account.sign-up': 'Crear cuenta',
  'account.sign-in': 'Iniciar sesión',
  'account.busy': 'Conectando con el servidor',
  'account.signed-in': 'Sesión iniciada como',
  'account.signed-in.unnamed': 'Sesión iniciada',
  'account.sign-out': 'Cerrar sesión',
  'account.error.username-taken': 'Ese nombre de usuario ya existe. Elige otro.',
  'account.error.wrong-credentials': 'El nombre de usuario o la contraseña no son correctos.',
  'account.error.invalid-credentials':
    'El servidor no aceptó ese usuario o contraseña. Prueba un usuario solo con letras y números, y una contraseña larga.',
  'account.error.backend-unreachable':
    'El servidor no responde. Revisa la conexión e inténtalo otra vez.',
  'account.error.too-many-attempts': 'Demasiados intentos. Espera un minuto e inténtalo otra vez.',
  'account.error.sign-in-after-sign-up-failed':
    'Tu cuenta se creó, pero no se pudo iniciar sesión. Inicia sesión.',
  'account.error.session-expired': 'Tu sesión venció. Inicia sesión otra vez.',
  'account.error': 'No se pudo completar. Inténtalo otra vez.',
  'leaderboard.open': 'Clasificación',
  'leaderboard.title': 'Clasificación global',
  'leaderboard.level': 'Clasificación del nivel',
  'leaderboard.back': 'Atrás',
  'leaderboard.loading': 'Cargando la clasificación',
  'leaderboard.none': 'Aún nadie tiene un resultado en esta clasificación.',
  'leaderboard.points': 'puntos',
  'leaderboard.stars': 'estrellas',
  'leaderboard.levels': 'niveles',
  'leaderboard.moves': 'movimientos',
  'leaderboard.sign-in-needed': 'Inicia sesión para ver la clasificación.',
  'leaderboard.sign-in': 'Iniciar sesión',
  'leaderboard.no-board': 'Este nivel aún no tiene clasificación.',
  'leaderboard.unreachable':
    'El servidor no responde. Revisa la conexión y abre la clasificación otra vez.',
  'leaderboard.error': 'No se pudo leer la clasificación. Vuelve atrás y ábrela otra vez.',
  'achievement.lines-combo': 'Completa 3 líneas a la vez',
  'achievement.merge-256': 'Llega a 256 en Hexa Merge',
  'achievement.merge-2048': 'Llega a 2048 en Hexa Merge',
  'achievement.fit-3': 'Gana 3 niveles de Hexa Fit',
  'achievement.sort-3': 'Gana 3 niveles de Hexa Sort',
  'achievement.fit-all': 'Gana todos los niveles de Hexa Fit',
  'achievement.sort-goals': 'Cumple 10 metas en Hexa Sort',
  'play.saved.unread': 'No se pudo leer la partida guardada',
  'play.saved.retry': 'Intentar otra vez',
} as const;
