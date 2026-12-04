import { createAudioPlayer, type AudioPlayer, type AudioSource } from 'expo-audio';

import { soundFiles, type SoundFiles } from './sound-files';
import type { SoundEffect, SoundPlayer } from './sound-player';

// The native sound driver (#50): it plays the files of the app with `expo-audio`.
// It builds one native player for each file, the first time it plays that file. A sound with no
// file plays nothing. The players live as long as the app, so nothing releases them.
// It keeps the default audio mode of `expo-audio`, which plays no sound in the background.
export class DeviceSoundPlayer implements SoundPlayer {
  private music: AudioPlayer | undefined;
  private readonly effects = new Map<SoundEffect, AudioPlayer>();

  constructor(private readonly files: SoundFiles = soundFiles) {}

  play(effect: SoundEffect): void {
    const source = this.files.effects[effect];
    if (source === undefined) return;
    const player = this.effects.get(effect) ?? this.newEffect(effect, source);
    // A player stays at the end of its file after it plays, so each play starts again from 0.
    void player.seekTo(0).catch(() => undefined);
    player.play();
  }

  playMusic(): void {
    if (this.files.music === undefined) return;
    this.music ??= loopingPlayer(this.files.music);
    this.music.play();
  }

  silence(): void {
    this.music?.pause();
    for (const player of this.effects.values()) player.pause();
  }

  private newEffect(effect: SoundEffect, source: AudioSource): AudioPlayer {
    const player = createAudioPlayer(source);
    this.effects.set(effect, player);
    return player;
  }
}

function loopingPlayer(source: AudioSource): AudioPlayer {
  const player = createAudioPlayer(source);
  player.loop = true;
  return player;
}
