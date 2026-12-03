/** @jest-environment node */
import {
  LevelSelectorPresenter,
  type LevelSelectorViewModel,
} from '../../src/adapters/level-selector-presenter';
import { textCatalog } from '../../src/adapters/texts/text-catalog';
import type { ListLevelsRequest } from '../../src/application/levels/list-levels';
import type { LevelList, LevelSummary } from '../../src/application/levels/level-summary';
import { Result } from '../../src/application/result';
import type { UseCase } from '../../src/application/use-case';
import { GameId } from '../../src/domain/shared/game-id';
import { TopologyId } from '../../src/domain/shared/topology-id';
import { LevelId } from '../../src/domain/progress/level-id';
import { LevelStatus } from '../../src/domain/progress/level-status';
import { Stars } from '../../src/domain/progress/stars';

// Issue #173: `LevelSelectorPresenter` calls `ListLevels` through the `UseCase` port and turns
// the plain summaries into the view model of the level selector (MVP, layers.md). It reads
// the status of each level that `ListLevels` gives, and it holds no copy of the rule.
// Every text comes from the text catalog of one language (APP-FR-11).
// The case left waits for its rule to move to a use case (#583).

const FIT = GameId.of('hexa-fit');

// A port that answers each call with `result` and keeps each request. With more results, it
// answers the next result at each call and keeps the last one.
class AnsweringUseCase implements UseCase<ListLevelsRequest, LevelList> {
  readonly requests: ListLevelsRequest[] = [];
  private readonly later: Result<LevelList>[];

  constructor(
    private result: Result<LevelList>,
    ...later: Result<LevelList>[]
  ) {
    this.later = later;
  }

  async execute(request: ListLevelsRequest): Promise<Result<LevelList>> {
    this.requests.push(request);
    const answer = this.result;
    this.result = this.later.shift() ?? this.result;
    return answer;
  }
}

// Four levels: a completed level with two stars, a completed level with zero stars,
// an open level and a locked level.
const FOUR: LevelSummary[] = [
  {
    levelId: LevelId.of('fit-01'),
    status: LevelStatus.completed,
    offersLeaderboard: true,
    stars: Stars.of(2),
  },
  {
    levelId: LevelId.of('fit-02'),
    status: LevelStatus.completed,
    offersLeaderboard: true,
    stars: Stars.of(0),
  },
  { levelId: LevelId.of('fit-03'), status: LevelStatus.open, offersLeaderboard: false },
  { levelId: LevelId.of('fit-04'), status: LevelStatus.locked, offersLeaderboard: false },
];

// The answer of `ListLevels` with the levels `levels` and the unavailable levels `unavailable`.
function listOf(levels: LevelSummary[], unavailable: string[] = []): LevelList {
  return { levels, unavailable: unavailable.map((levelId) => LevelId.of(levelId)) };
}

// The presenter of the Fit levels of the square over one answering port, with a view that
// records each model it shows.
function presenterWith(
  result: Result<LevelList>,
  texts = textCatalog.es,
  ...later: Result<LevelList>[]
) {
  const port = new AnsweringUseCase(result, ...later);
  const presenter = new LevelSelectorPresenter(
    port,
    { gameId: FIT, figure: TopologyId.square },
    texts,
  );
  const shown: LevelSelectorViewModel[] = [];
  presenter.attach({ show: (model) => shown.push(model) });
  return { port, presenter, shown };
}

describe('LevelSelectorPresenter', () => {
  // The screen shows each level as completed, open or locked, in the order of the list,
  // with the stars of a completed level. A completed level and an open level start;
  // a locked level does not.
  it('should_show_each_level_as_completed_open_or_locked_when_the_list_answers', async () => {
    const { port, presenter, shown } = presenterWith(Result.success(listOf(FOUR)));

    await presenter.onOpen();

    expect(port.requests).toHaveLength(1);
    expect(port.requests[0].gameId.equals(FIT)).toBe(true);
    expect(port.requests[0].figure.equals(TopologyId.square)).toBe(true);
    expect(shown).toHaveLength(2);
    expect(shown[1]).toEqual({
      title: 'Niveles',
      back: 'Mapa',
      levels: [
        {
          id: 'fit-01',
          name: 'Nivel 1',
          status: 'Completado',
          completed: true,
          playable: true,
          stars: 'Estrellas 2',
          leaderboard: 'Clasificación',
        },
        {
          id: 'fit-02',
          name: 'Nivel 2',
          status: 'Completado',
          completed: true,
          playable: true,
          stars: 'Estrellas 0',
          leaderboard: 'Clasificación',
        },
        { id: 'fit-03', name: 'Nivel 3', status: 'Abierto', completed: false, playable: true },
        { id: 'fit-04', name: 'Nivel 4', status: 'Bloqueado', completed: false, playable: false },
      ],
    });
    expect(presenter.viewModel()).toBe(shown[1]);
  });
});
