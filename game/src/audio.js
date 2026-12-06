// Tiny WebAudio synth: short blips for survey, pickup, sale and hits. No audio files.
export function createAudio() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gain) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain || 0.08, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g); g.connect(ac.destination);
    osc.start(); osc.stop(ac.currentTime + dur);
  }
  return {
    survey() { tone(660, 0.12, 'sine', 0.07); setTimeout(() => tone(880, 0.15, 'sine', 0.07), 110); },
    pickup() { tone(990, 0.09, 'triangle', 0.07); },
    sold() { tone(523, 0.1, 'sine', 0.07); setTimeout(() => tone(784, 0.14, 'sine', 0.07), 100); },
    hit() { tone(140, 0.25, 'sawtooth', 0.1); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'sine', 0.08), i * 140)); },
    toggleMute() { muted = !muted; return muted; },
  };
}
