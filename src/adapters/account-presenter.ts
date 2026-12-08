import type { SignedIn } from '../application/account/signed-in';
import type { Credentials } from '../application/ports/credentials';
import type { Session } from '../application/ports/session';
import type { FailureCode, Result } from '../application/result';
import type { UseCase } from '../application/use-case';
import { onlyValue } from './delivered';
import type { TextKey, Texts } from './texts/text-catalog';

// The view model of the account screen (MVP, issue #45, APP-FR-12). It is plain data.
export interface AccountViewModel {
  readonly title: string;
  // The label of the button that goes back.
  readonly back: string;
  // The labels of the form. A model with the notice has none.
  readonly form?: AccountFormLabels;
  // The text of a request that runs. The screen sends no second request while it shows it.
  readonly busy?: string;
  // The signed-in player. The screen shows it in place of the form.
  readonly signedIn?: SignedInPlayerView;
  // The text of a failed sign-up, sign-in or sign-out.
  readonly error?: string;
  // The text that says why the build has no accounts. The model has no form labels then, and the
  // screen shows the notice in place of the form and its buttons (#466).
  readonly notice?: string;
}

// The labels of the two fields and of the two buttons of the form.
export interface AccountFormLabels {
  readonly username: string;
  readonly password: string;
  readonly signUp: string;
  readonly signIn: string;
}

// The four use cases of the account screen, behind the `UseCase` input port (decision 9).
export interface AccountUseCases {
  readonly register: UseCase<Credentials, SignedIn>;
  readonly login: UseCase<Credentials, SignedIn>;
  readonly loadAccount: UseCase<void, Session | undefined>;
  readonly signOut: UseCase<void, void>;
}

// What the account screen shows to a signed-in player (#462).
export interface SignedInPlayerView {
  // The signed-in text, with the username when the app knows it.
  readonly text: string;
  // The label of the button that signs out.
  readonly signOut: string;
}

// The view of MVP: the screen that shows each new view model.
export interface AccountView {
  show(model: AccountViewModel): void;
}

// The text of each failure code (issue #322, classes.md decision 62). The table is a `Record`
// over the closed set of codes, so a new code with no text fails the type check.
// The failures of the account have their own text, `session-not-kept` included. Every other
// failure shows the general text `account.error`, `register-failed` and `login-failed` too.
const ERROR_TEXTS: Readonly<Record<FailureCode, TextKey>> = {
  'start-failed': 'account.error',
  'no-running-game': 'account.error',
  'move-rejected': 'account.error',
  'move-failed': 'account.error',
  'publish-failed': 'account.error',
  'no-undo': 'account.error',
  'nothing-to-undo': 'account.error',
  'undo-failed': 'account.error',
  'nothing-to-redo': 'account.error',
  'redo-failed': 'account.error',
  'pause-failed': 'account.error',
  'resume-failed': 'account.error',
  'save-failed': 'account.error',
  'load-failed': 'account.error',
  'read-failed': 'account.error',
  'list-failed': 'account.error',
  'level-locked': 'account.error',
  'level-not-found': 'account.error',
  'username-taken': 'account.error.username-taken',
  'wrong-credentials': 'account.error.wrong-credentials',
  'invalid-credentials': 'account.error.invalid-credentials',
  'backend-unreachable': 'account.error.backend-unreachable',
  'too-many-attempts': 'account.error.too-many-attempts',
  'register-failed': 'account.error',
  'login-failed': 'account.error',
  'session-not-kept': 'account.error.session-not-kept',
  'sign-in-after-sign-up-failed': 'account.error.sign-in-after-sign-up-failed',
  'session-expired': 'account.error.session-expired',
  'sign-out-failed': 'account.error',
  'sync-failed': 'account.error',
  'sign-in-required': 'account.error',
  'level-has-no-board': 'account.error',
  'leaderboard-failed': 'account.error',
  'unexpected-failure': 'account.error',
};

