// Ember Coast GP — synthesised WebAudio sounds, no audio files.
// Engine hum follows speed, skid is filtered noise, countdown beeps and a
// finish fanfare are short oscillator phrases. Everything is guarded: audio
// only starts after a user gesture, and silence is fine in screenshots.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let skidSrc = null;
  let skidGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      // Skid: looped white noise through a bandpass.
      const len = ctx.sampleRate * 1;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      skidSrc = ctx.createBufferSource();
      skidSrc.buffer = buf;
      skidSrc.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1100;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skidSrc.connect(band);
      band.connect(skidGain);
      skidGain.connect(ctx.destination);
      skidSrc.start();
      return true;
    } catch {
      return false;
    }
  }

  function beep(freq, dur, when = 0, type = 'sine', vol = 0.18) {
    if (!ensure() || muted) return;
    try {
      const t = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch { /* sound is decoration */ }
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); },
    /** Called every frame while racing: speed 0..1, drifting bool. */
    update(speedNorm, drifting, racing) {
      if (!ctx || muted) return;
      try {
        if (racing) {
          engineGain.gain.value = 0.045 + speedNorm * 0.05;
          engineOsc.frequency.value = 70 + speedNorm * 220;
        } else {
          engineGain.gain.value = 0;
        }
        skidGain.gain.value = drifting ? 0.09 : 0;
      } catch { /* ignore */ }
    },
    countdownBeep(final) {
      beep(final ? 880 : 440, final ? 0.5 : 0.18, 0, 'square', 0.16);
    },
    finishFanfare() {
      [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.35, i * 0.13, 'triangle', 0.2));
    },
    toggleMute() { muted = !muted; return muted; },
  };
}
