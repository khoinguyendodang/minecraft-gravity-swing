// Seeded randomness: the same seed always gives the same isle and the same screenshot scenes.
// mulberry32 is the generator; hash2 and noise are its cheap derivatives for terrain and speckle.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable 0 to 1 value for an integer pair, for speckled block faces. */
export function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth one dimensional value noise, enough for an isle's rolling underside. */
export function noise1(random) {
  const points = Array.from({ length: 128 }, () => random());
  return function noise(t) {
    const i = Math.floor(t);
    const f = t - i;
    const a = points[((i % 128) + 128) % 128];
    const b = points[((i + 1) % 128 + 128) % 128];
    const s = f * f * (3 - 2 * f);
    return a + (b - a) * s;
  };
}
