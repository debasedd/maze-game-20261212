// Synthesized WebAudio: soft night chimes, no audio files, no network.

export function makeAudio() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gain, slideTo, delay) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    amp.gain.setValueAtTime(gain || 0.08, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    step() { tone(180 + Math.random() * 40, 0.05, 'triangle', 0.012); },
    gem() { tone(1180, 0.16, 'sine', 0.07); tone(1770, 0.22, 'sine', 0.05, null, 0.06); },
    key() { [660, 880, 1320].forEach((f, i) => tone(f, 0.24, 'triangle', 0.08, null, i * 0.09)); },
    gateLocked() { tone(220, 0.18, 'square', 0.035, 165); },
    wispHit() { tone(520, 0.35, 'sawtooth', 0.06, 130); },
    gateOpen() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, 'triangle', 0.08, null, i * 0.11)); },
    complete() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.5, 'sine', 0.08, null, i * 0.13)); },
    gameOver() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.55, 'triangle', 0.08, null, i * 0.17)); },
  };
}
