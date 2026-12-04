// Output port of the sound (APP-FR-10, view 4.3, issue #50). `LoadSettings` and `UpdateSettings`
// set it from the muted flag of the settings. `AudioManager` of layer 4 implements it.
export interface SoundSwitch {
  // Silences the sound effects and the music together, or lets them play again.
  // An implementation never throws: a sound that fails must not fail the settings.
  setMuted(muted: boolean): void;
}
