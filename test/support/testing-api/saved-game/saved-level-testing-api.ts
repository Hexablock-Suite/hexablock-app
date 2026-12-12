import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import { SessionManager } from '../../../../src/adapters/session-manager';
import type { MoveResult } from '../../../../src/application/game/move-result';
import type { Result } from '../../../../src/application/result';
import { Outcome } from '../../../../src/domain/engine/events/outcome';
import { HexGeometry } from '../../../../src/domain/engine/geometry/hex-geometry';
import { Turns } from '../../../../src/domain/engine/geometry/turns';
import type { ElapsedTime } from '../../../../src/domain/shared/elapsed-time';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { TopologyId } from '../../../../src/domain/shared/topology-id';
import {
  PlaceFitPiece,
  RemoveFitPiece,
  RotateFitPiece,
} from '../../../../src/domain/variants/hexa-fit/fit-move';
import type { FitView } from '../../../../src/domain/variants/hexa-fit/fit-state';
import { PieceId } from '../../../../src/domain/variants/hexa-fit/piece-id';
import { PlaceStack } from '../../../../src/domain/variants/hexa-sort/place-stack';
import { TraySlot } from '../../../../src/domain/variants/hexa-sort/tray-slot';
import { saveIn } from '../../adapters/saved-progress';
import { valueOf } from '../../application/game-use-cases';
import { delivered } from '../../engine/value-receiver';
import { GameIdMother } from '../../mothers/game-id-mother';
import { LevelFileMother } from '../../mothers/level-file-mother';
import { LevelMother } from '../../mothers/level-mother';
import { ProgressMother } from '../../mothers/progress-mother';
import type { RecordData } from '../../mothers/saved-record-mother';
import { fitViewData } from '../../variants/view-data';
import { ContinueSavedGameTestingApi } from './continue-saved-game-testing-api';
import { savedGameKeyOf } from './saved-game-testing-api';

type Answer = Result<MoveResult<unknown, unknown>>;

// Lets every pending step of the app run.
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const HEX = new HexGeometry();

// A version above the version of every bundled level file. A backend copy of a level with this
// version replaces the bundled copy of that level (DS-11, LVL-12).
const ABOVE_EVERY_BUNDLED_VERSION = 1_000_000;

// The invented levels of `LevelFileMother` as the backend gives them (issue #639). Each one has
// the id of a bundled level, so it opens as that level does, and a version above every bundled
// copy, so the root plays the invented level and not the bundled file.
const INVENTED_COPIES: readonly { levelId: string }[] = LevelFileMother.inventedLevels().map(
  (file) => ({ ...file, version: ABOVE_EVERY_BUNDLED_VERSION }),
);

// The levels that the backend gives: `levels`, and each invented copy whose id no level of
// `levels` has.
function backendWith(levels: readonly unknown[]): unknown[] {
  const ids = new Set(levels.map((level) => (level as { levelId: string }).levelId));
  return [...INVENTED_COPIES.filter(({ levelId }) => !ids.has(levelId)), ...levels];
}

// The three moves that win the invented level `fit-01`: each piece, its rotation and its offset.
const FIT_01_WITNESS: readonly (readonly [string, number, number, number])[] = [
  ['a', 0, 0, 0],
  ['b', 1, 2, 0],
  ['c', 0, 1, 1],
];

// The Testing API of the saved game of a level (#531), over the composition root of the saved
// game. The backend gives the levels of `backendLevels` next to the bundled ones. By default it
// gives the invented copies of `INVENTED_COPIES`, so a case plays no bundled file (#639). It
// drives Hexa Fit on the hexagon unless a test chooses another game.
export class SavedLevelTestingApi extends ContinueSavedGameTestingApi {
  private notedRecord: string | undefined;

  // The root of the base class asked the backend before the invented copies were set, so a new
  // root asks again. The first step of the Given part lets that request answer.
  constructor(gameId: GameId = GameIdMother.fit(), figure: TopologyId = TopologyId.hex) {
    super(gameId, figure);
    this.backendLevels = backendWith([]);
    this.root = this.newRoot();
    this.arrange(settle);
  }

  // --- Given

  // The backend gives `levels` and each invented copy whose id no level of `levels` has.
  givenTheBackendLevels(...levels: readonly unknown[]): this {
    return this.arrange(async () => {
      this.backendLevels = backendWith(levels);
      await this.whenTheAppRestarts();
    });
  }

