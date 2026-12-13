// audio.js — soft plucked notes, made on the spot. No files, no network.
// Day steps ring a warm pentatonic ladder; night steps answer a fourth
// below, so your ears hear the mirror even when your eyes are on one twin.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
  return muted;
}

export function isMuted() {
  return muted;
}

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

const LADDER = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

function pluck(freq, delay, gainValue, type) {
  const ac = ensureContext();
  if (!ac || muted) return;
  if (ac.state === 'suspended') ac.resume();
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(gainValue, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + 0.6);
}

let stepCount = 0;

export function stepSound(dayMoved, nightMoved) {
  stepCount++;
  const note = LADDER[stepCount % LADDER.length];
  if (dayMoved) pluck(note, 0, 0.055, 'triangle');
  if (nightMoved) pluck(note * 0.75, 0.045, 0.045, 'sine');
  if (!dayMoved && !nightMoved) pluck(130.81, 0, 0.03, 'sine');
}

export function shardSound() {
  pluck(1046.5, 0, 0.06, 'sine');
  pluck(1567.98, 0.07, 0.045, 'sine');
}

export function gateSound() {
  pluck(523.25, 0, 0.05, 'triangle');
  pluck(659.25, 0.09, 0.05, 'triangle');
}

export function winSound() {
  [261.63, 329.63, 392.0, 523.25, 659.25, 783.99].forEach((f, i) => {
    pluck(f, i * 0.11, 0.06, 'triangle');
    pluck(f * 0.75, i * 0.11 + 0.05, 0.035, 'sine');
  });
}
