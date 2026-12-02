// LETTER CASCADE — all sound is synthesized with WebAudio: no audio
// files, no network. One job: short named blips for game events.
export function createAudio() {
  const audio = { ctx: null, enabled: true, muted: false };
  audio.ensure = () => {
    if (!audio.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        audio.ctx = new AC();
      } catch {
        audio.ctx = null;
      }
    }
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
    return audio.ctx;
  };
  audio.tone = (freq, dur, type, gain, when = 0) => {
    if (audio.muted) return;
    const ctx = audio.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  };
  audio.land = () => audio.tone(140, 0.09, 'triangle', 0.12);
  audio.select = () => audio.tone(660, 0.06, 'sine', 0.09);
  audio.deselect = () => audio.tone(420, 0.05, 'sine', 0.06);
  audio.invalid = () => {
    audio.tone(160, 0.16, 'sawtooth', 0.08);
    audio.tone(110, 0.2, 'sawtooth', 0.07, 0.05);
  };
  audio.valid = (combo) => {
    const base = 523 * (1 + Math.min(combo, 4) * 0.06);
    audio.tone(base, 0.12, 'sine', 0.14);
    audio.tone(base * 1.25, 0.12, 'sine', 0.12, 0.07);
    audio.tone(base * 1.5, 0.18, 'sine', 0.12, 0.14);
  };
  audio.tick = () => audio.tone(880, 0.05, 'sine', 0.05);
  audio.gameOver = () => {
    audio.tone(392, 0.2, 'triangle', 0.12);
    audio.tone(311, 0.2, 'triangle', 0.12, 0.18);
    audio.tone(262, 0.34, 'triangle', 0.12, 0.36);
  };
  audio.start = () => {
    audio.tone(262, 0.1, 'sine', 0.1);
    audio.tone(392, 0.1, 'sine', 0.1, 0.09);
    audio.tone(523, 0.16, 'sine', 0.12, 0.18);
  };
  return audio;
}
