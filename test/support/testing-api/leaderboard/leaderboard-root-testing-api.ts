import type { AccountApi } from '../../../../src/adapters/api/account-api';
import { ApiFailure } from '../../../../src/adapters/api/api-failure';
import type { LeaderboardViewModel } from '../../../../src/adapters/leaderboard-presenter';
import type { LeaderboardApi } from '../../../../src/adapters/api/leaderboard-api';
import type { LevelsApi } from '../../../../src/adapters/api/levels-api';
import type { ProgressApi } from '../../../../src/adapters/api/progress-api';
import { es } from '../../../../src/adapters/texts/es';
import { CompositionRoot } from '../../../../src/infrastructure/composition-root';
import { InMemorySecretStore } from '../../adapters/in-memory-secret-store';
import { RecordingLogger } from '../../application/recording-logger';
import { LeaderboardApiDouble } from '../../doubles/leaderboard-api-double';
import { ManualClock } from '../../engine/manual-clock';
import { GameIdMother } from '../../mothers/game-id-mother';

// The rest of the backend: every call rejects, as a backend with no answer does.
const noAnswer = () => Promise.reject(new ApiFailure(undefined, 'The double answers no call.'));

// The Testing API of the leaderboards as the composition root builds them (LOG-01). The real
// `CompositionRoot` decorates the real use cases with `LoggingAspect` outside `SessionAspect`
// (decision 69), and the screen reads its board through the real `LeaderboardPresenter`. Only
// the transport, the secure store, the clock and the logger are doubles.
export class LeaderboardRootTestingApi {
  private readonly boards = new LeaderboardApiDouble();
  private readonly logger = new RecordingLogger();
  private model: LeaderboardViewModel | undefined;

  // A device with the secure storage and the backend, and no signed-in player.
  givenAnUnsignedDevice(): this {
    return this;
  }

  // The global board of Hexa Lines opens through the presenter, as the screen does (#47).
  async whenTheGlobalBoardOpens(): Promise<this> {
    const root = new CompositionRoot({
      clock: new ManualClock(),
      logger: this.logger,
      secrets: new InMemorySecretStore(),
      api: this.transport(),
    });
    const board = root.leaderboardPresenter(GameIdMother.lines());
    await board.onOpen();
    this.model = board.viewModel();
    return this;
  }

  // The screen shows the answer of the rejected call: the text of the failure and the label of
  // the button that opens the account screen (the decision on #47).
  thenTheBoardAsksThePlayerToSignIn(): this {
    expect(this.model?.error).toBe(es['leaderboard.sign-in-needed']);
    expect(this.model?.signIn).toBe(es['leaderboard.sign-in']);
    return this;
  }

  // No call of a board reached the transport.
  thenNoBoardWasAsked(): this {
    expect(this.boards.tokens()).toEqual([]);
    return this;
  }

  // The log holds one entry, and it is the entry of `useCase` with `outcome` and `code`.
  thenTheLogHoldsOnlyThe(useCase: string, outcome: string, code: string): this {
    expect(
      this.logger.entries.map((entry) => [entry.useCase, entry.outcome, entry.error?.code]),
    ).toEqual([[useCase, outcome, code]]);
    return this;
  }

  // The transport of the whole backend: the boards go to the recorded double, the levels answer
  // an empty catalog, and every other resource rejects.
  private transport(): AccountApi & ProgressApi & LeaderboardApi & LevelsApi {
    return {
      getLevels: () => Promise.resolve({ levels: [] }),
      signUp: noAnswer,
      signIn: noAnswer,
      currentUser: noAnswer,
      syncProgress: noAnswer,
      globalLeaderboard: (token) => this.boards.globalLeaderboard(token),
      levelLeaderboard: (token) => this.boards.levelLeaderboard(token),
    };
  }
}
