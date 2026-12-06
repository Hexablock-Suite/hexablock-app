import type { ListLevelsRequest } from '../application/levels/list-levels';
import type { LevelList, LevelSummary } from '../application/levels/level-summary';
import type { Result } from '../application/result';
import type { UseCase } from '../application/use-case';
import type { LevelId } from '../domain/progress/level-id';
import { LevelStatus } from '../domain/progress/level-status';
import { valueOf } from './delivered';
import type { TextKey, Texts } from './texts/text-catalog';

// One level on the level selector (#173).
export interface LevelChoice {
  // The text of the `LevelId` of the level. The screen opens the game route with it.
  readonly id: string;
  // The name of the level from its place in the list, for example «Nivel 2».
  readonly name: string;
  // The number that `name` shows. The screen opens the leaderboard of the level with it (#482).
  // A level of the unavailable section has no place in the list, so it has no number.
  readonly levelNumber?: number;
  // The text of the status of the level, for example «Bloqueado».
  readonly status: string;
  // Whether the level is completed. The screen draws a completed level in its own color.
  readonly completed: boolean;
  // Whether a press starts the level. A locked level does not start.
  readonly playable: boolean;
  // The stars of a completed level as one text, for example «Estrellas 2».
  // It exists only for a completed level.
  readonly stars?: string;
  // The number of those stars, which the level tile draws (#679). It exists only with `stars`.
  readonly starCount?: number;
  // The label of the button that opens the leaderboard of the level (#47).
  // It exists only for a level that `ListLevels` says offers its leaderboard (LEA-05).
  readonly leaderboard?: string;
}

// The section of the unavailable levels of the game (#307): its title and one choice per level.
// Each choice names its level by its id, says that the level is not available, and does not start.
export interface UnavailableSection {
  readonly title: string;
  readonly levels: readonly LevelChoice[];
}

// The view model of the level selector (MVP, layers.md, issue #173). It is plain data
// that the presenter builds again after the answer of `ListLevels`.
export interface LevelSelectorViewModel {
  readonly title: string;
  // The label of the button that goes back to the map.
  readonly back: string;
  // The levels of the game on the chosen figure, in the order of the list. The list is empty
  // until the first successful answer.
  readonly levels: readonly LevelChoice[];
  // The loading text. It exists only before the first answer.
  readonly loading?: string;
  // The text of a successful answer with no level. The screen shows it in place of the list.
  readonly empty?: string;
  // The text of a failed answer. A later success clears it.
  readonly error?: string;
  // The unavailable levels of the game, after the levels (#307). It exists only when the game has
  // one. A failed answer keeps the section of the answer before it.
  readonly unavailable?: UnavailableSection;
}

// The view of MVP: the screen that shows each new view model.
export interface LevelSelectorView {
  show(model: LevelSelectorViewModel): void;
}

// The catalog key of the text of each status. The table reads no rule of a status:
// `ListLevels` gives the status of each level, and `LevelStatus.ofFigure()` holds the rule.
const STATUS_TEXTS: readonly (readonly [LevelStatus, TextKey])[] = [
  [LevelStatus.completed, 'levels.status.completed'],
  [LevelStatus.open, 'levels.status.open'],
  [LevelStatus.locked, 'levels.status.locked'],
];