  // A saved copy is active after continuation, while the next new game uses current backend levels.
  givenTheSavedLevelContinuedAfterBackendLevelsChanged(
    levelId: string,
    originalLevel: unknown,
    ...currentLevels: readonly unknown[]
  ): this {
    return this.givenTheBackendLevels(originalLevel)
      .givenALevelInProgress(levelId)
      .givenMovesPlayedAhead(1)
      .givenTheBackendLevels(...currentLevels)
      .givenTheSavedGameIsContinued()
      .arrange(() => void this.thenTheGameIsAsNoted());
  }

  // The progress keeps a result of each level of `levelIds`, so the next level is open.
  givenTheWonLevels(...levelIds: string[]): this {
    return this.arrange(async () => {
      const repository = this.progressRepository();
      const won = ProgressMother.won(this.gameId, 1, ...levelIds);
      await saveIn(repository, won, await repository.owner());
    });
  }

  // The progress keeps a result of each bundled Sort level, so each of them is open.
  givenTheBundledSortLevelsAreWon(): this {
    return this.givenTheWonLevels(...LevelFileMother.bundledSortIds());
  }

  // A level before its first move.
  givenAStartedLevel(levelId: string): this {
    return this.arrange(async () => {
      valueOf(await this.startTheLevel(levelId));
    });
  }

  givenALevelInProgress(levelId: string): this {
    return this.givenAStartedLevel(levelId).givenAPlayedMove();
  }

  // The saved level remains continuable after its progress no longer opens it.
  givenASavedLevelWhoseProgressNoLongerOpensIt(levelId: string): this {
    return this.givenALevelInProgress(levelId)
      .arrange(() => this.store.remove(`progress:${delivered(this.gameId)}`))
      .givenTheAppHasRestarted();
  }

  // The single cell `c` is on the board, turned.
  givenATurnedPiece(): this {
    return this.arrange(() => this.placeAndTurn('c'));
  }

  // Places and turns the single cell `c`, takes it back, and places the domino `b` and the cell
  // again. So the record holds each kind of move of Hexa Fit, and the level stays in play.
  givenEveryKindOfFitMoveIsPlayed(): this {
    return this.givenATurnedPiece().arrange(async () => {
      valueOf(await this.takeBack('c'));
      await this.place('b');
      await this.place('c');
    });
  }

  // The moves `steps` of the witness of the invented `fit-01`, from 0.
  givenTheWitnessMovesArePlayed(...steps: number[]): this {
    return this.arrange(async () => {
      for (const step of steps) valueOf(await this.playTheWitness(step));
    });
  }

  // Runs `steps` on the running game with no stop, notes the state after them and puts back the
  // record of before them.
  givenTheStateWithNoStopIsNotedAfter(...steps: ('undo' | 'redo')[]): this {
    return this.arrange(async () => {
      const record = this.savedText();
      const { undoMove, redoMove } = this.game();
      for (const step of steps) {
        const useCase = step === 'undo' ? undoMove : redoMove;
        valueOf(this.keep((await useCase.execute({})) as Answer));
      }
      this.atTheStop = this.stateNow();
      await this.store.set(this.key(), record);
    });
  }

  givenTimeHasPassed(ms: number): this {
    return this.arrange(() => this.clock.advance(ms));
  }

  givenTheGameIsKept(): this {
    return this.arrange(async () => {
      valueOf(await this.keepTheGame());
    });
  }

  givenTheRecordIsNoted(): this {
    return this.arrange(() => void (this.notedRecord = this.store.saved(this.key())));
  }

  // The game screen of the level `levelId` is open, as the level selector opens it.
  givenTheScreenOfTheLevelIsOpen(levelId: string): this {
    return this.arrange(() => this.openScreen(LevelMother.id(levelId)));
  }

  // The screen closed: its presenter kept the saved game and shows nothing more.
  givenTheScreenIsClosed(): this {
    return this.arrange(async () => {
      const { presenter } = this.opened();
      presenter.detach();
      await presenter.onKeep();
      await settle();
    });
  }

  // --- When

  whenTheLevelStarts(levelId: string): Promise<this> {
    return this.act(() => this.startTheLevel(levelId));
  }

