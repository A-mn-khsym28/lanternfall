// Sound effects made from scratch with the Web Audio API: no audio files, nothing downloaded.
// The audio context starts on the first click or key press, as browsers require, and M mutes it.

let context = null;
let muted = false;
let master = null;
let unlocked = false;

function ensure() {
  if (context || muted || !unlocked) return context;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  context = new Ctor();
  master = context.createGain();
  master.gain.value = 0.35;
  master.connect(context.destination);
  return context;
}

export function unlockAudio() {
  unlocked = true;
  const ctx = ensure();
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.35;
  if (!muted) ensure();
  return muted;
}

export const isMuted = () => muted;

function tone({ freq, to = freq, type = 'triangle', start = 0, length = 0.18, gain = 0.5 }) {
  const ctx = ensure();
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), t0 + length);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
  osc.connect(amp).connect(master);
  osc.start(t0);
  osc.stop(t0 + length + 0.05);
}

function noise({ start = 0, length = 0.2, gain = 0.5, low = 400 }) {
  const ctx = ensure();
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + start;
  const size = Math.floor(ctx.sampleRate * length);
  const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < size; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / size);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = low;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
  source.connect(filter).connect(amp).connect(master);
  source.start(t0);
}

const NOTES = { c4: 261.6, e4: 329.6, g4: 392, a4: 440, c5: 523.3, e5: 659.3, g5: 784, c6: 1046.5 };

export const sfx = {
  draw: () => tone({ freq: 520, to: 880, type: 'sine', length: 0.1, gain: 0.25 }),
  deal: () => noise({ length: 0.07, gain: 0.35, low: 3000 }),
  select: () => tone({ freq: 660, to: 760, type: 'triangle', length: 0.07, gain: 0.3 }),
  land: () => {
    tone({ freq: 160, to: 60, type: 'sine', length: 0.22, gain: 0.7 });
    noise({ length: 0.12, gain: 0.4, low: 1200 });
  },
  chain: (level) => {
    tone({ freq: NOTES.e5 * (1 + level * 0.12), type: 'square', length: 0.1, gain: 0.22 });
    tone({ freq: NOTES.g5 * (1 + level * 0.12), type: 'square', start: 0.08, length: 0.14, gain: 0.22 });
  },
  spell: () => {
    tone({ freq: 300, to: 1400, type: 'sawtooth', length: 0.32, gain: 0.25 });
    noise({ start: 0.15, length: 0.3, gain: 0.3, low: 5000 });
  },
  hit: () => {
    noise({ length: 0.16, gain: 0.7, low: 900 });
    tone({ freq: 220, to: 70, type: 'square', length: 0.14, gain: 0.35 });
  },
  heal: () => {
    tone({ freq: NOTES.c5, type: 'sine', length: 0.18, gain: 0.3 });
    tone({ freq: NOTES.e5, type: 'sine', start: 0.1, length: 0.22, gain: 0.3 });
  },
  die: () => {
    noise({ length: 0.4, gain: 0.55, low: 600 });
    tone({ freq: 300, to: 50, type: 'sawtooth', length: 0.4, gain: 0.3 });
  },
  turn: () => {
    tone({ freq: NOTES.g4, type: 'triangle', length: 0.14, gain: 0.35 });
    tone({ freq: NOTES.c5, type: 'triangle', start: 0.12, length: 0.22, gain: 0.35 });
  },
  nope: () => tone({ freq: 140, to: 100, type: 'square', length: 0.14, gain: 0.3 }),
  win: () => {
    [NOTES.c4, NOTES.e4, NOTES.g4, NOTES.c5, NOTES.e5, NOTES.g5, NOTES.c6].forEach((freq, i) => tone({ freq, type: 'triangle', start: i * 0.11, length: 0.4, gain: 0.4 }));
  },
  lose: () => {
    [NOTES.g4, 311, 261.6, 196, 130.8].forEach((freq, i) => tone({ freq, to: freq * 0.97, type: 'sawtooth', start: i * 0.25, length: 0.6, gain: 0.25 }));
  },
};
