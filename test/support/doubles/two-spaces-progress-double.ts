import type { AnonymousProgress } from '../../../src/application/ports/anonymous-progress';
import { ProgressOwner } from '../../../src/application/ports/progress-owner';
import type { ProgressRepository } from '../../../src/application/ports/progress-repository';
import { GameProgress } from '../../../src/domain/progress/game-progress';
import type { GameId } from '../../../src/domain/shared/game-id';
import { userIdOfOwner } from '../application/session-parts';
import { ProgressMother } from '../mothers/progress-mother';

// A double of the two roles of the progress repository (issue #495): the progress of the account
// and the anonymous progress of one game. It records the owner of each load and update.
export class TwoSpacesProgressDouble implements ProgressRepository, AnonymousProgress {
  private own: GameProgress | undefined;
  private anonymous: GameProgress | undefined;
  private readonly asked: (string | undefined)[] = [];
  private savesFail = false;

  keepOwn(progress: GameProgress): void {
    this.own = progress;
  }

  keepAnonymous(progress: GameProgress): void {
    this.anonymous = progress;
  }

  // Makes each save throw, as a full disk does.
  failSaves(): void {
    this.savesFail = true;
  }

  owner(): Promise<ProgressOwner> {
    return Promise.resolve(ProgressOwner.anonymous);
  }

  load(owner: ProgressOwner): Promise<GameProgress | undefined> {
    this.asked.push(userIdOfOwner(owner));
    return Promise.resolve(this.own);
  }

  update(
    owner: ProgressOwner,
    gameId: GameId,
    change: (progress: GameProgress) => void,
  ): Promise<void> {
    this.asked.push(userIdOfOwner(owner));
    const progress =
      this.own === undefined ? GameProgress.start(gameId) : ProgressMother.copyOf(this.own);
    change(progress);
    if (this.savesFail) return Promise.reject(new Error('disk full'));
    this.own = progress;
    return Promise.resolve();
  }

  // The anonymous progress stays when the save of the merge throws.
  async mergeAnonymousInto(owner: ProgressOwner, gameId: GameId): Promise<void> {
    const anonymous = this.anonymous;
    if (anonymous === undefined) return;
    await this.update(owner, gameId, (progress) => progress.mergeWith(anonymous));
    this.anonymous = undefined;
  }

  ownProgress(): GameProgress | undefined {
    return this.own;
  }

  anonymousProgress(): GameProgress | undefined {
    return this.anonymous;
  }

  owners(): readonly (string | undefined)[] {
    return this.asked;
  }
}
