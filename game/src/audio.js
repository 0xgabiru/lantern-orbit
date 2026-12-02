// audio.js — WebAudio synth for Lantern Orbit. No external sound files:
// every effect is an oscillator + gain envelope built at run time.
export function createAudioEngine() {
  let ctx = null;
  let master = null;

  function ensureAudioContext() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.22;
        master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') void ctx.resume();
      return ctx;
    } catch {
      return null;
    }
  }

  function playTone(freq, dur, type, vol, slideTo) {
    const ac = ensureAudioContext();
    if (!ac || !master) return;
    try {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), ac.currentTime + dur);
      gain.gain.setValueAtTime(vol, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start();
      osc.stop(ac.currentTime + dur + 0.02);
    } catch {
      // Headless or blocked audio must never break the game loop.
    }
  }

  function playNoiseBurst(dur, vol) {
    const ac = ensureAudioContext();
    if (!ac || !master) return;
    try {
      const len = Math.floor(ac.sampleRate * dur);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ac.createBufferSource();
      src.buffer = buf;
      const gain = ac.createGain();
      gain.gain.value = vol;
      const filt = ac.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 900;
      src.connect(filt);
      filt.connect(gain);
      gain.connect(master);
      src.start();
    } catch {
      // Ignore audio failures.
    }
  }

  return {
    unlockAudio() { ensureAudioContext(); },
    playLanternShot() { playTone(880, 0.09, 'square', 0.12, 440); },
    playShardBurst() { playNoiseBurst(0.28, 0.5); playTone(160, 0.25, 'sawtooth', 0.2, 40); },
    playEmberPickup(combo) {
      const step = Math.min(combo, 24);
      playTone(520 * Math.pow(1.059, step), 0.12, 'sine', 0.25);
    },
    playShipHit() { playTone(220, 0.4, 'sawtooth', 0.3, 55); playNoiseBurst(0.2, 0.35); },
    playWaveJingle() {
      [523, 659, 784, 1047].forEach((f, i) => {
        setTimeout(() => playTone(f, 0.18, 'triangle', 0.22), i * 90);
      });
    },
    playPowerUp() { playTone(660, 0.12, 'triangle', 0.25, 990); playTone(990, 0.2, 'triangle', 0.2, 1320); },
    playDashWhoosh() { playNoiseBurst(0.18, 0.25); },
    // Level-up fanfare: a rising arpeggio.
    playLevelUp() {
      [660, 880, 1100, 1320].forEach((f, i) => {
        setTimeout(() => playTone(f, 0.16, 'triangle', 0.25), i * 80);
      });
    },
    // Charger warning: two short low blips as it locks on.
    playTelegraph() { playTone(180, 0.08, 'square', 0.18, 140); playTone(180, 0.08, 'square', 0.18, 140); },
  };
}
