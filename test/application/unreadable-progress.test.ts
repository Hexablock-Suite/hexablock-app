/** @jest-environment node */
import { Result } from '../../src/application/result';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { SessionMother } from '../support/mothers/session-mother';
import { UnreadableProgressTestingApi } from '../support/testing-api/saved-progress/unreadable-progress-testing-api';

// Issue #474 (MRG-06): the progress of the player with no account that the device cannot read is
// set aside and logged, and it never blocks a player. The cases enter through `LoadProgress`,
// `SaveProgress`, `Login` and `SyncProgress`, with the real local repository over a store in
// memory. A broken record under the key of a user is out of scope: the repository still fails.

const LINES = GameIdMother.lines();
const MERGE = GameIdMother.merge();
const ADA = SessionMother.ada();
const NOT_JSON = 'not json';
const UNKNOWN_VERSION = '{"version":2,"levels":[]}';

describe('the progress of the player with no account that the device cannot read (MRG-06)', () => {
  it('should_save_and_read_the_user_progress_when_the_anonymous_record_is_not_json', async () => {
    const api = await new UnreadableProgressTestingApi()
      .givenASignedInPlayer(ADA)
      .givenTheStoredText(LINES, NOT_JSON)
      .givenTheAppHasStarted()
      .whenAScoreIsSaved(LINES, 36);

    await api.thenItSucceeds().thenTheLoadedHighScoreIs(LINES, 36);
    api.thenTheTextSetAsideIs(LINES, NOT_JSON).thenTheStoredTextIs(LINES, undefined);
  });

  it('should_save_and_read_the_progress_when_a_player_with_no_account_has_a_broken_record', async () => {
    const api = await new UnreadableProgressTestingApi()
      .givenTheStoredText(LINES, NOT_JSON)
      .whenAScoreIsSaved(LINES, 36);

    await api.thenItSucceeds().thenTheLoadedHighScoreIs(LINES, 36);
    api.thenTheTextSetAsideIs(LINES, NOT_JSON);
  });

  it('should_keep_the_old_text_apart_and_log_one_entry_when_the_anonymous_record_has_an_unknown_version', async () => {
    const api = await new UnreadableProgressTestingApi()
      .givenTheStoredText(LINES, UNKNOWN_VERSION)
      .whenTheProgressIsLoaded(LINES);

    api
      .thenTheAnswerIs(Result.success(undefined))
      .thenTheTextSetAsideIs(LINES, UNKNOWN_VERSION)
      .thenTheStoredTextIs(LINES, undefined)
      .thenTheLogHasFailuresOf('load-failed');
  });

  it('should_keep_only_the_last_text_apart_when_a_second_record_breaks', async () => {
    const api = new UnreadableProgressTestingApi()
      .givenTheTextSetAside(LINES, 'the first broken text')
      .givenTheStoredText(LINES, NOT_JSON);

    await api.whenTheProgressIsLoaded(LINES);

    api.thenTheTextSetAsideIs(LINES, NOT_JSON).thenTheLogHasFailuresOf('load-failed');
  });

  it('should_fail_and_keep_the_record_when_the_store_cannot_be_read', async () => {
    const api = new UnreadableProgressTestingApi()
      .givenTheStoredText(LINES, NOT_JSON)
      .givenAStoreThatCannotBeRead();

    await api.whenTheProgressIsLoaded(LINES);

    api
      .thenItFailsWith('load-failed')
      .thenTheStoredTextIs(LINES, NOT_JSON)
      .thenTheTextSetAsideIs(LINES, undefined)
      .thenTheLogHasFailuresOf();
  });

  it('should_fail_and_keep_the_record_when_the_copy_cannot_be_written', async () => {
    const api = new UnreadableProgressTestingApi()
      .givenTheStoredText(LINES, NOT_JSON)
      .givenAStoreThatRefusesWrites();

    await api.whenTheProgressIsLoaded(LINES);

    api
      .thenItFailsWith('load-failed')
      .thenTheStoredTextIs(LINES, NOT_JSON)
      .thenTheTextSetAsideIs(LINES, undefined)
      .thenTheLogHasFailuresOf();
  });

  it('should_fail_to_load_and_keep_the_record_when_the_record_of_a_user_cannot_be_read', async () => {
    const api = await new UnreadableProgressTestingApi()
      .givenASignedInPlayer(ADA)
      .givenTheStoredText(LINES, NOT_JSON, ADA)
      .whenTheProgressIsLoaded(LINES);

    api
      .thenItFailsWith('load-failed')
      .thenTheStoredTextIs(LINES, NOT_JSON, ADA)
      .thenTheTextSetAsideIs(LINES, undefined)
      .thenTheLogHasFailuresOf();
  });

  it('should_fail_to_save_and_keep_the_record_when_the_record_of_a_user_cannot_be_read', async () => {
    const api = await new UnreadableProgressTestingApi()
      .givenASignedInPlayer(ADA)
      .givenTheStoredText(LINES, NOT_JSON, ADA)
      .whenAScoreIsSaved(LINES, 36);

    api
      .thenItFailsWith('save-failed')
      .thenTheStoredTextIs(LINES, NOT_JSON, ADA)
      .thenTheTextSetAsideIs(LINES, undefined)
      .thenTheLogHasFailuresOf();
  });

  it('should_sign_in_when_the_anonymous_record_is_not_json', async () => {
    const api = await new UnreadableProgressTestingApi()
      .givenTheStoredText(LINES, NOT_JSON)
      .whenThePlayerLogsIn();

    api
      .thenItSucceeds()
      .thenTheTextSetAsideIs(LINES, NOT_JSON)
      .thenTheStoredTextIs(LINES, undefined)
      .thenTheLogHasFailuresOf('load-failed');
  });

  it('should_sync_the_progress_when_the_anonymous_record_is_not_json', async () => {
    const api = await new UnreadableProgressTestingApi()
      .givenASignedInPlayer(ADA)
      .givenTheStoredText(MERGE, NOT_JSON)
      .whenTheProgressIsSynced(MERGE);

    api
      .thenItSucceeds()
      .thenTheSentGamesAre(MERGE)
      .thenTheTextSetAsideIs(MERGE, NOT_JSON)
      .thenTheStoredTextIs(MERGE, undefined)
      .thenTheLogHasFailuresOf('load-failed');
  });
});
