/**
 * BooleanGA-Synced Hypercube Topological Fitness Metric.
 * Computes exact match ratio, bidirectional nearest-neighbor Hamming potential,
 * and hybrid score with optional smooth voltage-margin surrogate.
 */

import { BitvectorValue } from '../ast/GaAstEvaluator.js';

export interface IHypercubeEvalOptions {
  readonly targetBitvector: BitvectorValue;
  readonly candidateBitvector: BitvectorValue;
  readonly numVars: number;
  readonly analogMargin?: number;
  readonly dontCareMask?: readonly boolean[] | null;
}

export interface IHypercubeResult {
  readonly exactMatchRatio: number;
  readonly potentialGradient: number;
  readonly hybridScore: number;
  readonly matchingMinterms: number;
  readonly evaluatedMinterms: number;
}

function popcount32(x: number): number {
  let v = x >>> 0;
  v = v - ((v >>> 1) & 0x55555555);
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

function getBit(bv: BitvectorValue, idx: number): number {
  if (typeof bv === 'bigint') {
    return Number((bv >> BigInt(idx)) & 1n);
  }
  return (bv >>> idx) & 1;
}

function minHammingToSet(s: number, dest: readonly number[]): number {
  let minDist = 32;
  for (const d of dest) {
    const dist = popcount32(s ^ d);
    if (dist < minDist) minDist = dist;
    if (minDist === 0) return 0;
  }
  return minDist;
}

function meanNearestInverseHamming(
  source: readonly number[],
  dest: readonly number[]
): number {
  let sum = 0.0;
  for (const s of source) {
    sum += 1.0 / (1.0 + minHammingToSet(s, dest));
  }
  return sum / source.length;
}

export class HypercubeMetric {
  public static evaluate(opts: IHypercubeEvalOptions): IHypercubeResult {
    const tally = HypercubeMetric.tallyMinterms(opts);
    const exactMatchRatio = tally.matching / Math.max(1, tally.evaluated);
    const potentialGradient = HypercubeMetric.computePotential(tally.targetOn, tally.candOn);
    const hybridScore = HypercubeMetric.computeHybridScore(
      exactMatchRatio,
      potentialGradient,
      opts.analogMargin ?? 0
    );

    return {
      exactMatchRatio,
      potentialGradient,
      hybridScore,
      matchingMinterms: tally.matching,
      evaluatedMinterms: tally.evaluated
    };
  }

  private static tallyMinterms(opts: IHypercubeEvalOptions): {
    readonly targetOn: number[];
    readonly candOn: number[];
    readonly evaluated: number;
    readonly matching: number;
  } {
    const totalRows = 1 << opts.numVars;
    const dc = opts.dontCareMask;
    const targetOn: number[] = [];
    const candOn: number[] = [];
    let evaluated = 0;
    let matching = 0;

    for (let i = 0; i < totalRows; i++) {
      if (dc && dc[i]) continue;
      evaluated++;
      const tBit = getBit(opts.targetBitvector, i);
      const cBit = getBit(opts.candidateBitvector, i);
      if (tBit === cBit) matching++;
      if (tBit === 1) targetOn.push(i);
      if (cBit === 1) candOn.push(i);
    }
    return { targetOn, candOn, evaluated, matching };
  }

  private static computePotential(
    targetOn: readonly number[],
    candOn: readonly number[]
  ): number {
    if (targetOn.length === 0) return candOn.length === 0 ? 1.0 : 0.0;
    if (candOn.length === 0) return 0.0;
    const precision = meanNearestInverseHamming(candOn, targetOn);
    const recall = meanNearestInverseHamming(targetOn, candOn);
    return (precision + recall) * 0.5;
  }

  private static computeHybridScore(
    exactMatchRatio: number,
    potentialGradient: number,
    analogMargin: number
  ): number {
    if (exactMatchRatio === 1.0) return 1.0;
    if (analogMargin > 0) {
      return 0.50 * exactMatchRatio + 0.25 * analogMargin + 0.25 * potentialGradient;
    }
    return 0.65 * exactMatchRatio + 0.35 * potentialGradient;
  }
}
