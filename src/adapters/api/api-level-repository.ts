import type { Logger } from '../../application/aspects/logger';
import type { LevelRepository } from '../../application/ports/level-repository';
import { FailureCode, UseCaseError } from '../../application/result';
import type { LevelDefinition } from '../../domain/progress/level-definition';
import { LevelId } from '../../domain/progress/level-id';
import type { GameId } from '../../domain/shared/game-id';
import { valueOf } from '../delivered';
import { levelDefinitionOf } from '../level-file-section';
import type { LevelsDto, LevelsApi } from './levels-api';

// One level of the last good answer, with the text of the `gameId` of its row.
interface BackendLevel {
  readonly gameId: string;
  readonly definition: LevelDefinition;
}

// One unavailable level of the last good answer (#307), with the text of the `gameId` of its row.
interface BackendGap {
  readonly gameId: string;
  readonly levelId: LevelId;
}

// The name of the entries that this adapter writes to the `Logger` port. It is the name of the
// class, as in `LocalProgressRepository` (#474).
const LOG_NAME = 'ApiLevelRepository';

// The last good answer, read into domain values.
interface ReadAnswer {
  readonly levels: readonly BackendLevel[];
  readonly unavailable: readonly BackendGap[];
}

// Adapter of the `LevelRepository` port over the levels of hexablock-api (APP-FR-15, A6, #48,
// classes.md decisions 22 and 68). It lives in layer 3, next to the DTO types, and it reads
// `GET /v1/levels` through the transport interface `LevelsApi`.
// No use case waits for the network (D27, option B of the decision of 2026-11-27 on #48):
// - The adapter keeps the last good answer in memory. Nothing goes to the device.
// - `list()`, `levelOf()` and `unavailable()` answer from that answer at once. Before the first
//   good answer, the adapter holds no backend level.
// - Each call also starts one refresh when none is in flight, so a new backend level appears on
//   the next call. One request serves every call that comes while it is in flight.
// - A refresh that fails keeps the last good answer: a failed request and a whole answer that the
//   app cannot read both count (LVL-17). It writes one `failure` entry through the `Logger` port.
//   The player sees no new text, and the bundled levels still come.
// - One row that `levelDefinitionOf()` or `LevelId.of()` refuses does not fail the refresh (#484).
//   The adapter leaves the row out, writes one `failure` entry for it and keeps the other rows.
//   It keeps no older copy of that row. When the `gameId` and the `levelId` of the row are
//   readable, it lists the level as unavailable, as it lists a level of `unavailable`. An entry of
//   `unavailable` that it cannot read is left out and logged too.
// Each entry has `useCase: 'ApiLevelRepository'` and the code `load-failed`. A logger that throws
// never stops a refresh.
// Each level of the answer is in the shared level format of a level file (S3-02), so
// `levelDefinitionOf()` reads it as `BundledLevelRepository` reads a file.
// `unavailable()` gives the id of each level of the game that the answer names in
// `unavailable`: the backend keeps that level, but the level breaks a rule (#307,
// hexablock-api#147). The app shows no code of a rule, so the adapter reads only the id.
// The adapter compares the text of the `gameId` of a row, so a row of a game that the app does
// not know is no error.
export class ApiLevelRepository implements LevelRepository {
  private answer: ReadAnswer = { levels: [], unavailable: [] };
  private inFlight: Promise<void> | undefined;

  constructor(
    private readonly api: LevelsApi,
    private readonly logger?: Logger,
  ) {}

  // Starts one request of the levels, or gives the request in flight. The promise resolves when
  // the request ends, and it never rejects. The composition root calls it when it builds the
  // adapter, so the first screen after the answer shows the backend levels.
  refresh(): Promise<void> {
    this.inFlight ??= this.read().finally(() => {
      this.inFlight = undefined;
    });
    return this.inFlight;
  }

  async list(gameId: GameId): Promise<LevelDefinition[]> {
    void this.refresh();
    const game = valueOf(gameId);
    return this.answer.levels
      .filter((level) => level.gameId === game)
      .map((level) => level.definition);
  }

  // The level of the game whose level id is `levelId`, or `undefined` when the backend has none.
  async levelOf(gameId: GameId, levelId: LevelId): Promise<LevelDefinition | undefined> {
    const levels = await this.list(gameId);
    return levels.find((level) => level.levelId().equals(levelId));
  }

  async unavailable(gameId: GameId): Promise<LevelId[]> {
    void this.refresh();
    const game = valueOf(gameId);
    return this.answer.unavailable.filter((gap) => gap.gameId === game).map((gap) => gap.levelId);
  }

  // Reads one answer of the backend. A failed request or a whole answer that the app cannot read
  // keeps the last good answer and writes one log entry.
  private async read(): Promise<void> {
    try {
      this.answer = this.readAnswer(await this.api.getLevels());
    } catch (thrown) {
      // The last good answer stays. The next call starts a new refresh.
      this.logFailure(
        'The refresh of GET /v1/levels failed, so the last good answer stays.',
        thrown,
      );
    }
  }

  // The domain values of `answer`. A row that the domain refuses is left out and logged, and it
  // is listed as unavailable when its ids are readable. The backend leaves the field
  // `unavailable` out when no stored level breaks a rule. A `levels` or an `unavailable` that is
  // no list makes the whole answer unreadable, and the call throws.
  private readAnswer(answer: LevelsDto): ReadAnswer {
    const levels: BackendLevel[] = [];
    const unavailable: BackendGap[] = [];
    answer.levels.forEach((row, index) => {
      try {
        levels.push({ gameId: textOf(row.gameId), definition: levelDefinitionOf(row) });
      } catch (thrown) {
        this.logFailure(`Row ${index} of the levels of GET /v1/levels cannot be read.`, thrown);
        const gap = gapOf(row);
        if (gap !== undefined) unavailable.push(gap);
      }
    });
    (answer.unavailable ?? []).forEach((row, index) => {
      try {
        unavailable.push({ gameId: textOf(row.gameId), levelId: LevelId.of(row.levelId) });
      } catch (thrown) {
        this.logFailure(
          `Row ${index} of the unavailable levels of GET /v1/levels cannot be read.`,
          thrown,
        );
      }
    });
    return { levels, unavailable };
  }

  // Writes one `failure` entry. A failed log entry never stops the refresh.
  private logFailure(message: string, cause: unknown): void {
    try {
      this.logger?.log(
        Object.freeze({
          useCase: LOG_NAME,
          outcome: 'failure',
          error: new UseCaseError(FailureCode.loadFailed, message, cause),
        }),
      );
    } catch {
      // The refresh goes on with no entry.
    }
  }
}

// The text of the `gameId` of a row. A value that is no text throws.
function textOf(gameId: unknown): string {
  if (typeof gameId !== 'string') throw new RangeError('The game id of a row is no text.');
  return gameId;
}

// The unavailable level that a row names when its `gameId` and its `levelId` are readable, or
// `undefined`.
function gapOf(row: {
  readonly gameId: unknown;
  readonly levelId: unknown;
}): BackendGap | undefined {
  try {
    return { gameId: textOf(row.gameId), levelId: LevelId.of(row.levelId as string) };
  } catch {
    return undefined;
  }
}
