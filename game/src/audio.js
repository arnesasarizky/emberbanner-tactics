// Procedural WebAudio blips — no audio files, everything synthesized, mutable.
let ctx = null, muted = false;
export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }
function ensureContext() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureContext(); if (!ac) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator(), g = ac.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ac.destination); osc.start(t); osc.stop(t + dur + 0.02);
}
export function playClick() { tone(660, 0.06, 'triangle', 0.05); }
export function playMove() { tone(300, 0.12, 'sine', 0.04, 420); }
export function playHit(crit = false) { tone(crit ? 180 : 140, 0.16, 'square', 0.07, 60); if (crit) tone(880, 0.14, 'triangle', 0.06, 1320, 0.03); }
export function playMiss() { tone(900, 0.14, 'sine', 0.04, 500); }
export function playHeal() { tone(523, 0.16, 'sine', 0.06); tone(784, 0.2, 'sine', 0.06, null, 0.1); }
export function playBlast() { tone(90, 0.35, 'sawtooth', 0.09, 40); tone(1200, 0.1, 'triangle', 0.04, 300); }
export function playVictory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'triangle', 0.07, null, i * 0.14)); }
export function playDefeat() { [392, 330, 262].forEach((f, i) => tone(f, 0.34, 'triangle', 0.07, null, i * 0.18)); }
