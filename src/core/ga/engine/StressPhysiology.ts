/**
 * BooleanGA-Synced Adaptive Stress & Temperature Physiology.
 * Computes cellular stress, SOS state, Boltzmann temperature,
 * near-native 60-gen oscillatory vs exploratory mutation rates,
 * and RecA stress-induced duplication surge.
 */

export interface IStressContext {
  readonly isSolved: boolean;
  readonly stagnationGens: number;
  readonly genomeLength: number;
  readonly baseMutationRate: number;
  readonly geneDuplicationRate: number;
  readonly enableDynamicGrowth: boolean;
  readonly bestFitness: number;
  readonly bestExactMatchRatio: number;
  readonly bestCanalizedOutputs: number;
  readonly numOutputs: number;
  readonly bestOutputScores: readonly number[];
}

export interface IPhysiologySnapshot {
  readonly cellularStress: number;
  readonly isSosActive: boolean;
  readonly effectiveTemperature: number;
  readonly effectiveMutationRate: number;
  readonly effectiveDuplicationRate: number;
  readonly isNearNative: boolean;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export class StressPhysiology {
  public static compute(ctx: IStressContext): IPhysiologySnapshot {
    const cellularStress = ctx.isSolved ? 0 : Math.min(1.0, ctx.stagnationGens / 120);
    const isSosActive = cellularStress > 0.35;
    const effectiveTemperature = clamp(
      0.05 + 0.17 * Math.min(1.0, ctx.stagnationGens / 80),
      0.03,
      0.25
    );
    const isNearNative = StressPhysiology.checkNearNative(ctx);
    const effectiveMutationRate = StressPhysiology.computeMutationRate(ctx, cellularStress, isNearNative);
    const effectiveDuplicationRate = ctx.enableDynamicGrowth
      ? Math.min(0.25, ctx.geneDuplicationRate * (1.0 + cellularStress * 2.0))
      : 0;

    return {
      cellularStress,
      isSosActive,
      effectiveTemperature,
      effectiveMutationRate,
      effectiveDuplicationRate,
      isNearNative
    };
  }

  private static checkNearNative(ctx: IStressContext): boolean {
    if (ctx.bestFitness >= 0.99) return true;
    if (ctx.bestCanalizedOutputs >= ctx.numOutputs) return true;
    if (ctx.bestExactMatchRatio >= 0.9375) return true;
    if (ctx.bestOutputScores.length > 0 && ctx.bestOutputScores.every(s => s >= 0.9375)) {
      return true;
    }
    return false;
  }

  private static computeMutationRate(
    ctx: IStressContext,
    cellularStress: number,
    isNearNative: boolean
  ): number {
    if (ctx.isSolved) return 0;
    const len = Math.max(1, ctx.genomeLength);
    if (isNearNative) {
      const cyclePhase = ctx.stagnationGens % 60;
      if (ctx.stagnationGens < 40 || cyclePhase < 30) {
        return clamp(1.5 / len, 0.001, 0.015);
      }
      return Math.min(0.035, clamp(4.0 / len, 0.003, 0.035) * (1.0 + cellularStress));
    }
    const baseRate = Math.min(clamp(4.0 / len, 0.003, 0.03), ctx.baseMutationRate);
    return Math.min(0.035, baseRate * (1.0 + cellularStress));
  }
}
