import type { GameId } from '../../domain/shared/game-id';
import { Stars } from '../../domain/progress/stars';
import type { TopologyId } from '../../domain/shared/topology-id';
import { Result } from '../result';
import type { UseCase } from '../use-case';
import type { LevelList } from './level-summary';
import type { ListLevelsRequest } from './list-levels';

// The request of `CountStars`: the games of the map and the figure that the player chose.
export interface CountStarsRequest {
  readonly gameIds: readonly GameId[];
  readonly figure: TopologyId;
}

// The plain response model of `CountStars`: the total of the stars that the games keep on the figure.
export interface StarTotal {
  readonly stars: Stars;
}

// Counts the stars of the whole map (STA-08, issue #712): the sum, over the games of its request,
// of the stars that `ListLevels` gives for the chosen figure (STA-07). So the total of the map
// has one owner in layer 2, and the presenter of layer 3 only gives it a format. A change of the
// meaning of a zone edits `ListLevels` and this use case, not the presenter.
// It asks `ListLevels` once for each game. A game whose list fails adds no stars, because the
// `LoggingAspect` of the root already logged that failure. A request with no game gives zero.
export class CountStars implements UseCase<CountStarsRequest, StarTotal> {
  constructor(private readonly listLevels: UseCase<ListLevelsRequest, LevelList>) {}

  async execute(request: CountStarsRequest): Promise<Result<StarTotal>> {
    const { figure } = request;
    const lists = await Promise.all(
      request.gameIds.map((gameId) => this.listLevels.execute({ gameId, figure })),
    );
    const stars = lists.reduce(
      (total, list) => (list.ok ? total.plus(list.value.stars) : total),
      Stars.of(0),
    );
    return Result.success({ stars });
  }
}
