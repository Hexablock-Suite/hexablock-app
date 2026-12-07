import type { FinishedGame, FinishGameRequest, NextChoice } from '../application/game/finish-game';
import type { MoveResult } from '../application/game/move-result';
import type { PendingSync } from '../application/progress/pending-sync';
import type { FailureCode } from '../application/result';
import type { UseCase } from '../application/use-case';
import { Outcome } from '../domain/engine/events/outcome';
import { valueOf } from './delivered';
import { numberText } from './number-text';
import type { TextKey, Texts } from './texts/text-catalog';

// The view model of the victory screen and of the defeat screen (MVP, issue #180, APP-FR-07).
// It is plain data. `victory` tells the two screens apart.
export interface ResultViewModel {
  readonly victory: boolean;
  readonly title: string;
  readonly scoreLabel: string;
  readonly score: number;
  // The stars that the won level keeps, as `FinishGame` answers them (#679). The sign draws them
  // in place of the score. Only a won level has them.
  readonly stars?: number;
  // The label of the stars, for the screen reader (#679). It exists only with `stars`.
  readonly starsLabel?: string;
  // The ribbon of the high score after the save, «Tu mejor 8 192» (#679). Only the end of a game
  // with no levels has it, when `FinishGame` read the high score. Since #294 a new record of a game
  // with no levels shows «¡Nuevo récord!» there, with no value, as the prototype does.
  readonly best?: { readonly label: string; readonly value?: string };
  // It exists when the sign celebrates with confetti (#294): a victory, or a new record that
  // `FinishGame` answers.
  readonly celebrate?: true;
  // The label of the button that goes back to the game selector map.
  readonly back: string;
  // The next level of a won level, with the label of its button and the text of its level id.
  // It exists only when `FinishGame` offers the next level.
  readonly next?: { readonly label: string; readonly levelId: string };
  // The label of the button that starts a new game. Only a won game with no levels has it.
  readonly newGame?: string;
  // The label of the button that plays the game again. Only a lost game has it.
  readonly retry?: string;
  // The text of a failed save or of a failed list. The result stays on the screen.
  readonly error?: string;
  // The request to sign in again, with its text and the label of its button (#46). It exists only
  // when the pending sync after the save answers `session-expired`: the backend refused the token.
  readonly signIn?: { readonly text: string; readonly label: string };
}

// The view of MVP: the screen that shows each new view model. `undefined` means no result:
// the game goes on, or the player closed the result.
export interface ResultView {
  show(model: ResultViewModel | undefined): void;
}

// The check that a `switch` over a union handles every kind: a kind with no `case` does not type-check.
function unhandled(choice: never): never {
  throw new RangeError(`The presenter does not handle the choice ${JSON.stringify(choice)}.`);
}

// The text of each failure code (issue #322, classes.md decision 62). The table is a `Record`
// over the closed set of codes, so a new code with no text fails the type check.
// A failed save has its own text. Every other failure shows the general text `result.error`.
const ERROR_TEXTS: Readonly<Record<FailureCode, TextKey>> = {
  'start-failed': 'result.error',
  'no-running-game': 'result.error',
  'move-rejected': 'result.error',
  'move-failed': 'result.error',
  'publish-failed': 'result.error',
  'no-undo': 'result.error',
  'nothing-to-undo': 'result.error',
  'undo-failed': 'result.error',
  'nothing-to-redo': 'result.error',
  'redo-failed': 'result.error',
  'pause-failed': 'result.error',
  'resume-failed': 'result.error',
  'save-failed': 'result.error.save',
  'load-failed': 'result.error',
  'read-failed': 'result.error',
  'list-failed': 'result.error',
  'level-locked': 'result.error',
  'level-not-found': 'result.error',
  'username-taken': 'result.error',
  'wrong-credentials': 'result.error',
  'invalid-credentials': 'result.error',
  'backend-unreachable': 'result.error',
  'too-many-attempts': 'result.error',
  'register-failed': 'result.error',
  'login-failed': 'result.error',
  'session-not-kept': 'result.error',
  'sign-in-after-sign-up-failed': 'result.error',
  'session-expired': 'result.session-expired',
  'sign-out-failed': 'result.error',
  'sync-failed': 'result.error',
  'sign-in-required': 'result.error',
  'level-has-no-board': 'result.error',
  'leaderboard-failed': 'result.error',
  'unexpected-failure': 'result.error',
};

