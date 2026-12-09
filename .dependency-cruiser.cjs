// Architecture gate. Inner layers never know outer layers.
const layer = (name) => `(?:^|/)src/${name}/`;
const framework =
  '(?:^|/)node_modules/(?:react|react-native|expo[^/]*|@expo/[^/]+)/|^(?:react|react-native|expo[^/]*|@expo/[^/]+)(?:/|$)';
// The root files of an area sit directly in src/<area>/, with no subfolder in
// between. The existing folder-scope rules match the subfolders only (issue #514).
const engineRootFile = '(?:^|/)src/domain/engine/[^/]+\\.ts$';
const applicationRootFile = '(?:^|/)src/application/[^/]+\\.ts$';
const progressLevelIdFile = '(?:^|/)src/domain/progress/level-id\\.ts$';
// The two groups of the adapters of layer 3 (issue #779). Presentation holds what a screen
// shows: the presenters, the state and move mappers, the slide ways of Merge, the screen
// layout of board/ and the typed texts of texts/. Data holds what the app stores or fetches:
// the repositories, the saved records and their JSON helpers, the move codecs, the section
// readers and the level format, the stores, the session and the HTTP side of api/. The group
// patterns are name classes, so a future adapter whose name follows one of them is in the
// group without an edit here. A future adapter whose name follows neither class does not
// escape: the classification gate `test/gates/adapters-boundary-gate.test.ts` reads these two
// patterns from the rules by their name and fails on any file of src/adapters/ that matches
// neither pattern nor a declared role of neither group. `delivered.ts` is the shared reader
// of delivered values, and the event bus family and `LevelGameFactories` are wiring that
// belongs to neither group; the gate holds the list of those roles.
const adaptersPresentation =
  '(?:^|/)src/adapters/(?:board/|texts/|(?:[^/]*-presenter|[^/]*-state-mapper|[^/]*-move-mapper|state-mapper|move-mapper|space-view|number-text|absent-collaborators|merge-slide-ways)\\.ts$)';
