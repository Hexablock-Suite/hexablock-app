// Turns a move of one game into the JSON data of a saved game and back (#530, classes.md
// decision 61). Each variant with a saved game has one codec next to its move mapper, so
// `LocalGameRepository` names no variant. The game registry of the composition root pairs them.
// The data is a part of the saved record: a change of its form raises the version of the record.
export interface MoveCodec<TMove> {
  // The JSON data of `move`.
  toData(move: TMove): unknown;
  // The move that `data` names. Data that names no move throws a RangeError.
  toMove(data: unknown): TMove;
}
