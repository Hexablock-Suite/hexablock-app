/** @jest-environment node */
import { GameIdMother } from '../support/mothers/game-id-mother';
import { ProgressMother } from '../support/mothers/progress-mother';
import { SessionMother } from '../support/mothers/session-mother';
import { ProgressOwnerTestingApi } from '../support/testing-api/saved-progress/progress-owner-testing-api';

// Issue #579, case R11 (MRG-04, OWN-01, OWN-02): whose progress `LoadProgress` and `ListLevels`
// show. Both run the real `LocalProgressRepository` with the real `SessionManager`, each on a
// store in memory, and the bundled levels. The owner of the progress is the last signed-in user.

const FIT = GameIdMother.fit();
const ADA_ID = SessionMother.adaId();

// A progress of Hexa Fit with a won result of `stars` stars for each level of `levelIds`.
const wonFit = (stars: number, ...levelIds: string[]) =>
  ProgressMother.won(FIT, stars, ...levelIds);

describe('the progress that a signed-in user sees', () => {
  // A device that signed in before #46 kept the progress of the user in the anonymous space. The app
  // start adopts it (#565), and a read never does.
  it('should_show_the_anonymous_progress_when_a_signed_in_user_has_none_stored', async () => {
    const api = await new ProgressOwnerTestingApi()
      .givenAProgressSavedWithNoAccount(wonFit(3, 'fit-01'))
      .givenASignedInPlayer(SessionMother.ada())
      .givenTheAppHasStarted()
      .whenTheDeviceShowsHexaFit();

    api.thenItShows({ loaded: true, listed: [3, undefined] });
  });

  // The key of the user holds progress before the anonymous space gets any, so no merge runs.
  it('should_not_show_the_anonymous_progress_when_the_signed_in_user_has_progress', async () => {
    const api = await new ProgressOwnerTestingApi()
      .givenTheSavedProgressOfTheUser(ADA_ID, wonFit(1, 'fit-01'))
      .givenAProgressSavedWithNoAccount(wonFit(3, 'fit-01', 'fit-02'))
      .givenASignedInPlayer(SessionMother.ada())
      .givenTheAppHasStarted()
      .whenTheDeviceShowsHexaFit();

    api.thenItShows({ loaded: true, listed: [1, undefined] });
  });

  it('should_show_only_its_own_progress_when_a_second_account_reads', async () => {
    const api = await new ProgressOwnerTestingApi()
      .givenASignedInPlayer(SessionMother.ada())
      .givenTheSavedProgressOfTheUser(ADA_ID, wonFit(2, 'fit-01'))
      .givenASignedInPlayer(SessionMother.grace())
      .whenTheDeviceShowsHexaFit();

    api.thenItShows({ loaded: false, listed: [undefined, undefined] });
  });

  // A refused token clears the session: the token goes, and the user stays the owner.
  it('should_keep_the_progress_of_the_last_user_when_the_token_is_removed', async () => {
    const api = await new ProgressOwnerTestingApi()
      .givenASignedInPlayer(SessionMother.ada())
      .givenTheSavedProgressOfTheUser(ADA_ID, wonFit(2, 'fit-01'))
      .givenTheTokenIsRemoved(SessionMother.ada())
      .whenTheDeviceShowsHexaFit();

    api.thenItShows({ loaded: true, listed: [2, undefined] });
  });

  it('should_keep_no_session_when_the_token_is_removed', async () => {
    const api = await new ProgressOwnerTestingApi()
      .givenASignedInPlayer(SessionMother.ada())
      .whenTheTokenIsRemoved(SessionMother.ada());

    api.thenThereIsNoSession();
  });

  // Issue #581: a device that signed in under #45 kept a session of version 1. It still names
  // the owner, so the user sees the progress of the account.
  it('should_show_the_progress_of_the_user_when_the_device_kept_a_session_of_version_1', async () => {
    const api = await new ProgressOwnerTestingApi()
      .givenTheDeviceKeepsTheSessionText(
        JSON.stringify({ version: 1, userId: ADA_ID, token: 'token-of-ada' }),
      )
      .givenTheSavedProgressOfTheUser(ADA_ID, wonFit(2, 'fit-01'))
      .whenTheDeviceShowsHexaFit();

    api.thenItShows({ loaded: true, listed: [2, undefined] });
  });

  // Issue #581: a kept session that the manager cannot read names no owner, so the device shows
  // the anonymous progress and no use case fails.
  it('should_show_the_anonymous_progress_when_the_kept_session_cannot_be_read', async () => {
    const api = await new ProgressOwnerTestingApi()
      .givenTheDeviceKeepsTheSessionText('not json')
      .givenAProgressSavedWithNoAccount(wonFit(3, 'fit-01'))
      .whenTheDeviceShowsHexaFit();

    api.thenItShows({ loaded: true, listed: [3, undefined] });
  });
});
