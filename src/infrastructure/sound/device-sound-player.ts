import { createAudioPlayer, type AudioPlayer, type AudioSource } from 'expo-audio';

import { soundFiles, type SoundFiles } from './sound-files';
import type { SoundEffect, SoundPlayer } from './sound-player';

// The players of one effect. One turn can play the same effect more than once, as two stacks
// cleared in one sort, so each play takes the next player and does not cut the one before.
const PLAYERS_PER_EFFECT = 3;

// The native sound driver (#50): it plays the files of the app with `expo-audio`.
// It builds every player at its first `play()` or `playMusic()`, never in its constructor: the
// server render of the web (`web.output: "static"`) runs in Node, which has no `Audio`, and
// `CompositionRootProvider` builds this driver during that render (#690). The first call comes
// from `loadSettings()` in an effect, so on the phone, with the sound on, each file is loaded
// before the first move. A muted app builds them when the sound is set on.
// A sound with no file plays nothing. The players live as long as the app, so nothing releases
// them. It keeps the default audio mode of `expo-audio`, which plays no sound in the background.
export class DeviceSoundPlayer implements SoundPlayer {
  private players: Players | undefined;
  // Each `silence()` adds one. A play whose rewind ends after a silence then stays silent.
  private silences = 0;

  constructor(private readonly files: SoundFiles = soundFiles) {}

  play(effect: SoundEffect): void {
    const player = this.built().effects.get(effect)?.next();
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
    this.built().music?.play();
  }

  // Players not built yet play nothing, so a silence builds none.
  silence(): void {
    this.silences += 1;
    this.players?.music?.pause();
    for (const players of this.players?.effects.values() ?? []) players.pause();
  }

  private built(): Players {
    this.players ??= buildPlayers(this.files);
    return this.players;
  }
}

// Every player of the app: the music and the players of each effect.
interface Players {
  readonly music: AudioPlayer | undefined;
  readonly effects: ReadonlyMap<SoundEffect, EffectPlayers>;
}

function buildPlayers(files: SoundFiles): Players {
  const effects = new Map<SoundEffect, EffectPlayers>();
  for (const [effect, source] of Object.entries(files.effects) as [SoundEffect, AudioSource][]) {
    effects.set(effect, new EffectPlayers(source));
  }
  return { music: files.music === undefined ? undefined : loopingPlayer(files.music), effects };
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
