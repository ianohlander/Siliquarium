/**
 * BooleanGA-Synced Membrane Receptor Docking & Unassigned Porin Noise Generator.
 * Fills unassigned porins (IN_k where k >= numVars, up to IN7) with deterministic
 * LCG pseudo-random bitvectors guaranteed not equal to 0, mask, targets, or inputs.
 */

import { BitvectorEnv, BitvectorValue, GaAstEvaluator } from '../ast/GaAstEvaluator.js';

export class PorinNoiseGenerator {
  public static buildInputEnvBitvectors(
    numVars: number,
    targets: readonly BitvectorValue[] = []
  ): Record<string, BitvectorValue> {
    const mask = GaAstEvaluator.computeMask(numVars);
    const numRows = 1 << numVars;
    const env: Record<string, BitvectorValue> = {};
    const forbidden = new Set<string>();

    PorinNoiseGenerator.populateActiveInputs(env, numVars, numRows);
    PorinNoiseGenerator.registerForbidden(forbidden, mask, env, targets);
    PorinNoiseGenerator.populateUnassignedPorins(env, numVars, mask, forbidden);
    return env;
  }

  private static populateActiveInputs(
    env: Record<string, BitvectorValue>,
    numVars: number,
    numRows: number
  ): void {
    const useBig = numVars > 5;
    for (let v = 0; v < numVars; v++) {
      const bitPos = numVars - 1 - v;
      if (useBig) {
        let bv = 0n;
        for (let row = 0; row < numRows; row++) {
          if ((row >>> bitPos) & 1) bv |= 1n << BigInt(row);
        }
        env[`IN${v}`] = bv;
      } else {
        let bv = 0;
        for (let row = 0; row < numRows; row++) {
          if ((row >>> bitPos) & 1) bv |= 1 << row;
        }
        env[`IN${v}`] = bv >>> 0;
      }
    }
  }

  private static registerForbidden(
    forbidden: Set<string>,
    mask: BitvectorValue,
    env: BitvectorEnv,
    targets: readonly BitvectorValue[]
  ): void {
    const addWithInv = (val: BitvectorValue) => {
      if (typeof mask === 'bigint') {
        const b = typeof val === 'bigint' ? (val & mask) : (BigInt(val >>> 0) & mask);
        forbidden.add(b.toString(16));
        forbidden.add(((~b) & mask).toString(16));
      } else {
        const n = (typeof val === 'number' ? val : Number(val)) & mask;
        forbidden.add((n >>> 0).toString(16));
        forbidden.add((((~n) & mask) >>> 0).toString(16));
      }
    };
    addWithInv(typeof mask === 'bigint' ? 0n : 0);
    for (const v of Object.values(env)) addWithInv(v);
    for (const t of targets) addWithInv(t);
  }

  private static populateUnassignedPorins(
    env: Record<string, BitvectorValue>,
    numVars: number,
    mask: BitvectorValue,
    forbidden: Set<string>
  ): void {
    let lcg = (0x9e3779b9 ^ (numVars * 2654435761)) >>> 0;
    const nextLcg = () => {
      lcg = (Math.imul(lcg, 1664525) + 1013904223) >>> 0;
      return lcg;
    };

    for (let k = numVars; k <= 7; k++) {
      let candidate = PorinNoiseGenerator.drawCandidate(numVars, mask, nextLcg);
      for (let tries = 0; tries < 64; tries++) {
        const key = candidate.toString(16);
        if (!forbidden.has(key)) {
          forbidden.add(key);
          break;
        }
        candidate = PorinNoiseGenerator.drawCandidate(numVars, mask, nextLcg);
      }
      env[`IN${k}`] = candidate;
    }
  }

  private static drawCandidate(
    numVars: number,
    mask: BitvectorValue,
    nextLcg: () => number
  ): BitvectorValue {
    if (typeof mask === 'bigint') {
      const words = Math.ceil((1 << numVars) / 32);
      let acc = 0n;
      for (let w = 0; w < words; w++) {
        acc = (acc << 32n) | BigInt(nextLcg());
      }
      return acc & mask;
    }
    return (nextLcg() & mask) >>> 0;
  }
}
