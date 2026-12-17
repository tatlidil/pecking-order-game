// Procedural Web Audio: every sound is built from oscillators and one noise buffer. No audio files.
//   voices → sfx bus ─┐
//   music loop → music bus ─┴→ master → compressor → destination
import { prefs } from './prefs.ts';

let ctx: AudioContext | null = null;
let master: GainNode;
let sfxBus: GainNode;
let musicBus: GainNode;
let noise: AudioBuffer;
/** Audio may only start inside a user gesture (iOS/Chrome autoplay rules). */
let unlocked = false;

function ensure(): AudioContext | null {
  if (!unlocked) return null;
  if (ctx) {
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    return ctx;
  }
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -10;
  comp.ratio.value = 6;
  master = ctx.createGain();
  master.gain.value = 0.8;
  master.connect(comp).connect(ctx.destination);
  sfxBus = ctx.createGain();
  sfxBus.connect(master);
  musicBus = ctx.createGain();
  musicBus.gain.value = 0;
  musicBus.connect(master);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

/** Call from the first user gesture (iOS only starts audio inside one). */
export function unlockAudio() {
  unlocked = true;
  ensure();
  syncMusic();
}

interface ToneOpts {
  type?: OscillatorType;
  freq: number;
  to?: number;
  at?: number;
  dur: number;
  gain?: number;
  attack?: number;
  dest?: AudioNode;
}

function tone(o: ToneOpts) {
  const c = ensure();
  if (!c) return;
  const t = c.currentTime + 0.01 + (o.at ?? 0);
  const osc = c.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.freq, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
  const g = c.createGain();
  const peak = o.gain ?? 0.3;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + (o.attack ?? 0.005));
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  osc.connect(g).connect(o.dest ?? sfxBus);
  osc.start(t);
  osc.stop(t + o.dur + 0.05);
}

function burst(at: number, dur: number, freq: number, q: number, gain: number, dest?: AudioNode) {
  const c = ensure();
  if (!c) return;
  const t = c.currentTime + 0.01 + at;
  const src = c.createBufferSource();
  src.buffer = noise;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(dest ?? sfxBus);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
}

const on = () => prefs.sound && ensure() !== null;

export const sfx = {
  tap() {
    if (on()) tone({ type: 'triangle', freq: 880, to: 660, dur: 0.06, gain: 0.12 });
  },
  pop() {
    if (on()) tone({ type: 'sine', freq: 420, to: 900, dur: 0.09, gain: 0.25 });
  },
  cluck() {
    if (!on()) return;
    const base = 520 + Math.random() * 160;
    for (let i = 0; i < 2; i++) {
      tone({ type: 'square', freq: base * (i ? 1.18 : 1), to: base * 0.7, at: i * 0.11, dur: 0.07, gain: 0.07 });
      burst(i * 0.11, 0.05, 1800, 3, 0.12);
    }
  },
  crack() {
    if (!on()) return;
    burst(0, 0.04, 3200, 2, 0.5);
    burst(0.05, 0.06, 2200, 2, 0.35);
    tone({ type: 'triangle', freq: 1400, to: 500, at: 0.02, dur: 0.08, gain: 0.12 });
  },
  hide() {
    if (on()) tone({ type: 'sine', freq: 600, to: 300, dur: 0.08, gain: 0.12 });
  },
  pick() {
    if (on()) tone({ type: 'triangle', freq: 500, to: 760, dur: 0.07, gain: 0.14 });
  },
  drop() {
    if (on()) tone({ type: 'triangle', freq: 760, to: 420, dur: 0.08, gain: 0.14 });
  },
  slot() {
    if (on()) tone({ type: 'sine', freq: 1200, dur: 0.03, gain: 0.05 });
  },
  drumroll(sec: number) {
    if (!on()) return;
    const n = Math.floor(sec / 0.045);
    for (let i = 0; i < n; i++) burst(i * 0.045, 0.04, 180 + (i % 2) * 40, 1.2, 0.08 + (0.1 * i) / n);
  },
  good(step: number) {
    if (!on()) return;
    const f = 523.25 * Math.pow(2, Math.min(step, 14) / 12);
    tone({ type: 'triangle', freq: f, dur: 0.22, gain: 0.2 });
    tone({ type: 'sine', freq: f * 2, dur: 0.15, gain: 0.06 });
  },
  bad() {
    if (!on()) return;
    tone({ type: 'sawtooth', freq: 220, to: 150, dur: 0.35, gain: 0.12 });
    burst(0, 0.12, 900, 1, 0.2);
  },
  fanfare() {
    if (!on()) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone({ type: 'triangle', freq: f, at: i * 0.11, dur: i === 3 ? 0.6 : 0.16, gain: 0.22 }));
    [0, 0.1, 0.2, 0.3, 0.4].forEach((at) => burst(at + 0.4, 0.08, 6000, 1, 0.08));
  },
  sad() {
    if (!on()) return;
    [392, 370, 349.2, 329.6].forEach((f, i) => tone({ type: 'sawtooth', freq: f, to: i === 3 ? 260 : undefined, at: i * 0.32, dur: i === 3 ? 0.9 : 0.28, gain: 0.08 }));
  },
  heart() {
    if (!on()) return;
    tone({ type: 'sine', freq: 660, at: 0, dur: 0.12, gain: 0.2 });
    tone({ type: 'sine', freq: 990, at: 0.1, dur: 0.25, gain: 0.2 });
  },
  tick() {
    if (on()) tone({ type: 'square', freq: 1600, dur: 0.02, gain: 0.04 });
  },
};