// The presenter of the account screen (MVP, issues #45 and #462, APP-FR-12, flows.md use case 5).
// It lives in layer 3 and imports no React. It calls `Register`, `Login`, `LoadAccount` and
// `SignOut` through the `UseCase` input port (decision 9), so it never sees a concrete use case and
// calls no port. Of a `Session` it reads the username only: the token goes nowhere from here.
// With no use cases, a build that keeps no session (the web build, #466), its view model holds
// the title, the back label and the notice that says why, with no form labels. Every action does
// nothing then.
// When the screen opens, `onOpen()` shows the signed-in player of a kept session. With no session,
// or with one that cannot be read, the form stays.
// While a request runs, the view model holds the busy text. A success shows the signed-in player
// with the username of the form. A failed `Result` never throws (decision 28): the presenter
// shows the text of its code. A failed sign-out keeps the signed-in player. Every text comes from
// the catalog of one language (APP-FR-11). The answer of an older action changes nothing after the
// player starts a newer one.
// After a successful sign-up or sign-in, it runs the pending sync of the answer (#46, #518):
// `Register` and `Login` own the sync of each game and stop it at a refused token. A sync that
// answers `session-expired` shows its text, because the backend refused the new token. Any other
// answer keeps the signed-in text. The presenter starts no sync of its own.
// A view attaches to see each new view model. It sees the current one at once.
export class AccountPresenter {
  private model: AccountViewModel;
  private view: AccountView | undefined;
  // The number of the last action that the player started.
  private actions = 0;

  constructor(
    private readonly account: AccountUseCases | undefined,
    private readonly texts: Texts,
  ) {
    this.model =
      account === undefined
        ? {
            title: texts['account.title'],
            back: texts['account.back'],
            notice: texts['account.web-none'],
          }
        : this.form();
  }

  // The view sees the current view model at once, and each later one.
  attach(view: AccountView): void {
    this.view = view;
    view.show(this.model);
  }

  // The view sees no later view model.
  detach(): void {
    this.view = undefined;
  }

  viewModel(): AccountViewModel {
    return this.model;
  }

  // Reads the account state through `LoadAccount` when the screen opens.
  async onOpen(): Promise<void> {
    if (this.account === undefined) return;
    const action = this.actions;
    const result = await this.account.loadAccount.execute();
    if (action !== this.actions || !result.ok || result.value === undefined) return;
    this.present(this.playerOf(usernameOf(result.value)));
  }

  // Signs the player out through `SignOut`.
  async onSignOut(): Promise<void> {
    if (this.account === undefined) return;
    const action = ++this.actions;
    const shown = this.model;
    const result = await this.account.signOut.execute();
    if (action !== this.actions) return;
    this.present(
      result.ok ? this.form() : { ...shown, error: this.texts[ERROR_TEXTS[result.error.code]] },
    );
  }

  // Signs the player up with the credentials of the form, through `Register`.
  onRegister(credentials: Credentials): Promise<void> {
    return this.account === undefined
      ? Promise.resolve()
      : this.send(this.account.register, credentials);
  }

  // Signs the player in with the credentials of the form, through `Login`.
  onLogin(credentials: Credentials): Promise<void> {
    return this.account === undefined
      ? Promise.resolve()
      : this.send(this.account.login, credentials);
  }

  private async send(
    useCase: UseCase<Credentials, SignedIn>,
    credentials: Credentials,
  ): Promise<void> {
    const action = ++this.actions;
    this.present({ ...this.form(), busy: this.texts['account.busy'] });
    const result: Result<SignedIn> = await useCase.execute(credentials);
    if (!result.ok) {
      this.present({ ...this.form(), error: this.texts[ERROR_TEXTS[result.error.code]] });
      return;
    }
    this.present(this.playerOf(credentials.username));
    const synced = await result.value.sync();
    // A sign-out during the sync leaves nothing to ask the player.
    if (!synced.ok && action === this.actions) {
      this.present({ ...this.form(), error: this.texts[ERROR_TEXTS[synced.error.code]] });
    }
  }

  // The labels of the form, with no answer.
  private form(): AccountViewModel {
    return {
      title: this.texts['account.title'],
      back: this.texts['account.back'],
      form: {
        username: this.texts['account.username'],
        password: this.texts['account.password'],
        signUp: this.texts['account.sign-up'],
        signIn: this.texts['account.sign-in'],
      },
    };
  }

  // The screen of the signed-in player `username`, or of a player with no known username.
  private playerOf(username: string | undefined): AccountViewModel {
    return {
      ...this.form(),
      signedIn: {
        text:
          username === undefined
            ? this.texts['account.signed-in.unnamed']
            : `${this.texts['account.signed-in']} ${username}`,
        signOut: this.texts['account.sign-out'],
      },
    };
  }

  private present(model: AccountViewModel): void {
    this.model = model;
    this.view?.show(model);
  }
}

// The username of `session`, or `undefined` when the app that kept it saved none. The session
// gives its fields to this adapter of the edge with `deliverTo()` (rule R-no-delivery-call).
function usernameOf(session: Session): string | undefined {
  return onlyValue<string | undefined>((keep) =>
    session.deliverTo({ receive: (_token, _userId, username) => keep(username) }),
  );
}
