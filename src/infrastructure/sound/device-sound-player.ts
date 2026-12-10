import {
  createAudioPlayer,
  type AudioPlayer,
  type AudioSource,
  type AudioStatus,
} from 'expo-audio';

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
// The music plays only on a loaded player: a player still loading plays when its status says it
// has loaded, unless a `silence()` came first. In the browser the music starts after the first
// touch.
// A sound with no file plays nothing. The players live as long as the app, so nothing releases
// them. It keeps the default audio mode of `expo-audio`, which plays no sound in the background.
// Source: AI (Claude Code) wrote the players of an effect, used in turn, and the wait for
// `seekTo(0)`, after a check on an iPhone found the effects silent. The record names no outside
// source (docs/ai-usage-log.md, row of 2026-12-06, #50).
export class DeviceSoundPlayer implements SoundPlayer {
  private players: Players | undefined;
  // Each `silence()` adds one. A play whose rewind ends after a silence then stays silent.
  private silences = 0;
  // The music should sound: set by `playMusic()`, cleared by `silence()`.
  private musicWanted = false;
  // The wait for the music player to load, while one is open.
  private musicLoad: { remove(): void } | undefined;

  constructor(private readonly files: SoundFiles = soundFiles) {}

  play(effect: SoundEffect): void {
    const player = this.built().effects.get(effect)?.next();
    this.restartRefusedMusic();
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
    this.musicWanted = true;
    const music = this.built().music;
    if (music === undefined) return;
    if (music.isLoaded) music.play();
    else this.playWhenLoaded(music);
  }

  // Players not built yet play nothing, so a silence builds none.
  silence(): void {
    this.silences += 1;
    this.musicWanted = false;
    this.players?.music?.pause();
    for (const players of this.players?.effects.values() ?? []) players.pause();
  }

  // One wait at most: a second `playMusic()` before the load adds no second play.
  private playWhenLoaded(music: AudioPlayer): void {
    if (this.musicLoad !== undefined) return;
    this.musicLoad = music.addListener('playbackStatusUpdate', (status: AudioStatus) => {
      if (!status.isLoaded) return;
      this.musicLoad?.remove();
      this.musicLoad = undefined;
      if (this.musicWanted) music.play();
    });
  }

  // A browser refuses a play before the first touch of the page, so the music that should sound
  // and does not starts again with the next sound, which a touch has played (#695).
  private restartRefusedMusic(): void {
    const music = this.players?.music;
    if (this.musicWanted && music?.isLoaded === true && !music.playing) music.play();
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
