// Turns a move of one game into the JSON data of a saved game and back (#530, classes.md
// decision 61). Each variant with a saved game has one codec next to its move mapper, so
// `LocalGameRepository` names no variant. The game registry of the composition root pairs them.
// The data is a part of the saved record: a change of its form raises the version of the record.
// Each codec holds the version of the record of its own game (#705). A change of a rule, of a
// draw or of the data of a move of one variant raises the version of its codec only, so the
// saved games of the other variants stay readable.
export interface MoveCodec<TMove> {
  // The version of the saved record of the game of this codec. A record of another version is
  // refused. Raise it when a saved game of this variant would replay to another board.
  readonly version: number;
  // The JSON data of `move`.
  toData(move: TMove): unknown;
  // The move that `data` names. Data that names no move throws a RangeError.
  toMove(data: unknown): TMove;
}
