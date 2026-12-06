import { createAudioPlayer, type AudioPlayer, type AudioSource } from 'expo-audio';

import { soundFiles, type SoundFiles } from './sound-files';
import type { SoundEffect, SoundPlayer } from './sound-player';

// The players of one effect. One turn can play the same effect more than once, as two stacks
// cleared in one sort, so each play takes the next player and does not cut the one before.
const PLAYERS_PER_EFFECT = 3;

// The native sound driver (#50): it plays the files of the app with `expo-audio`.
// It builds every player when the app starts, so each file is loaded before the first move.
// A sound with no file plays nothing. The players live as long as the app, so nothing releases
// them. It keeps the default audio mode of `expo-audio`, which plays no sound in the background.
export class DeviceSoundPlayer implements SoundPlayer {
  private readonly music: AudioPlayer | undefined;
  private readonly effects = new Map<SoundEffect, EffectPlayers>();
  // Each `silence()` adds one. A play whose rewind ends after a silence then stays silent.
  private silences = 0;

  constructor(files: SoundFiles = soundFiles) {
    this.music = files.music === undefined ? undefined : loopingPlayer(files.music);
    for (const [effect, source] of Object.entries(files.effects) as [SoundEffect, AudioSource][]) {
      this.effects.set(effect, new EffectPlayers(source));
    }
  }

  play(effect: SoundEffect): void {
    const player = this.effects.get(effect)?.next();
    if (player === undefined) return;
    const silences = this.silences;
    // A player stays at the end of its file after it plays. `seekTo` is asynchronous, and a
    // `play()` sent before it ends starts at the end and sounds nothing, so the play waits.
    void player
      .seekTo(0)
      .then(() => {
        if (silences === this.silences) player.play();
      })
      .catch(() => undefined);
  }

  playMusic(): void {
    this.music?.play();
  }

  silence(): void {
    this.silences += 1;
    this.music?.pause();
    for (const players of this.effects.values()) players.pause();
  }
}

// The players of one effect, used in turn.
class EffectPlayers {
  private readonly players: AudioPlayer[];
  private turn = 0;

  constructor(source: AudioSource) {
    this.players = Array.from({ length: PLAYERS_PER_EFFECT }, () => createAudioPlayer(source));
  }

  next(): AudioPlayer {
    const player = this.players[this.turn];
    this.turn = (this.turn + 1) % this.players.length;
    return player;
  }

  pause(): void {
    for (const player of this.players) player.pause();
  }
}

function loopingPlayer(source: AudioSource): AudioPlayer {
  const player = createAudioPlayer(source);
  player.loop = true;
  return player;
}
