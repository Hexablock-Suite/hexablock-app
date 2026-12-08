// The methods of `src/domain/` that return a stored value, as of issue #716.
// A stored-value reader is a method that is not private and has only `return this.<field>;` as its body.
// Rule R-domain-private-fields allows two places for such a method: the photo of a state and the
// answer of a use case. Each entry names its place and gives its reason.
// The place `other` marks a method that fits neither place. The team decides on it one by one.
// The gate `test/docs/domain-private-fields.test.ts` fails on a reader that has no entry here.
// The gate also fails on an entry that the code no longer has, so the list only shrinks.
// An entry is not a fault of an open issue, so this list is not part of `domain-baseline.ts`.

export type StoredReaderPlace = 'photo' | 'answer' | 'other';

export type StoredReaderEntry = { where: string; place: StoredReaderPlace; reason: string };

const entries = (
  owner: string,
  methods: readonly string[],
  place: StoredReaderPlace,
  reason: string,
): StoredReaderEntry[] => methods.map((method) => ({ where: `${owner}.${method}`, place, reason }));

const photo = (owner: string, methods: readonly string[]) =>
  entries(
    owner,
    methods,
    'photo',
    'The photo of a state is the memento: restore() takes its parts back, and the rules, the scoring and the mappers read the same photo (classes.md decision 34).',
  );

const answer = (owner: string, methods: readonly string[], reason: string) =>
  entries(owner, methods, 'answer', reason);

const other = (owner: string, methods: readonly string[], reason: string) =>
  entries(owner, methods, 'other', reason);

const goalReason =
  'ListAchievements passes the game id of a goal to a port to find the saved game.';
const factoryReason = 'The factory of the variant reads its settings to build the first state.';
const noDeliveryReason =
  'Rule R-no-delivery-call keeps deliverTo() out of layer 2, so a use case has no other way to put the value in its answer.';

export const storedValueReaders: readonly StoredReaderEntry[] = [
  ...photo('BoardSnapshot', ['boardCopy', 'scoreSoFar']),
  ...photo('FitSnapshot', ['piecePlacements', 'moveCount', 'view', 'lastFittedSpaces']),
  ...photo('LinesSnapshot', [
    'trayPieces',
    'currentStreak',
    'lastCombo',
    'lastPlacedCells',
    'lastClearedCells',
    'lastPlacedSpaces',
    'pieceSource',
    'view',
  ]),
  ...photo('MergeSnapshot', ['hasReachedTarget', 'mergedTiles', 'tileSource', 'lastSlide', 'view']),
  ...photo('SortSnapshot', [
    'trayStacks',
    'moveCount',
    'goalsReached',
    'goal',
    'clearedStackHeights',
    'cascadeSteps',
    'lastPlacedAt',
    'pieceSource',
    'view',
  ]),
  ...answer(
    'Resolution',
    ['wasAccepted', 'leadsTo', 'pointsOfTurn'],
    `The resolution is what a turn gives back, and ApplyMove copies its parts into its answer. ${noDeliveryReason}`,
  ),
  ...answer(
    'GameEngine',
    ['levelOfMatch'],
    `MoveResult puts the level of the match in the answer of a use case. ${noDeliveryReason}`,
  ),
  ...other('LevelsWon', ['gameId'], goalReason),
  ...other('EveryLevelWon', ['gameId'], goalReason),
  ...other('BestCountReached', ['gameId'], goalReason),
  ...other('TotalCountReached', ['gameId'], goalReason),
  ...other(
    'Piece',
    ['occupant'],
    'The rules, the level builder and the state mappers of Fit and Lines read the content of a piece.',
  ),
  ...other('GameEngine', ['currentPhase'], 'Only tests read the phase of the root today.'),
  ...other(
    'LevelDefinition',
    ['levelId'],
    'A use case or an adapter reads the id of a level to find it or to compare it.',
  ),
  ...other(
    'GameResult',
    ['levelOfPlay'],
    'SaveProgress reads the level of a result to find the played copy.',
  ),
  ...other(
    'ProgressRecord',
    ['scoreOfPlay'],
    'GameProgress reads the score of a record to decide whether the record keeps it.',
  ),
  ...other('FitLevel', ['trayPieces'], 'FitFactory reads the tray of a level to start a game.'),
  ...other(
    'PlaceFitPiece',
    ['pieceToPlace'],
    'The move names its piece. No code of src/ calls this method today.',
  ),
  ...other(
    'RemoveFitPiece',
    ['pieceToRemove'],
    'The move names its piece. No code of src/ calls this method today.',
  ),
  ...other(
    'RotateFitPiece',
    ['pieceToRotate'],
    'The move names its piece. No code of src/ calls this method today.',
  ),
  ...other('LinesSettings', ['boardSize'], factoryReason),
  ...other('MergeSettings', ['boardSize', 'targetTile', 'chanceOfFour'], factoryReason),
  ...other(
    'SortLevel',
    ['boardSize', 'goal'],
    'SortFactory reads the level to build the first state.',
  ),
  ...other('PlaceStack', ['cell'], 'SortState reads the cell of the move to place the stack.'),
];