// ── Menu music: a short swung banjo-ish loop over a soft kick, scheduled ahead in bars. ──
const BPM = 112;
const BEAT = 60 / BPM;
const CHORDS = [
  [196, 246.94, 293.66],
  [220, 261.63, 329.63],
  [174.61, 220, 261.63],
  [196, 246.94, 293.66],
];
let musicWanted = false;
let musicTimer: number | null = null;
let nextBar = 0;
let bar = 0;

function scheduleBar(t0: number) {
  const c = ctx!;
  const chord = CHORDS[bar % CHORDS.length];
  for (let i = 0; i < 8; i++) {
    const swing = i % 2 ? BEAT * 0.58 : 0;
    const at = t0 + Math.floor(i / 2) * BEAT + swing - c.currentTime - 0.01;
    const f = chord[(i * 2 + (i > 3 ? 1 : 0)) % 3] * (i % 4 === 3 ? 2 : 1);
    tone({ type: 'triangle', freq: f * 2, at, dur: 0.18, gain: 0.07, dest: musicBus });
    if (i % 2 === 0) tone({ type: 'sine', freq: i % 4 === 0 ? 70 : 55, to: 40, at, dur: 0.16, gain: i % 4 === 0 ? 0.35 : 0.15, dest: musicBus });
  }
  tone({ type: 'sine', freq: chord[0] / 2, at: t0 - c.currentTime, dur: BEAT * 3.6, gain: 0.08, attack: 0.05, dest: musicBus });
  bar++;
}

function pump() {
  if (!ctx) return;
  while (nextBar < ctx.currentTime + 1.2) {
    scheduleBar(nextBar);
    nextBar += BEAT * 4;
  }
}

/** Menus want music; the game screens do not (the table is talking). */
export function setMusic(want: boolean) {
  musicWanted = want;
  syncMusic();
}

export function syncMusic() {
  const play = musicWanted && prefs.music && prefs.sound && !document.hidden;
  if (!ctx) {
    if (!play) return;
    if (!ensure()) return;
  }
  const c = ctx!;
  musicBus.gain.cancelScheduledValues(c.currentTime);
  musicBus.gain.setTargetAtTime(play ? 0.55 : 0, c.currentTime, 0.25);
  if (play && musicTimer === null) {
    nextBar = c.currentTime + 0.1;
    pump();
    musicTimer = window.setInterval(pump, 300);
  } else if (!play && musicTimer !== null) {
    window.clearInterval(musicTimer);
    musicTimer = null;
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) void ctx?.suspend().catch(() => {});
  else if (ctx) void ctx.resume().catch(() => {});
  syncMusic();
});
