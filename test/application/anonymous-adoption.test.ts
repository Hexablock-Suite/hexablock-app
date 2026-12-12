/** @jest-environment node */
import { FailureCode } from '../../src/application/result';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { SessionMother } from '../support/mothers/session-mother';
import { ProgressOwnerTestingApi } from '../support/testing-api/saved-progress/progress-owner-testing-api';
import { ProgressMother } from '../support/mothers/progress-mother';
import { AnonymousAdoptionTestingApi } from '../support/testing-api/progress/anonymous-adoption-testing-api';

// Issue #565 (MRG-04): who adopts the anonymous progress. The service `AnonymousAdoption` is the
// one entry of the rule, and a read of the progress writes nothing. The cases run the real local
// repository and the real session manager over stores in memory.

const LINES = GameIdMother.lines();
const FIT = GameIdMother.fit();
const ADA = SessionMother.ada();

describe('the adoption of the anonymous progress', () => {
  it('should_adopt_the_anonymous_progress_when_the_app_starts_and_the_user_has_no_stored_progress', async () => {
    const api = await new AnonymousAdoptionTestingApi()
      .givenAScoreWithNoAccount(LINES, 40)
      .givenAScoreWithNoAccount(FIT, 25)
      .givenASignedInPlayer(ADA)
      .whenTheAppStarts();

    api
      .thenItSucceeds()
      .thenTheAccountHoldsTheScore(LINES, 40)
      .thenTheAccountHoldsTheScore(FIT, 25)
      .thenTheAnonymousProgressIs(LINES, false)
      .thenTheAnonymousProgressIs(FIT, false);
  });

  it('should_adopt_nothing_when_the_app_starts_and_the_user_has_stored_progress', async () => {
    const api = await new AnonymousAdoptionTestingApi()
      .givenAScoreOfTheAccount(LINES, 10)
      .givenAScoreWithNoAccount(LINES, 40)
      .givenASignedInPlayer(ADA)
      .whenTheAppStarts();

    api
      .thenItSucceeds()
      .thenTheAccountHoldsTheScore(LINES, 10)
      .thenTheAnonymousProgressIs(LINES, true)
      .thenNothingIsWritten();
  });

  it('should_adopt_nothing_when_the_owner_is_anonymous', async () => {
    const api = await new AnonymousAdoptionTestingApi()
      .givenAScoreWithNoAccount(LINES, 40)
      .whenTheAppStarts();

    api
      .thenItSucceeds()
      .thenTheAccountHoldsTheScore(LINES, undefined)
      .thenTheAnonymousProgressIs(LINES, true)
      .thenNothingIsWritten();
  });

  it('should_answer_a_failure_and_keep_the_anonymous_progress_when_the_store_refuses_the_adoption', async () => {
    const api = await new AnonymousAdoptionTestingApi()
      .givenAScoreWithNoAccount(LINES, 40)
      .givenASignedInPlayer(ADA)
      .givenAStoreThatRefusesWrites()
      .whenTheAppStarts();

    api
      .thenItFailsWith(FailureCode.saveFailed)
      .thenTheAccountHoldsTheScore(LINES, undefined)
      .thenTheAnonymousProgressIs(LINES, true);
  });

  it('should_adopt_the_other_games_when_the_adoption_of_one_game_fails', async () => {
    const api = await new AnonymousAdoptionTestingApi()
      .givenAScoreWithNoAccount(LINES, 40)
      .givenAScoreWithNoAccount(FIT, 25)
      .givenASignedInPlayer(ADA)
      .givenAFullDiskForTheProgressOfTheAccount(LINES)
      .whenTheAppStarts();

    api
      .thenItFailsWith(FailureCode.saveFailed)
      .thenTheAnonymousProgressIs(LINES, true)
      .thenTheAccountHoldsTheScore(FIT, 25)
      .thenTheAnonymousProgressIs(FIT, false);
  });

  it('should_merge_the_anonymous_progress_of_each_game_when_a_session_opens', async () => {
    const api = await new AnonymousAdoptionTestingApi()
      .givenAScoreWithNoAccount(LINES, 40)
      .givenAScoreWithNoAccount(FIT, 25)
      .whenThePlayerLogsIn();

    api
      .thenItSucceeds()
      .thenTheAccountHoldsTheScore(LINES, 40)
      .thenTheAccountHoldsTheScore(FIT, 25)
      .thenTheAnonymousProgressIs(LINES, false)
      .thenTheAnonymousProgressIs(FIT, false);
  });

  // The first screen of a signed-in player reads the adopted progress, as before #565.
  // The before/start/after sequence is an approved ordered exception:
  // https://github.com/Hexablock-Suite/hexablock-app/issues/637#issuecomment-7644475463
  it('should_show_the_adopted_progress_when_the_levels_are_listed_after_the_app_start', async () => {
    const api = await new ProgressOwnerTestingApi()
      .givenAProgressSavedWithNoAccount(ProgressMother.won(FIT, 3, 'fit-01'))
      .givenASignedInPlayer(ADA)
      .whenTheDeviceShowsHexaFit();
    api.thenItShows({ loaded: false, listed: [undefined, undefined] });

    await api.whenTheAppStarts();
    await api.whenTheDeviceShowsHexaFit();

    api.thenItShows({ loaded: true, listed: [3, undefined] });
  });

  it('should_write_nothing_when_the_progress_is_only_read', async () => {
    const api = await new AnonymousAdoptionTestingApi()
      .givenAScoreWithNoAccount(LINES, 40)
      .givenASignedInPlayer(ADA)
      .whenTheProgressIsLoaded(LINES);

    api
      .thenItSucceedsWith(undefined)
      .thenNothingIsWritten()
      .thenTheAccountHoldsTheScore(LINES, undefined)
      .thenTheAnonymousProgressIs(LINES, true);
  });
});
