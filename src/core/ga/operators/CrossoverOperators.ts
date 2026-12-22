/**
 * BooleanGA-Synced Codon-Aligned Crossover Operators:
 * - Single-point codon-aligned crossover
 * - Two-point codon-aligned crossover
 * - Unequal crossover (±6 bit shift, clamped to [minGenomeLength, maxGenomeLength])
 */

import { GaRngFn } from './GaPrng.js';

export interface ICrossoverPair {
  readonly childA: string;
  readonly childB: string;
}

export interface IUnequalCrossoverOptions {
  readonly parentA: string;
  readonly parentB: string;
  readonly minGenomeLength: number;
  readonly maxGenomeLength: number;
  readonly rng: GaRngFn;
}

export class CrossoverOperators {
  public static singlePoint(parentA: string, parentB: string, rng: GaRngFn): ICrossoverPair {
    const minCodons = Math.floor(Math.min(parentA.length, parentB.length) / 6);
    if (minCodons < 2) return { childA: parentA, childB: parentB };
    const pt = (1 + Math.floor(rng() * (minCodons - 1))) * 6;
    return {
      childA: parentA.slice(0, pt) + parentB.slice(pt),
      childB: parentB.slice(0, pt) + parentA.slice(pt)
    };
  }

  public static twoPoint(parentA: string, parentB: string, rng: GaRngFn): ICrossoverPair {
    const minCodons = Math.floor(Math.min(parentA.length, parentB.length) / 6);
    if (minCodons < 3) return CrossoverOperators.singlePoint(parentA, parentB, rng);
    let c1 = Math.floor(rng() * (minCodons - 1));
    let c2 = Math.floor(rng() * (minCodons - 1));
    if (c1 > c2) [c1, c2] = [c2, c1];
    if (c1 === c2) c2 = Math.min(minCodons - 1, c1 + 1);
    const pt1 = c1 * 6;
    const pt2 = (c2 + 1) * 6;
    return {
      childA: parentA.slice(0, pt1) + parentB.slice(pt1, pt2) + parentA.slice(pt2),
      childB: parentB.slice(0, pt1) + parentA.slice(pt1, pt2) + parentB.slice(pt2)
    };
  }

  public static unequal(opts: IUnequalCrossoverOptions): ICrossoverPair {
    const codonsA = Math.floor(opts.parentA.length / 6);
    const codonsB = Math.floor(opts.parentB.length / 6);
    if (codonsA < 2 || codonsB < 2) {
      return { childA: opts.parentA, childB: opts.parentB };
    }
    const ptA = (1 + Math.floor(opts.rng() * (codonsA - 1))) * 6;
    const shift = opts.rng() < 0.5 ? -6 : 6;
    const maxPtB = (codonsB - 1) * 6;
    const ptB = Math.max(6, Math.min(maxPtB, ptA + shift));
    const rawA = opts.parentA.slice(0, ptA) + opts.parentB.slice(ptB);
    const rawB = opts.parentB.slice(0, ptB) + opts.parentA.slice(ptA);
    return {
      childA: CrossoverOperators.clampLength(rawA, opts.minGenomeLength, opts.maxGenomeLength, opts.rng),
      childB: CrossoverOperators.clampLength(rawB, opts.minGenomeLength, opts.maxGenomeLength, opts.rng)
    };
  }

  private static clampLength(
    bits: string,
    minLen: number,
    maxLen: number,
    rng: GaRngFn
  ): string {
    if (bits.length > maxLen) return bits.slice(0, maxLen);
    if (bits.length >= minLen) return bits;
    let out = bits;
    while (out.length < minLen) {
      out += rng() < 0.5 ? '0' : '1';
    }
    return out;
  }
}
