// Renders the sounds of the app as WAV files under assets/audio/ (#50, APP-FR-10).
// The recipes copy the Web Audio synthesis of the team prototype (`src/infra/audio.ts`): notes
// of a sine, triangle or square oscillator with an exponential envelope, through a master gain
// of 0.6.
// No dependency: it writes mono, 16-bit, 44 100 Hz PCM. Run it with `pnpm sounds:generate`.
// The output is deterministic, so a second run writes the same bytes.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SAMPLE_RATE = 44100;
const MASTER_GAIN = 0.6;
const FLOOR = 0.0001;
const ATTACK = 0.01;
const TAIL = 0.02;
// One gain for every file keeps the music as quiet against the effects as in the prototype.
// The loudest sample of all the files lands here, below full scale, so no sample clips.
const PEAK = 0.9;
const C5 = 523.25;

const semi = (n) => C5 * Math.pow(2, n / 12);

const waves = {
  sine: (phase) => Math.sin(2 * Math.PI * phase),
  triangle: (phase) => 4 * Math.abs(phase - Math.floor(phase + 0.75) + 0.25) - 1,
  square: (phase, freq) => bandLimitedSquare(phase, freq),
};

// The square wave of Web Audio has no partial above the Nyquist frequency, so this one adds the
// odd harmonics of the Fourier series below it. A naive square would alias.
function bandLimitedSquare(phase, freq) {
  let sum = 0;
  for (let k = 1; k * freq < SAMPLE_RATE / 2; k += 2) sum += Math.sin(2 * Math.PI * k * phase) / k;
  return (4 / Math.PI) * sum;
}

// `tone(freq, start, dur, type, vol)` of the prototype, written into the float buffer `out`.
// The gain goes from 0.0001 to `vol` in 10 ms and back to 0.0001 at `dur`, both exponential.
// The oscillator runs 20 ms after `dur`. A note that passes the end of the buffer wraps to the
// start (`wrap`), so a loop has no cut: the tail of the last notes adds to the first ones.
function tone(out, wrap, freq, start, dur, type, vol) {
  const first = Math.round(start * SAMPLE_RATE);
  const count = Math.round((dur + TAIL) * SAMPLE_RATE);
  for (let i = 0; i < count; i++) {
    const t = i / SAMPLE_RATE;
    const gain =
      t < ATTACK
        ? FLOOR * Math.pow(vol / FLOOR, t / ATTACK)
        : t < dur
          ? vol * Math.pow(FLOOR / vol, (t - ATTACK) / (dur - ATTACK))
          : FLOOR;
    const sample = waves[type](freq * t, freq) * gain * MASTER_GAIN;
    let at = first + i;
    if (at >= out.length) {
      if (!wrap) continue;
      at %= out.length;
    }
    out[at] += sample;
  }
}

function buffer(seconds) {
  return new Float64Array(Math.round(seconds * SAMPLE_RATE));
}

function effect(length, notes) {
  const out = buffer(length);
  for (const [freq, start, dur, type, vol] of notes) tone(out, false, freq, start, dur, type, vol);
  return out;
}

// `clear` with param 2: the first four notes of the arpeggio.
const linesCleared = () =>
  effect(
    0.6,
    [0, 4, 7, 12].map((step, i) => [semi(step), i * 0.06, 0.18, 'triangle', 0.16]),
  );

// `merge` with param 8: the tile that the merge creates is 8, so n = log2(8) = 3.
const tileMerged = () => effect(0.4, [[220 * Math.pow(2, 3 / 5), 0, 0.14, 'sine', 0.2]]);

// `goal`.
const stackCleared = () =>
  effect(
    0.6,
    [0, 7, 12].map((step, i) => [semi(step + 5), i * 0.07, 0.25, 'triangle', 0.16]),
  );

// `win`.
const victory = () =>
  effect(
    1.2,
    [0, 4, 7, 12, 16].map((step, i) => [semi(step), i * 0.11, 0.3, 'triangle', 0.18]),
  );

// `lose`.
const defeat = () =>
  effect(
    1.0,
    [7, 3, 0, -5].map((step, i) => [semi(step - 12), i * 0.16, 0.3, 'sine', 0.18]),
  );

// `tap`: the press of a button.
const tap = () => effect(0.1, [[880, 0, 0.05, 'square', 0.05]]);

// `place`: a piece, a fitted piece or a stack that lands on the board (#294).
const place = () =>
  effect(0.2, [
    [196, 0, 0.12, 'triangle', 0.22],
    [294, 0.02, 0.08, 'sine', 0.1],
  ]);

// `invalid`: a drop on a red place or a move that the rules reject (#294).
const invalid = () =>
  effect(0.25, [
    [150, 0, 0.12, 'square', 0.06],
    [130, 0.08, 0.12, 'square', 0.06],
  ]);

// The `MELODY` loop: 16 notes, one every 420 ms, with the low note on every fourth one.
const MELODY = [0, 4, 7, 9, 7, 4, 2, 4, 0, 4, 7, 12, 9, 7, 4, 2];
const NOTE_MS = 420;

function musicLoop() {
  const out = buffer((MELODY.length * NOTE_MS) / 1000);
  MELODY.forEach((n, i) => {
    const start = (i * NOTE_MS) / 1000;
    tone(out, true, semi(n - 12), start, 0.5, 'sine', 0.035);
    if (i % 4 === 0) tone(out, true, semi(n - 24), start, 0.9, 'sine', 0.03);
  });
  return out;
}

function wav(samples, gain) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((sample, i) => data.writeInt16LE(Math.round(sample * gain * 32767), i * 2));
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16); // size of the fmt block
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * 2, 28); // bytes per second
  header.writeUInt16LE(2, 32); // bytes per frame
  header.writeUInt16LE(16, 34); // bits per sample
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

const sounds = {
  'lines-cleared': linesCleared(),
  'tile-merged': tileMerged(),
  'stack-cleared': stackCleared(),
  victory: victory(),
  defeat: defeat(),
  tap: tap(),
  place: place(),
  invalid: invalid(),
  'music-loop': musicLoop(),
};

let loudest = 0;
for (const samples of Object.values(sounds)) {
  for (const sample of samples) loudest = Math.max(loudest, Math.abs(sample));
}
const gain = PEAK / loudest;

const folder = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'audio');
mkdirSync(folder, { recursive: true });
for (const [name, samples] of Object.entries(sounds)) {
  writeFileSync(join(folder, `${name}.wav`), wav(samples, gain));
  console.log(`${name}.wav: ${(samples.length / SAMPLE_RATE).toFixed(2)} s`);
}
console.log(`gain ${gain.toFixed(3)} on every file, loudest sample ${PEAK}`);
