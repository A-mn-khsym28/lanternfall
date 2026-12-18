// A small seeded random number generator, so a seed replays the same shuffle and the same opponent.

/** Make a generator from a 32-bit seed (mulberry32): each call returns a float in [0, 1). */
export function makeRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.state = () => a;
  return next;
}

/** Integer in [0, n). */
export function randomInt(rng, n) {
  return Math.floor(rng() * n);
}

/** Shuffle a copy of the array (Fisher-Yates). */
export function shuffled(rng, items) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(rng, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Pick one element. */
export function pickOne(rng, items) {
  return items[randomInt(rng, items.length)];
}
