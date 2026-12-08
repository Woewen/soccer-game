// Green Striker — small sounds, made with the Web Audio API and nothing else:
// a kick thump, a pass tick, a goal cheer and the full-time whistle. Silent
// until the first key or click, as browsers require.

/** A sound board; `unlock` starts it on the first user gesture. */
export function newAudio() {
  return { ctx: null, unlocked: false };
}

export function unlockAudio(audio) {
  if (audio.unlocked) return;
  try {
    const Ctx = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctx) return;
    audio.ctx = new Ctx();
    audio.unlocked = true;
  } catch {
    audio.unlocked = false;
  }
}

/** One short tone: a frequency that slides, for `seconds`, at `gain`. */
function tone(audio, from, to, seconds, gain, when = 0) {
  if (!audio.unlocked || !audio.ctx) return;
  const t0 = audio.ctx.currentTime + when;
  const osc = audio.ctx.createOscillator();
  const amp = audio.ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(from, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + seconds);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
  osc.connect(amp);
  amp.connect(audio.ctx.destination);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.02);
}

/** A kick: a low thump. */
export function soundKick(audio) {
  tone(audio, 160, 55, 0.09, 0.25);
}

/** A pass: a short tick, higher than a kick. */
export function soundPass(audio) {
  tone(audio, 420, 300, 0.06, 0.14);
}

/** A goal: three rising notes, like a little cheer. */
export function soundGoal(audio) {
  tone(audio, 523, 523, 0.12, 0.22, 0);
  tone(audio, 659, 659, 0.12, 0.22, 0.12);
  tone(audio, 784, 1046, 0.28, 0.24, 0.24);
}

/** Full time: two whistle blasts. */
export function soundWhistle(audio) {
  tone(audio, 2350, 2350, 0.22, 0.16, 0);
  tone(audio, 2350, 2350, 0.4, 0.16, 0.3);
}