// The presenter of the level selector (MVP, issue #173, APP-FR-02). It lives in layer 3 and
// imports no React. It calls `ListLevels` through the `UseCase` input port (decision 9), so it
// never sees a concrete use case. It asks for the levels of the game and the figure of
// `request`, and it reads only the plain `LevelSummary` list.
// The screen shows each level as completed, open or locked, from the `LevelStatus` that
// `ListLevels` gives: the presenter compares the status with `equals()` to find its text.
// A completed level and an open level start; a locked level does not. The presenter is an
// adapter of the edge, so it receives the text of the level id and the number of the stars
// with `valueOf()` of `delivered.ts` (rule R-no-delivery-call, issue #408).
// A level that offers its leaderboard also carries the label of the button of that leaderboard
// (#47). `ListLevels` decides which level offers it (LEA-05, #576), so the presenter reads
// `offersLeaderboard` and checks no status for the leaderboard.
// A figure with no level gives an empty list, and the screen shows the text of no levels.
// Since #307 the presenter also shows each unavailable level of the game in its own section after
// the levels. A choice of the section names its level by its id, because the level has no place in
// the list, and shows only the text of an unavailable level, never the code of the broken rule.
// It does not start, and it has no button of a leaderboard.
// A failed `Result` never throws (decision 28): the presenter keeps its levels and shows
// the text of the failure. A view attaches to see each new view model. It sees the current one
// at once.
export class LevelSelectorPresenter {
  private model: LevelSelectorViewModel;
  private view: LevelSelectorView | undefined;

  constructor(
    private readonly listLevels: UseCase<ListLevelsRequest, LevelList>,
    private readonly request: ListLevelsRequest,
    private readonly texts: Texts,
  ) {
    this.model = {
      title: texts['levels.title'],
      back: texts['levels.back'],
      levels: [],
      loading: texts['levels.loading'],
    };
  }

  // The view sees the current view model at once, and each later one.
  attach(view: LevelSelectorView): void {
    this.view = view;
    view.show(this.model);
  }

  // The view sees no later view model.
  detach(): void {
    this.view = undefined;
  }

  viewModel(): LevelSelectorViewModel {
    return this.model;
  }

  // Reads the levels through `ListLevels`.
  async onOpen(): Promise<void> {
    this.present(await this.listLevels.execute(this.request));
  }

  private present(result: Result<LevelList>): void {
    const { title, back, levels, unavailable } = this.model;
    if (!result.ok) {
      const kept = unavailable === undefined ? {} : { unavailable };
      this.model = { title, back, levels, error: this.texts['levels.error'], ...kept };
    } else {
      const choices = result.value.levels.map((each, at) => this.choiceOf(each, at));
      const empty = choices.length === 0 ? { empty: this.texts['levels.none'] } : {};
      this.model = { title, back, levels: choices, ...empty, ...this.sectionOf(result.value) };
    }
    this.view?.show(this.model);
  }

  // The section of the unavailable levels of `list`, or nothing when the game has none (#307).
  private sectionOf(list: LevelList): { unavailable?: UnavailableSection } {
    if (list.unavailable.length === 0) return {};
    const levels = list.unavailable.map((levelId) => this.unavailableChoiceOf(levelId));
    return { unavailable: { title: this.texts['levels.unavailable'], levels } };
  }

  // The choice of the unavailable level `levelId`: it names the level by its id and does not start.
  private unavailableChoiceOf(levelId: LevelId): LevelChoice {
    const id = valueOf(levelId);
    const status = this.texts['levels.status.unavailable'];
    return { id, name: id, status, completed: false, playable: false };
  }

  // The choice of the level `summary` at the place `at` of the list.
  private choiceOf(summary: LevelSummary, at: number): LevelChoice {
    const levelNumber = at + 1;
    const choice = {
      id: valueOf(summary.levelId),
      name: `${this.texts['levels.level']} ${levelNumber}`,
      levelNumber,
      status: this.texts[statusKeyOf(summary.status)],
      completed: summary.status.equals(LevelStatus.completed),
      playable: !summary.status.equals(LevelStatus.locked),
    };
    const board = summary.offersLeaderboard ? { leaderboard: this.texts['leaderboard.open'] } : {};
    return summary.stars === undefined
      ? { ...choice, ...board }
      : {
          ...choice,
          stars: `${this.texts['levels.stars']} ${valueOf(summary.stars)}`,
          starCount: valueOf(summary.stars),
          ...board,
        };
  }
}

// The catalog key of the text of `status`.
function statusKeyOf(status: LevelStatus): TextKey {
  const entry = STATUS_TEXTS.find(([each]) => each.equals(status));
  if (entry === undefined) throw new RangeError('The level selector has no text for this status.');
  return entry[1];
}
