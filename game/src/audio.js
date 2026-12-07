// Synthesised sound, no audio files: a kick thump, a post ping, the referee's whistle and a
// goal cheer, all built from oscillators and filtered noise. The context is created on the
// first user gesture (browsers block audio before one); shot scenes never create one.

export function createAudio() {
  let context = null;
  let muted = false;
  let noiseBuffer = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
      const length = Math.floor(context.sampleRate * 0.5);
      noiseBuffer = context.createBuffer(1, length, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, dur, type, gain, when = 0) {
    if (context === null || muted) return;
    const t0 = context.currentTime + when;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(amp);
    amp.connect(context.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, gain, filterFreq, when = 0) {
    if (context === null || muted || noiseBuffer === null) return;
    const t0 = context.currentTime + when;
    const src = context.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    const amp = context.createGain();
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(amp);
    amp.connect(context.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  return {
    /** Call from a user gesture so the browser lets audio start. */
    unlock() {
      const ctx = ensure();
      if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    kick(power = 1) {
      ensure();
      tone(140, 0.12, 'sine', 0.5 * power);
      noise(0.06, 0.25 * power, 900);
    },
    bounce() {
      ensure();
      tone(520, 0.09, 'triangle', 0.18);
    },
    whistle(long = false) {
      ensure();
      const blasts = long ? [0, 0.28, 0.56] : [0];
      for (const at of blasts) {
        tone(2350, 0.22, 'square', 0.12, at);
        tone(2480, 0.22, 'square', 0.08, at);
      }
    },
    goal() {
      ensure();
      // A rising cheer: crowd noise swelling under a little arpeggio.
      noise(1.4, 0.22, 1400);
      const notes = [523, 659, 784, 1047];
      notes.forEach((freq, i) => tone(freq, 0.35, 'triangle', 0.22, 0.08 * i));
      tone(1047, 0.7, 'triangle', 0.18, 0.36);
    },
    click() {
      ensure();
      tone(880, 0.05, 'sine', 0.12);
    },
  };
}