  // A new game of the level starts through `StartNewGame`, which ends the saved game that it replaces.
  whenTheLevelStartsOverTheSavedGame(levelId: string): Promise<this> {
    return this.act(async () =>
      this.keep(
        (await this.savedGame().startNewGame.execute({
          levelId: LevelMother.id(levelId),
        })) as Answer,
      ),
    );
  }

  whenTheSavedGameOfTheLevelIsLookedFor(levelId: string): Promise<this> {
    return this.act(
      async () =>
        (await this.savedGame().findSavedGame.execute({
          levelId: LevelMother.id(levelId),
        })) as Answer,
    );
  }

  // Reads the time of play of the running game through `ReadPlayTime` (#685).
  whenThePlayTimeIsRead(): Promise<this> {
    return this.act(() => this.game().readPlayTime.execute({}));
  }

  whenTheGameIsKept(): Promise<this> {
    return this.act(() => this.keepTheGame());
  }

  async whenTimePasses(ms: number): Promise<this> {
    await this.givenTimeHasPassed(ms).arranged();
    return this;
  }

  // Continues the saved game with a replay that takes `ms`. The clock of a level starts with its
  // first turn (TIM-02), so the first reading after the read of the record is the start of the
  // replay. The clock moves just after it, and then it stands still.
  whenTheSavedGameIsContinuedWithASlowReplay(ms: number): Promise<this> {
    return this.act(async () => {
      const held = this.store.holdNextReadOf('saved-game:');
      const continued = this.continueTheSavedGame();
      await settle();
      jest.spyOn(this.clock, 'now').mockImplementationOnce(() => {
        const start = this.clock.now();
        this.clock.advance(ms);
        return start;
      });
      held.release();
      return continued;
    });
  }

  // Takes back the piece of `givenATurnedPiece()`.
  whenThePieceIsTakenBack(): Promise<this> {
    return this.act(() => this.takeBack('c'));
  }

  // The move `step` of the witness of the invented `fit-01`, from 0.
  whenTheWitnessMoveIsPlayed(step: number): Promise<this> {
    return this.act(() => this.playTheWitness(step));
  }

  // Runs the result screen over the last answer, which ended the game.
  async whenTheResultOfTheGameIsShown(): Promise<this> {
    await this.arranged();
    const { result } = this.root.gameSession(this.gameId, this.figure);
    await result.onFinish(this.running());
    await settle();
    return this;
  }

  whenTheMoveIsRedone(): Promise<this> {
    return this.act(async () => this.keep((await this.game().redoMove.execute({})) as Answer));
  }

  async whenTheScreenOfTheLevelOpens(levelId: string): Promise<this> {
    await this.givenTheScreenOfTheLevelIsOpen(levelId).arranged();
    return this;
  }

  async whenTheScreenCloses(): Promise<this> {
    await this.givenTheScreenIsClosed().arranged();
    return this;
  }

  // --- Then

  thenTheRecordIsAsNoted(): this {
    expect(this.notedRecord).toBeDefined();
    expect(this.store.saved(this.key())).toBe(this.notedRecord);
    return this;
  }

  thenNoRecordIsSaved(): this {
    expect(this.store.saved(this.key())).toBeUndefined();
    return this;
  }

  thenTheSavedLevelIs(levelId: string): this {
    expect(this.record().level?.levelId).toBe(levelId);
    return this;
  }

  thenTheSavedTimeIs(ms: number): this {
    expect(this.record().elapsedMs).toBe(ms);
    return this;
  }

  thenTheRecordHoldsEachKindOfFitMove(): this {
    const kinds = this.record().actions.map(
      (action) => Object.keys((action as { move: object }).move)[0],
    );
    expect(new Set(kinds)).toEqual(new Set(['place', 'turn', 'remove']));
    return this;
  }

  // The time of play of the last answer, which `ReadPlayTime` gave.
  thenThePlayTimeIs(ms: number): this {
    const time = valueOf(this.result()) as ElapsedTime | undefined;
    expect(time === undefined ? undefined : delivered(time)).toBe(ms);
    return this;
  }

  thenTheTimeShownIs(ms: number): this {
    const { elapsedMs } = this.running();
    expect(elapsedMs === undefined ? undefined : delivered(elapsedMs)).toBe(ms);
    return this;
  }

  thenTheLevelIsWon(): this {
    expect(this.running().outcome).toBe(Outcome.victory);
    return this;
  }