const adaptersData =
  '(?:^|/)src/adapters/(?:api/|(?:[^/]*-repository|[^/]*-codec|[^/]*-section-reader|[^/]*-store|local-pending-scores|saved-game-record|saved-json|session-manager|console-logger|level-fields|level-file-section)\\.ts$)';

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'domain-imports-only-domain',
      comment: 'Domain code imports only domain code: no outer layer, package or Node module.',
      severity: 'error',
      from: { path: layer('domain') },
      to: { pathNot: layer('domain') },
    },
    {
      name: 'domain-no-framework',
      comment: 'Domain code never imports React, React Native or Expo.',
      severity: 'error',
      from: { path: layer('domain') },
      to: { path: framework },
    },
    {
      name: 'engine-no-variants',
      comment: 'The generic engine never imports a concrete variant.',
      severity: 'error',
      from: { path: layer('domain/engine') },
      to: { path: layer('domain/variants') },
    },
    {
      name: 'shared-imports-only-shared',
      comment:
        'The shared leaves of the domain (src/domain/shared/) import no other folder of the domain (issue #420).',
      severity: 'error',
      from: { path: layer('domain/shared') },
      to: { path: layer('domain'), pathNot: layer('domain/shared') },
    },
    {
      name: 'progress-imports-only-shared',
      comment:
        'The progress and the levels (src/domain/progress/) import only the shared leaves of the domain (issue #420).',
      severity: 'error',
      from: { path: layer('domain/progress') },
      to: { path: layer('domain'), pathNot: '(?:^|/)src/domain/(?:shared|progress)/' },
    },
    {
      name: 'achievements-imports-only-shared-and-progress',
      comment:
        'The achievements (src/domain/achievements/) import only the shared leaves and the progress (issue #420).',
      severity: 'error',
      from: { path: layer('domain/achievements') },
      to: { path: layer('domain'), pathNot: '(?:^|/)src/domain/(?:shared|progress|achievements)/' },
    },
    {
      // A folder rule: dependency-cruiser joins the modules of each folder and finds the cycles
      // between folders. A cycle between two folders needs no cycle between two modules.
      name: 'engine-folders-no-cycle',
      comment:
        'The subfolders of src/domain/engine/ form no cycle between folders (issue #499); which subfolder imports which is what the rules engine-row-<subfolder> check (issue #514).',
      severity: 'error',
      scope: 'folder',
      from: { path: '(?:^|/)src/domain/engine/[^/]+$' },
      to: { path: '(?:^|/)src/domain/engine/[^/]+$', circular: true },
    },
    {
      name: 'variants-isolated',
      comment: 'A variant never imports another variant.',
      severity: 'error',
      from: { path: '(?:^|/)src/domain/variants/([^/]+)/' },
      to: { path: layer('domain/variants'), pathNot: '(?:^|/)src/domain/variants/$1/' },
    },
    {
      name: 'sort-and-merge-no-cell-piece',
      comment:
        'Hexa Sort and Hexa Merge bind their own TPiece (ColorStack, NewTile): they never import the cell-made Piece or the shape Composite of the engine.',
      severity: 'error',
      from: { path: '(?:^|/)src/domain/variants/hexa-(?:sort|merge)/' },
      to: { path: '(?:^|/)src/domain/engine/(?:board/piece|geometry/shape-node)\\.ts$' },
    },
    {
      name: 'application-imports-only-domain',
      comment: 'Application code imports only domain and application code.',
      severity: 'error',
      from: { path: layer('application') },
      to: { pathNot: '(?:^|/)src/(?:domain|application)/' },
    },
    {
      name: 'application-no-variants',
      comment: 'Application code never imports a concrete variant: the use cases stay generic.',
      severity: 'error',
      from: { path: layer('application') },
      to: { path: layer('domain/variants') },
    },
    {
      // A folder rule, as engine-folders-no-cycle: a cycle between two folders needs no cycle
      // between two modules.
      name: 'application-folders-no-cycle',
      comment:
        'The folders of src/application/ form no cycle between folders (issue #500); which folder imports which is what the rules application-row-<folder> check (issue #514).',
      severity: 'error',
      scope: 'folder',
      from: { path: '(?:^|/)src/application/[^/]+$' },
      to: { path: '(?:^|/)src/application/[^/]+$', circular: true },
    },
    {
      name: 'board-layouts-no-variants',
      comment:
        'The board layouts of layer 3 (src/adapters/board/) serve every variant, so they import no variant (issue #409).',
      severity: 'error',
      from: { path: layer('adapters/board') },
      to: { path: layer('domain/variants') },
    },
    {
      name: 'ui-no-variants',
      comment:
        'The move controls send a plain intent, and a move mapper of layer 3 builds the domain move: no file of src/infrastructure/ui/ imports a variant (issue #405).',
      severity: 'error',
      from: { path: layer('infrastructure/ui') },
      to: { path: layer('domain/variants') },
    },
    {
      name: 'achievement-listener-no-variants',
      comment:
        'Each event of a variant records its own count through CountsForAchievements, so the achievement listener of layer 3 imports no variant (issue #406).',
      severity: 'error',
      from: { path: '(?:^|/)src/adapters/achievement-counter-listener\\.ts$' },
      to: { path: layer('domain/variants') },
    },
    {
      name: 'level-game-factories-no-variants',
      comment:
        'Each variant folder holds its own level function, so LevelGameFactories of layer 3 imports no variant (issue #407).',
      severity: 'error',
      from: { path: '(?:^|/)src/adapters/level-game-factories\\.ts$' },
      to: { path: layer('domain/variants') },
    },
    {
      name: 'adapters-imports-only-inner-layers',
      comment:
        'Adapter code imports only domain, application and adapter code: no driver, package or Node module.',
      severity: 'error',
      from: { path: layer('adapters') },
      to: { pathNot: '(?:^|/)src/(?:domain|application|adapters)/' },
    },
    {
      name: 'adapters-presentation-no-data',
      comment:
        'A presentation adapter imports no data adapter (issue #779). What a screen shows reads no store, record, codec or HTTP side: a value of a game or of the progress reaches a presenter through a use case of layer 2, and layer 4 wires both sides.',
      severity: 'error',
      from: { path: adaptersPresentation },
      to: { path: adaptersData },
    },
    {
      name: 'adapters-data-no-presentation',
      comment:
        'A data adapter imports no presentation adapter (issue #779). What the app stores or fetches reads no presenter, mapper, screen layout or text: a stored slide names only the structural way of its codec, and layer 4 wires both sides.',
      severity: 'error',
      from: { path: adaptersData },
      to: { path: adaptersPresentation },
    },
    {
      name: 'app-no-application',
      comment:
        'A route reaches a use case through a presenter hook, so no file of app/ imports src/application/ (issue #327).',
      severity: 'error',
      from: { path: '^app/' },
      to: { path: layer('application') },
    },
    {
      name: 'only-provider-imports-root',
      comment:
        'Only the provider of the root imports the composition root. A hook or a route reads the closed interface ScreenServices (issue #411).',
      severity: 'error',
      from: { pathNot: '(?:^|/)src/infrastructure/root-provider\\.tsx$' },
      to: { path: '(?:^|/)src/infrastructure/composition-root\\.ts$' },
    },
    {
      // A reachability rule, not the orphan rule of dependency-cruiser. Its "from: { orphan: true }"
      // finds only a module with no importer AND no import, so it misses a module that imports its
      // interface but has no importer, as NullGameEventPublisher did (issue #412).
      name: 'no-orphans',
      comment:
        'Every module of src/ and app/ is reachable from a route of app/. A module that no route reaches is dead code (issue #433).',
      severity: 'error',
      // Expo Router loads each file of app/ by its path, so the routes are the entry points.
      // app/ holds routes only, so a new route needs no edit here.
      from: { path: '^app/' },
      to: {
        path: '^(?:src|app)/',
        pathNot: [
          // A route has no importer: the router loads it.
          '^app/',
          // The compiler loads an ambient declaration file through tsconfig, not through an import.
          '\\.d\\.ts$',
        ],
        reachable: false,
      },
    },
    // One rule per row of the folder READMEs of src/domain/engine/ and
    // src/application/ (issue #514). Each rule checks the "May import" columns
    // of its row: a subfolder imports only the folders that its row names, and
    // an engine row also the rest of src/domain/ that its row names. The root
    // rows are the file rules engine-row-root and application-row-root: the
    // root files of the area import no folder of the area. pnpm arch runs them.
    {
      name: 'engine-row-turn',
      comment:
        'The turn/ row of src/domain/engine/README.md: turn/ imports only board/, events/, history/ and random/ of the engine, the root files of src/domain/engine/, the leaves of src/domain/shared/ and the LevelId of src/domain/progress/ (issue #514).',
      severity: 'error',
      from: { path: layer('domain/engine/turn') },
      to: {
        path: layer('domain'),
        pathNot: [
          layer('domain/engine/turn'),
          layer('domain/engine/board'),
          layer('domain/engine/events'),
          layer('domain/engine/history'),
          layer('domain/engine/random'),
          engineRootFile,
          layer('domain/shared'),
          progressLevelIdFile,
        ],
      },
    },
    {
      name: 'engine-row-board',
      comment:
        'The board/ row of src/domain/engine/README.md: board/ imports only geometry/ and events/ of the engine, the root files of src/domain/engine/ and the leaves of src/domain/shared/ (issue #514).',
      severity: 'error',
      from: { path: layer('domain/engine/board') },
      to: {
        path: layer('domain'),
        pathNot: [
          layer('domain/engine/board'),
          layer('domain/engine/geometry'),
          layer('domain/engine/events'),
          engineRootFile,
          layer('domain/shared'),
        ],
      },
    },
    {
      name: 'engine-row-geometry',
      comment:
        'The geometry/ row of src/domain/engine/README.md: geometry/ imports no subfolder of the engine, only the root files of src/domain/engine/ and the leaves of src/domain/shared/ (issue #514).',
      severity: 'error',
      from: { path: layer('domain/engine/geometry') },
      to: {
        path: layer('domain'),
        pathNot: [layer('domain/engine/geometry'), engineRootFile, layer('domain/shared')],
      },
    },
    {
      name: 'engine-row-history',
      comment:
        'The history/ row of src/domain/engine/README.md: history/ imports no subfolder of the engine and nothing of the rest of src/domain/, only the root files of src/domain/engine/ (issue #514).',
      severity: 'error',
      from: { path: layer('domain/engine/history') },
      to: {
        path: layer('domain'),
        pathNot: [layer('domain/engine/history'), engineRootFile],
      },
    },
    {
      name: 'engine-row-events',
      comment:
        'The events/ row of src/domain/engine/README.md: events/ imports no subfolder of the engine, only the root files of src/domain/engine/ and the leaves of src/domain/shared/ (issue #514).',
      severity: 'error',
      from: { path: layer('domain/engine/events') },
      to: {
        path: layer('domain'),
        pathNot: [layer('domain/engine/events'), engineRootFile, layer('domain/shared')],
      },
    },
    {
      name: 'engine-row-factory',
      comment:
        'The factory/ row of src/domain/engine/README.md: factory/ imports only turn/, board/, history/ and random/ of the engine, the root files of src/domain/engine/, the leaves of src/domain/shared/ and all of src/domain/progress/ (the row notes that those imports are types; this rule does not enforce that qualifier) (issue #514).',
      severity: 'error',
      from: { path: layer('domain/engine/factory') },
      to: {
        path: layer('domain'),
        pathNot: [
          layer('domain/engine/factory'),
          layer('domain/engine/turn'),
          layer('domain/engine/board'),
          layer('domain/engine/history'),
          layer('domain/engine/random'),
          engineRootFile,
          layer('domain/shared'),
          layer('domain/progress'),
        ],
      },
    },
    {
      name: 'engine-row-random',
      comment:
        'The random/ row of src/domain/engine/README.md: random/ imports no subfolder of the engine, only the root files of src/domain/engine/ and the leaves of src/domain/shared/ (issue #514).',
      severity: 'error',
      from: { path: layer('domain/engine/random') },
      to: {
        path: layer('domain'),
        pathNot: [layer('domain/engine/random'), engineRootFile, layer('domain/shared')],
      },
    },
    {
      name: 'engine-row-root',
      comment:
        'The Root row of src/domain/engine/README.md: the root files of src/domain/engine/ import no subfolder of the engine, and of the rest of src/domain/ only the leaves of src/domain/shared/ (issue #514).',
      severity: 'error',
      from: { path: engineRootFile },
      to: {
        path: layer('domain'),
        pathNot: [engineRootFile, layer('domain/shared')],
      },
    },
    {
      name: 'application-row-game',
      comment:
        'The game/ row of src/application/README.md: game/ imports only ports/, levels/ and progress/ of src/application/ and its root files (issue #514).',
      severity: 'error',
      from: { path: layer('application/game') },
      to: {
        path: layer('application'),
        pathNot: [
          layer('application/game'),
          layer('application/ports'),
          layer('application/levels'),
          layer('application/progress'),
          applicationRootFile,
        ],
      },
    },
    {
      name: 'application-row-progress',
      comment:
        'The progress/ row of src/application/README.md: progress/ imports only ports/ of src/application/ and its root files (issue #514).',
      severity: 'error',
      from: { path: layer('application/progress') },
      to: {
        path: layer('application'),
        pathNot: [layer('application/progress'), layer('application/ports'), applicationRootFile],
      },
    },
    {
      name: 'application-row-account',
      comment:
        'The account/ row of src/application/README.md: account/ imports only ports/ and progress/ of src/application/ and its root files (issue #514).',
      severity: 'error',
      from: { path: layer('application/account') },
      to: {
        path: layer('application'),
        pathNot: [
          layer('application/account'),
          layer('application/ports'),
          layer('application/progress'),
          applicationRootFile,
        ],
      },
    },
    {
      name: 'application-row-leaderboard',
      comment:
        'The leaderboard/ row of src/application/README.md: leaderboard/ imports only ports/ of src/application/ and its root files (issue #514).',
      severity: 'error',
      from: { path: layer('application/leaderboard') },
      to: {
        path: layer('application'),
        pathNot: [
          layer('application/leaderboard'),
          layer('application/ports'),
          applicationRootFile,
        ],
      },
    },
    {
      name: 'application-row-levels',
      comment:
        'The levels/ row of src/application/README.md: levels/ imports only ports/ of src/application/ and its root files (issue #514).',
      severity: 'error',
      from: { path: layer('application/levels') },
      to: {
        path: layer('application'),
        pathNot: [layer('application/levels'), layer('application/ports'), applicationRootFile],
      },
    },
    {
      name: 'application-row-settings',
      comment:
        'The settings/ row of src/application/README.md: settings/ imports only ports/ of src/application/ and its root files (issue #514).',
      severity: 'error',
      from: { path: layer('application/settings') },
      to: {
        path: layer('application'),
        pathNot: [layer('application/settings'), layer('application/ports'), applicationRootFile],
      },
    },
    {
      name: 'application-row-achievements',
      comment:
        'The achievements/ row of src/application/README.md: achievements/ imports only ports/ of src/application/ and its root files (issue #514).',
      severity: 'error',
      from: { path: layer('application/achievements') },
      to: {
        path: layer('application'),
        pathNot: [
          layer('application/achievements'),
          layer('application/ports'),
          applicationRootFile,
        ],
      },
    },
    {
      name: 'application-row-ports',
      comment:
        'The ports/ row of src/application/README.md: ports/ imports no folder of src/application/, only its root files (issue #514).',
      severity: 'error',
      from: { path: layer('application/ports') },
      to: {
        path: layer('application'),
        pathNot: [layer('application/ports'), applicationRootFile],
      },
    },
    {
      name: 'application-row-aspects',
      comment:
        'The aspects/ row of src/application/README.md: aspects/ imports only ports/ of src/application/ and its root files (issue #514).',
      severity: 'error',
      from: { path: layer('application/aspects') },
      to: {
        path: layer('application'),
        pathNot: [layer('application/aspects'), layer('application/ports'), applicationRootFile],
      },
    },
    {
      name: 'application-row-root',
      comment:
        'The Root row of src/application/README.md: the root files of src/application/ import no folder of src/application/ (issue #514).',
      severity: 'error',
      from: { path: applicationRootFile },
      to: { path: '(?:^|/)src/application/[^/]+/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
  },
};
