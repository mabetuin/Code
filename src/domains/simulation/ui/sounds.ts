"use client";

/**
 * Short synthesised cues (F32): no sound file. Played only when the learner
 * keeps sounds on, never during a mock exam.
 */
let context: AudioContext | null = null;

function tone(frequency: number, start: number, duration: number, gain = 0.08) {
  if (typeof window === "undefined" || !("AudioContext" in window)) return;
  context ??= new AudioContext();
  const ctx = context;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = frequency;
  const t = ctx.currentTime + start;
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(gain, t + 0.02);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration + 0.05);
}

export const cues = {
  right: () => {
    tone(660, 0, 0.18);
    tone(880, 0.12, 0.25);
  },
  wrong: () => tone(220, 0, 0.35, 0.07),
  tick: () => tone(1200, 0, 0.05, 0.03),
};
