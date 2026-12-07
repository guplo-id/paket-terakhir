// Synthesised sound effects (WebAudio, no assets). The context is created
// lazily on the first user gesture so headless screenshot runs stay silent.
let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}
export function isMuted() {
  return muted;
}

function audio() {
  if (muted) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq, dur, type = 'sine', gain = 0.08, when = 0) {
  const ac = audio();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const t0 = ac.currentTime + when;
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // Sound is garnish; a blocked context never breaks the game.
  }
}

function noiseBurst(dur, gain = 0.12, lowpass = 400) {
  const ac = audio();
  if (!ac) return;
  try {
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const g = ac.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(ac.destination);
    src.start();
  } catch {
    // Ignore.
  }
}

export const sfx = {
  click() {
    tone(660, 0.07, 'triangle', 0.05);
  },
  pickup() {
    tone(520, 0.09, 'sine', 0.07);
    tone(780, 0.12, 'sine', 0.07, 0.07);
  },
  coin() {
    tone(880, 0.1, 'sine', 0.08);
    tone(1174, 0.14, 'sine', 0.08, 0.08);
    tone(1568, 0.2, 'sine', 0.06, 0.16);
  },
  talk() {
    tone(330, 0.08, 'square', 0.03);
    tone(392, 0.08, 'square', 0.03, 0.09);
  },
  locked() {
    tone(180, 0.12, 'sawtooth', 0.05);
    tone(140, 0.16, 'sawtooth', 0.05, 0.1);
  },
  thunder() {
    noiseBurst(1.4, 0.16, 220);
  },
  rainTick() {
    tone(2400, 0.03, 'sine', 0.012);
  },
  win() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'sine', 0.08, i * 0.12));
  },
  lose() {
    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.28, 'triangle', 0.07, i * 0.16));
  },
};
