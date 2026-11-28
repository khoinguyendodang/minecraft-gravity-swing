// Every sound in Turnstone is synthesized here with the Web Audio API, so the game carries no audio
// file: a mining tick, a break, a block set down, a shard lifted, the turning rumble of the isle, a
// hurt thump and a run's ending. The context is made on the first sound, after a click or a key.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
    return ctx;
  }

  function noiseBuffer(seconds) {
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  /** A filtered noise hit: the body of a dig, a break or a pour. */
  function thud(freq, seconds, gain, type = 'lowpass') {
    if (!ensure() || muted) return;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(seconds);
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    const amp = ctx.createGain();
    const now = ctx.currentTime;
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.0008, now + seconds);
    source.connect(filter).connect(amp).connect(master);
    source.start(now);
    source.stop(now + seconds);
  }

  /** A pitched blip, for shards and the run's end. */
  function tone(freq, seconds, gain, type = 'triangle', shift = 0) {
    if (!ensure() || muted) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (shift) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * shift), now + seconds);
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(gain, now + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(amp).connect(master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  return {
    ready: () => ensure(),
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted: () => muted,
    tick: (hardness) => thud(1200 - hardness * 700, 0.07, 0.35),
    breakBlock: (hardness) => thud(900 - hardness * 500, 0.2, 0.5),
    place: () => {
      thud(1400, 0.09, 0.4, 'bandpass');
      tone(220, 0.07, 0.12, 'square');
    },
    shard: () => {
      tone(660, 0.28, 0.22, 'triangle', 1.5);
      setTimeout(() => tone(990, 0.32, 0.16, 'triangle', 1.33), 90);
    },
    pour: () => thud(420, 0.35, 0.3),
    turn: () => {
      thud(260, 1.1, 0.55);
      tone(90, 1.0, 0.25, 'sawtooth', 0.6);
      setTimeout(() => {
        tone(140, 0.5, 0.18, 'triangle', 1.2);
      }, 320);
    },
    hurt: () => {
      thud(300, 0.3, 0.6);
      tone(180, 0.25, 0.2, 'square', 0.5);
    },
    win: () => {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.5, 0.2, 'triangle', 1.01), i * 130));
    },
    lose: () => {
      [330, 262, 196, 147].forEach((f, i) => setTimeout(() => tone(f, 0.45, 0.2, 'sawtooth', 0.98), i * 150));
    },
  };
}
