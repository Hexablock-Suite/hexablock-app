import type { BoardState } from '../../domain/engine/board/board-state';
import type { Cloneable } from '../../domain/engine/cloneable';
import { Outcome } from '../../domain/engine/events/outcome';
import type { LevelId } from '../../domain/progress/level-id';
import type { GameRepository } from '../ports/game-repository';
import type { ProgressRepository } from '../ports/progress-repository';
import type { RecordedLevel, SavedGame } from '../ports/saved-game';
import { caughtError, FailureCode, Result } from '../result';
import type { SavedProgress } from '../progress/save-progress';
import {
  removeAfterSave,
  removeOwnRecord,
  type KeptAnswer,
  type SavedEnd,
  type SavedGameKeeper,
  type SavedGameNotes,
} from './saved-game-keeper';

// The application service of the saved game of one game with levels on one board figure
// (SAV-09 and SAV-14, #531, classes.md decision 61). The record holds how the level in progress
// was played, with its copy and its time. A level has no pending high score, so no step touches
// the progress.
// One record holds one level. The first accepted action of another level writes over it, and a
// start of a level writes nothing, so only looking at a level changes nothing.
// An end removes only the record of the game that ended. Each step runs in a turn of the
// `SavedGame` port, so the writes of a record keep the order of the actions.
// This class holds the rule of the removal (#627): the port tells whether the running game wrote a
// record and which level it names, and the steps here pick the record that goes.
export class SavedLevelGame<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
> implements SavedGameKeeper {
  constructor(
    private readonly savedGame: SavedGame,
    private readonly progress: Pick<ProgressRepository, 'owner'>,
    private readonly games: GameRepository<TCell, TCoord, TMove, TState>,
  ) {}

  // Writes the record after an answer of a level in play. An end with nothing to save, a lost
  // level, removes the record of that game. A won level writes nothing: its record stays until
  // `FinishGame` saves its result. A win with no level id has no result to save, so its record
  // goes too. It never rejects.
  async after(answer: KeptAnswer): Promise<SavedGameNotes> {
    const { outcome, levelId } = answer;
    try {
      await this.savedGame.inTurn(async (turn) => {
        const owner = await this.progress.owner();
        if (!outcome.endsTheGame()) return turn.keep(owner);
        if (!outcome.equals(Outcome.victory) || levelId === undefined) {
          await removeOwnRecord(turn, owner);
        }
      });
      return {};
    } catch (thrown) {
      return { saveFailure: caughtError(FailureCode.saveFailed, thrown) };
    }
  }

  // Removes the record when it holds the level that the player starts again: the player chose a
  // new game of it, or it cannot be continued. The record of another level stays, and so does a
  // record that names no readable level or that the running game wrote (SAV-14). It reads the
  // running game before the turn, as the port does: the turn is about the game that runs at the
  // call. It rejects when the record cannot be read.
  async endLeftGame(): Promise<Result<SavedGameNotes>> {
    const playing = this.games.current();
    await this.savedGame.inTurn(async (turn) => {
      const owner = await this.progress.owner();
      if (playing === undefined || turn.wroteRecordOf(owner)) return;
      const record = await turn.recordOf(owner);
      if (record?.level !== undefined && isLevelOf(record.level, playing.levelOfMatch())) {
        await turn.remove(owner);
      }
    });
    return Result.success({});
  }

  saveEnded(save: () => Promise<Result<SavedProgress>>): Promise<SavedEnd> {
    return removeAfterSave(this.savedGame, this.progress, save);
  }
}

// Whether the level of a record is the level `playing`, or no level when the game plays none.
function isLevelOf(recorded: RecordedLevel, playing: LevelId | undefined): boolean {
  if (recorded.levelId === undefined) return playing === undefined;
  return playing !== undefined && recorded.levelId.equals(playing);
}
