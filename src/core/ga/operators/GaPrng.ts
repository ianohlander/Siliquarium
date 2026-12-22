/**
 * BooleanGA-Synced Deterministic Mulberry32 PRNG Factory.
 * String seeds hash by summing UTF-16 char codes; empty/null seed falls back to Math.random.
 */

export type GaRngFn = () => number;

export function createGaPrng(seed?: number | string | null): GaRngFn {
  if (seed === undefined || seed === null || seed === '') {
    return () => Math.random();
  }
  let state = 0;
  if (typeof seed === 'string') {
    for (let i = 0; i < seed.length; i++) {
      state = (state + seed.charCodeAt(i)) >>> 0;
    }
  } else {
    state = (seed >>> 0);
  }

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
