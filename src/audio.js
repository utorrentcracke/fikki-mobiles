// The game's sounds are synthesised: nothing to download, nothing to fail.
//
// A web view will not start audio until the player has touched the page, so
// every input path calls unlockAudio() first.

let ctx = null;

function context() {
  if (!ctx) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
    } catch (error) {
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    try {
      ctx.resume();
    } catch (error) {
      // Nothing to do: the next gesture tries again.
    }
  }
  return ctx;
}

/// Called on the first touch or key so the audio graph is allowed to start.
export function unlockAudio() {
  context();
}

function tone({ freq = 440, type = 'sine', dur = 0.15, gain = 0.16, slideTo = 0, delay = 0 }) {
  const c = context();
  if (!c) return;
  const start = c.currentTime + delay;
  const osc = c.createOscillator();
  const amp = c.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(28, slideTo), start + dur);
  }

  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), start + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);

  osc.connect(amp);
  amp.connect(c.destination);
  osc.start(start);
  osc.stop(start + dur + 0.03);
}

function noise({ dur = 0.12, gain = 0.2, freq = 800, q = 1.1, delay = 0 }) {
  const c = context();
  if (!c) return;

  const length = Math.max(1, Math.floor(c.sampleRate * dur));
  const buffer = c.createBuffer(1, length, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    // A linear fade keeps it from clicking at the end.
    data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  }

  const source = c.createBufferSource();
  source.buffer = buffer;

  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = q;

  const amp = c.createGain();
  amp.gain.value = gain;

  source.connect(filter);
  filter.connect(amp);
  amp.connect(c.destination);
  source.start(c.currentTime + delay);
}

/// Bark giving way — a dull knock with a rasp.
export function sfxChop() {
  noise({ dur: 0.1, gain: 0.22, freq: 420, q: 0.8 });
  tone({ freq: 170, type: 'triangle', dur: 0.09, gain: 0.09, slideTo: 90 });
}

/// Picking something up: a small bright pair of notes.
export function sfxPickup() {
  tone({ freq: 660, type: 'sine', dur: 0.09, gain: 0.3 });
  tone({ freq: 990, type: 'sine', dur: 0.11, gain: 0.16, delay: 0.06 });
}

/// The fire catching: a rush of air under a low bloom.
export function sfxFire() {
  noise({ dur: 0.42, gain: 0.2, freq: 1600, q: 0.6 });
  noise({ dur: 0.6, gain: 0.14, freq: 320, q: 0.7, delay: 0.05 });
  tone({ freq: 140, type: 'triangle', dur: 0.5, gain: 0.1, slideTo: 260, delay: 0.04 });
}

/// The fire dying: a long falling sigh.
export function sfxFireOut() {
  tone({ freq: 300, type: 'triangle', dur: 0.9, gain: 0.12, slideTo: 70 });
  noise({ dur: 0.7, gain: 0.1, freq: 220, q: 0.7 });
}

/// Taking cold damage.
export function sfxHurt() {
  tone({ freq: 240, type: 'sawtooth', dur: 0.18, gain: 0.12, slideTo: 110 });
}

/// The player dies.
export function sfxDeath() {
  tone({ freq: 220, type: 'triangle', dur: 0.6, gain: 0.18, slideTo: 70 });
  tone({ freq: 150, type: 'sine', dur: 0.9, gain: 0.14, slideTo: 50, delay: 0.18 });
}

/// A dry tap when there is nothing to act on.
export function sfxTap() {
  tone({ freq: 320, type: 'sine', dur: 0.06, gain: 0.08 });
}


/// The rod whips forward: a short hiss under a rising tone.
export function sfxCast() {
  noise({ dur: 0.26, gain: 0.13, freq: 2400, q: 0.7 });
  tone({ freq: 520, type: 'sine', dur: 0.2, gain: 0.05, slideTo: 900 });
}

/// The bobber hits the water.
export function sfxPlop() {
  tone({ freq: 780, type: 'sine', dur: 0.1, gain: 0.16, slideTo: 260 });
  noise({ dur: 0.16, gain: 0.12, freq: 1300, q: 0.8 });
}

/// Something takes the bait.
export function sfxBite() {
  tone({ freq: 300, type: 'triangle', dur: 0.16, gain: 0.16, slideTo: 120 });
  noise({ dur: 0.22, gain: 0.15, freq: 700, q: 1.4, delay: 0.02 });
}

/// A fish on the line: three notes, rising.
export function sfxCatch() {
  tone({ freq: 660, type: 'triangle', dur: 0.12, gain: 0.16 });
  tone({ freq: 880, type: 'triangle', dur: 0.14, gain: 0.14, delay: 0.09 });
  tone({ freq: 1180, type: 'sine', dur: 0.24, gain: 0.13, delay: 0.18 });
}

/// Reeling in with nothing on the hook.
export function sfxReel() {
  noise({ dur: 0.14, gain: 0.09, freq: 1800, q: 1.6 });
  tone({ freq: 420, type: 'square', dur: 0.08, gain: 0.05, slideTo: 300 });
}


/// Eating: two soft chews.
export function sfxEat() {
  noise({ dur: 0.12, gain: 0.15, freq: 620, q: 1.2 });
  tone({ freq: 220, type: 'triangle', dur: 0.12, gain: 0.1, slideTo: 150 });
  noise({ dur: 0.1, gain: 0.1, freq: 470, q: 1.0, delay: 0.16 });
}

/// A fish going on the fire.
export function sfxCook() {
  noise({ dur: 0.5, gain: 0.1, freq: 3200, q: 0.6 });
  noise({ dur: 0.28, gain: 0.08, freq: 900, q: 0.9, delay: 0.04 });
}

/// It is done.
export function sfxCooked() {
  tone({ freq: 720, type: 'sine', dur: 0.12, gain: 0.14 });
  tone({ freq: 1080, type: 'sine', dur: 0.18, gain: 0.1, delay: 0.08 });
}


/// A wooden lid swinging open: a creak and a dull knock.
export function sfxChest() {
  noise({ dur: 0.22, gain: 0.1, freq: 480, q: 1.6 });
  tone({ freq: 150, type: 'triangle', dur: 0.22, gain: 0.14, slideTo: 90, delay: 0.06 });
  noise({ dur: 0.12, gain: 0.08, freq: 260, q: 0.9, delay: 0.12 });
}

/// Something taken out of a chest.
export function sfxLoot() {
  tone({ freq: 640, type: 'triangle', dur: 0.1, gain: 0.13 });
  tone({ freq: 960, type: 'sine', dur: 0.16, gain: 0.1, delay: 0.06 });
}


/// A wolf taking an interest: a low, rough growl.
export function sfxGrowl() {
  noise({ dur: 0.45, gain: 0.16, freq: 190, q: 1.4 });
  tone({ freq: 140, type: 'sawtooth', dur: 0.4, gain: 0.1, slideTo: 90 });
}