// The presenter of the victory screen and of the defeat screen (MVP, issue #180, APP-FR-07,
// APP-FR-09, docs/architecture/flows.md use case 2). It lives in layer 3 and imports no React.
// `GamePresenter` gives it the response of the move that ends a game (`onFinish()`).
// It calls `FinishGame` through the `UseCase` input port (decision 9) and only shows the answer
// (#518): `FinishGame` decides what is saved and what the player can do next.
// - The next level of the answer gives the button of the next level.
// - A retry gives the retry button. A new start gives the new game button after a victory, and the
//   retry button after a game over: both start the game again.
// - A failure of the save or of the list adds its text. The result stays on the screen.
// - The stars of a won level and the high score of a game with no levels come from the answer
//   (#679): the sign shows them as they are and counts no star and compares no score.
// - The record ribbon of the answer (#294, #704) turns the ribbon of a game with no levels into
//   «¡Nuevo récord!». `FinishGame` says when the sign shows it, so the presenter never infers the
//   kind of the game from a missing `stars`. A won level shows its stars, so its new record adds no
//   ribbon. A victory and a new record both celebrate with confetti.
// - It shows the result first, so no screen waits for the network (#46). Then it runs the pending
//   sync of the answer. A sync that answers `session-expired` adds the request to sign in again.
//   A result that the player closed before the sync ends stays closed.
// A response of a game that goes on shows no result and calls no use case.
// The presenter opens only the score and the level id, with `deliverTo()` (rule
// R-no-delivery-call). A failed `Result` never throws (decision 28): the presenter shows the result
// with the text of the failure. Every text comes from the catalog of one language (APP-FR-11).
// A view attaches to see each new view model. It sees the current one at once.
export class ResultPresenter {
  private model: ResultViewModel | undefined = undefined;
  private view: ResultView | undefined;

  constructor(
    private readonly finishGame: UseCase<FinishGameRequest, FinishedGame>,
    private readonly texts: Texts,
  ) {}

  // The view sees the current view model at once, and each later one.
  attach(view: ResultView): void {
    this.view = view;
    view.show(this.model);
  }

  // The view sees no later view model.
  detach(): void {
    this.view = undefined;
  }

  viewModel(): ResultViewModel | undefined {
    return this.model;
  }

  // Ends the game of `response` through `FinishGame` and shows the victory or the defeat.
  // A response of a game that goes on changes nothing.
  async onFinish(response: MoveResult<unknown, unknown>): Promise<void> {
    if (!response.outcome.endsTheGame()) return;
    const victory = response.outcome.equals(Outcome.victory);
    const result = await this.finishGame.execute(response);
    const finished: FinishedGame = result.ok ? result.value : {};
    const failure = result.ok ? result.value.failure : result.error;
    const model: ResultViewModel = {
      victory,
      title: this.texts[victory ? 'result.victory' : 'result.defeat'],
      scoreLabel: this.texts['result.score'],
      score: valueOf(response.score),
      back: this.texts['result.back'],
      ...this.signOf(finished),
      ...(victory || finished.newRecord === true ? { celebrate: true } : {}),
      ...this.choiceOf(victory, finished.choice),
      ...(failure === undefined ? {} : { error: this.texts[ERROR_TEXTS[failure.code]] }),
    };
    this.present(model);
    if (finished.sync !== undefined) await this.sync(finished.sync, model);
  }

  // The stars and the ribbon of the sign of `finished` (#679).
  private signOf(finished: FinishedGame): Pick<ResultViewModel, 'stars' | 'starsLabel' | 'best'> {
    const { stars, highScore, recordRibbon } = finished;
    const record = recordRibbon === true;
    return {
      ...(stars === undefined
        ? {}
        : { stars: valueOf(stars), starsLabel: this.texts['result.stars'] }),
      ...(record ? { best: { label: this.texts['result.new-record'] } } : {}),
      ...(record || highScore === undefined
        ? {}
        : { best: { label: this.texts['result.best'], value: numberText(valueOf(highScore)) } }),
    };
  }

  // Closes the result: the player plays again or starts a new game.
  onClose(): void {
    this.present(undefined);
  }

  // Runs the pending sync after the result `shown` (#46). A sync that answers `session-expired`
  // adds the request to sign in to `shown`, when the screen still shows it.
  private async sync(pending: PendingSync, shown: ResultViewModel): Promise<void> {
    const answer = await pending();
    if (answer.ok || this.model !== shown) return;
    this.present({
      ...shown,
      signIn: {
        text: this.texts[ERROR_TEXTS[answer.error.code]],
        label: this.texts['result.sign-in'],
      },
    });
  }

  private present(model: ResultViewModel | undefined): void {
    this.model = model;
    this.view?.show(model);
  }

  // The buttons of the choice of `FinishGame`. `undefined` is no choice: the player can only go back
  // to the map. A new kind of choice fails the type check here until the presenter handles it.
  private choiceOf(
    victory: boolean,
    choice: NextChoice | undefined,
  ): Pick<ResultViewModel, 'next' | 'newGame' | 'retry'> {
    if (choice === undefined) return {};
    switch (choice.kind) {
      case 'next-level':
        return {
          next: { label: this.texts['result.next-level'], levelId: valueOf(choice.levelId) },
        };
      case 'retry':
        return { retry: this.texts['result.retry'] };
      case 'new-start':
        return victory
          ? { newGame: this.texts['result.new-game'] }
          : { retry: this.texts['result.retry'] };
      default:
        return unhandled(choice);
    }
  }
}