  thenTheLevelIsLost(): this {
    expect(this.running().outcome).toBe(Outcome.gameOver);
    return this;
  }

  thenTheFreeSpacesShownAre(count: number): this {
    expect(this.running().freeSpaces).toHaveLength(count);
    return this;
  }

  async thenTheStoredResultOfTheLevelIs(
    levelId: string,
    stars: number,
    elapsedMs: number,
  ): Promise<this> {
    const text = this.store.saved(`progress:${delivered(this.gameId)}`);
    const saved = JSON.parse(text!) as { levels: Record<string, unknown>[] };
    expect(saved.levels).toContainEqual(expect.objectContaining({ levelId, stars, elapsedMs }));
    const repository = this.progressRepository();
    const progress = await repository.load(await repository.owner(), this.gameId);
    expect(delivered(progress!.starsOf(LevelMother.id(levelId))!)).toBe(stars);
    return this;
  }

  // The occupied and the free spaces of the board of the last answer.
  thenTheBoardHasSpaces(count: number): this {
    const { cells, freeSpaces } = this.running();
    expect(cells.length + freeSpaces.length).toBe(count);
    return this;
  }

  thenTheScreenShowsSpaces(count: number): this {
    expect(this.opened().presenter.viewModel().cells).toHaveLength(count);
    return this;
  }

  // --- Parts

  protected override candidates(): unknown[] {
    const { freeSpaces, payload } = this.running();
    if (this.gameId.equals(GameIdMother.sort())) {
      return [0, 1, 2].flatMap((slot) =>
        freeSpaces.map((at) => PlaceStack.on(TraySlot.of(slot), at)),
      );
    }
    const { remaining, placed } = fitViewData(payload as FitView<unknown>);
    return [
      ...placed.map((id) => new RemoveFitPiece(id)),
      ...remaining.flatMap((piece) => this.placementsOf(piece.occupant())),
    ];
  }

  private placementsOf(piece: PieceId) {
    return [0, 1, 2, 3, 4, 5].flatMap((turn) =>
      this.running().freeSpaces.map((at) => new PlaceFitPiece(piece, Turns.of(turn), at)),
    );
  }

  private async startTheLevel(levelId: string): Promise<Answer> {
    const request = { levelId: LevelMother.id(levelId) };
    return this.keep((await this.game().startGame.execute(request)) as Answer);
  }

  private async keepTheGame(): Promise<Answer> {
    return (await this.savedGame().keepSavedGame.execute({})) as Answer;
  }

  private async playTheWitness(step: number): Promise<Answer> {
    const [piece, rotation, col, row] = FIT_01_WITNESS[step];
    const move = new PlaceFitPiece(
      PieceId.of(piece),
      Turns.of(rotation),
      HEX.createCoord([col, row]),
    );
    return this.keep((await this.game().applyMove.execute({ move })) as Answer);
  }

  private async takeBack(piece: string): Promise<Answer> {
    const move = new RemoveFitPiece(PieceId.of(piece));
    return this.keep((await this.game().applyMove.execute({ move })) as Answer);
  }

  // Plays `move` and tells whether the rules accept it.
  private async tryPlay(move: unknown): Promise<boolean> {
    const answer = (await this.game().applyMove.execute({ move })) as Answer;
    if (answer.ok) this.keep(answer);
    return answer.ok;
  }

  private async place(piece: string): Promise<void> {
    for (const move of this.placementsOf(PieceId.of(piece))) {
      if (await this.tryPlay(move)) return;
    }
    throw new RangeError('The piece fits nowhere.');
  }

  // Places `piece` where it can also turn, and turns it.
  private async placeAndTurn(piece: string): Promise<void> {
    for (const move of this.placementsOf(PieceId.of(piece))) {
      if (!(await this.tryPlay(move))) continue;
      for (let steps = 1; steps < 6; steps += 1) {
        if (await this.tryPlay(new RotateFitPiece(PieceId.of(piece), Turns.of(steps)))) return;
      }
      valueOf(await this.takeBack(piece));
    }
    throw new RangeError('The piece turns nowhere.');
  }

  private progressRepository(): LocalProgressRepository {
    return new LocalProgressRepository(this.store, new SessionManager(this.secrets));
  }

  private key(): string {
    return savedGameKeyOf(this.gameId, this.figure);
  }

  private record(): RecordData {
    return JSON.parse(this.savedText()) as RecordData;
  }
}
