/** @jest-environment node */
import { LevelOfMatchTestingApi } from '../support/testing-api/game/level-of-match-testing-api';

// Issue #180 (decision 61, D26): the root of a match keeps the optional `LevelId` of its match,
// and `moveResultOf()` puts it in `MoveResult` with the move count of the level photo.
// A game with no levels has neither. The tests run the real `LevelGameFactories`, as the
// composition root does, over an invented level, so no case reads a bundled level (#639).

const fitGame = () => new LevelOfMatchTestingApi().givenAFitGameOverAnInventedLevel();

describe('the level of a match', () => {
  it('should_carry_the_level_id_when_a_level_starts', async () => {
    const api = await fitGame().whenTheLevelStarts('fit-01');

    api.thenTheAnswerCarriesTheLevel('fit-01');
  });

  it('should_count_no_move_when_a_level_starts', async () => {
    const api = await fitGame().whenTheLevelStarts('fit-01');

    api.thenTheAnswerCountsMoves(0);
  });

  it('should_carry_the_level_id_when_a_move_of_the_level_is_played', async () => {
    const api = await fitGame().givenTheLevelStarted('fit-01').whenTheFirstWitnessMoveIsPlayed();

    api.thenTheAnswerCarriesTheLevel('fit-01');
  });

  it('should_count_one_move_when_the_first_move_of_the_level_is_played', async () => {
    const api = await fitGame().givenTheLevelStarted('fit-01').whenTheFirstWitnessMoveIsPlayed();

    api.thenTheAnswerCountsMoves(1);
  });

  // Undo and redo never touch the level of the match (decision 61).
  it('should_keep_the_level_id_when_the_player_undoes_a_move_of_the_level', async () => {
    const api = await fitGame()
      .givenTheLevelStartedWithItsFirstMove('fit-01')
      .whenTheMoveIsUndone();

    api.thenTheAnswerCarriesTheLevel('fit-01').thenTheAnswerCountsMoves(0);
  });

  // A start with no level id uses the registered factory, which names no level.
  it('should_carry_the_move_count_and_no_level_id_when_a_game_with_levels_starts_with_no_level', async () => {
    const api = await fitGame().whenAGameStartsWithNoLevel();

    api.thenTheAnswerHasNoLevelMember().thenTheAnswerCountsMoves(0);
  });

  // Lines counts no moves and has no levels (D26), so its response has neither member.
  it('should_carry_neither_a_level_id_nor_a_move_count_when_a_game_with_no_levels_starts', async () => {
    const api = await new LevelOfMatchTestingApi().givenALinesGame().whenAGameStartsWithNoLevel();

    api.thenTheAnswerHasNeitherALevelNorAMoveCount();
  });
});
