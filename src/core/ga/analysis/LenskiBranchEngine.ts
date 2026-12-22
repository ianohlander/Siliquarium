/**
 * BooleanGA-Synced Lenski LTEE Counterfactual Branching Engine.
 * Provides periodic fossil freezing (500-gen interval, milestones, bookmarks),
 * ancestral thawing, counterfactual branch forking, and lineage divergence metrics.
 */

import { GaAstFormatter } from '../ast/GaAstFormatter.js';
import { IGaStepTelemetry } from '../engine/GaEngine.js';

export type FossilTriggerReason =
  | 'PERIODIC_INTERVAL'
  | 'CONVERGED_MILESTONE'
  | 'CUSTOM_USER_BOOKMARK'
  | 'COUNTERFACTUAL_ROOT_FORK';

export type DivergenceClassification = 'CONVERGENT_PARALLEL' | 'DIVERGENT_CONTINGENT';

export interface ILenskiFossilSnapshot {
  readonly snapshotId: string;
  readonly branchId: string;
  readonly generation: number;
  readonly reason: FossilTriggerReason;
  readonly genotype: string;
  readonly genomeCodons: number;
  readonly fitness: number;
  readonly astInfix: string;
  readonly intronFraction: number;
  readonly populationStats: {
    readonly meanFitness: number;
    readonly populationSize: number;
    readonly stagnationGens: number;
  };
}

export interface ILenskiBranch {
  readonly branchId: string;
  readonly parentBranchId: string | null;
  readonly forkGen: number;
  readonly parameterOverrides: Readonly<Record<string, unknown>>;
  readonly snapshots: ILenskiFossilSnapshot[];
}

export class LenskiBranchEngine {
  private readonly fossilInterval: number;
  private readonly branches = new Map<string, ILenskiBranch>();
  private snapshotCounter: number = 0;

  constructor(fossilInterval: number = 500) {
    this.fossilInterval = Math.max(1, fossilInterval);
    this.branches.set('main', {
      branchId: 'main',
      parentBranchId: null,
      forkGen: 0,
      parameterOverrides: {},
      snapshots: []
    });
  }

  public getBranch(branchId: string): ILenskiBranch | null {
    return this.branches.get(branchId) ?? null;
  }

  public recordStepIfEligible(branchId: string, telemetry: IGaStepTelemetry): ILenskiFossilSnapshot | null {
    if (telemetry.isSolved) {
      return this.freezeFossil(branchId, telemetry, 'CONVERGED_MILESTONE');
    }
    if (telemetry.generation > 0 && telemetry.generation % this.fossilInterval === 0) {
      return this.freezeFossil(branchId, telemetry, 'PERIODIC_INTERVAL');
    }
    return null;
  }

  public freezeFossil(
    branchId: string,
    telemetry: IGaStepTelemetry,
    reason: FossilTriggerReason = 'CUSTOM_USER_BOOKMARK'
  ): ILenskiFossilSnapshot {
    const branch = this.branches.get(branchId);
    if (!branch) throw new Error(`Unknown Lenski branch: ${branchId}`);
    const best = telemetry.bestIndividual;
    const snap: ILenskiFossilSnapshot = {
      snapshotId: `snap_${++this.snapshotCounter}`,
      branchId,
      generation: telemetry.generation,
      reason,
      genotype: best.getGenotype(),
      genomeCodons: Math.floor(best.getGenotype().length / 6),
      fitness: telemetry.bestFitness,
      astInfix: GaAstFormatter.toInfix(best.getPrimaryAst()),
      intronFraction: best.getIntronFraction(),
      populationStats: {
        meanFitness: telemetry.meanFitness,
        populationSize: telemetry.populationSize,
        stagnationGens: telemetry.stagnationGens
      }
    };
    branch.snapshots.push(snap);
    return snap;
  }

  public thawAncestor(branchId: string, snapshotId: string): string {
    const branch = this.branches.get(branchId);
    const snap = branch?.snapshots.find(s => s.snapshotId === snapshotId);
    if (!snap) throw new Error(`Snapshot ${snapshotId} not found in branch ${branchId}`);
    return snap.genotype;
  }

  public createCounterfactualBranch(opts: {
    readonly newBranchId: string;
    readonly parentBranchId: string;
    readonly sourceSnapshotId: string;
    readonly parameterOverrides?: Readonly<Record<string, unknown>>;
  }): ILenskiBranch {
    const parent = this.branches.get(opts.parentBranchId);
    const source = parent?.snapshots.find(s => s.snapshotId === opts.sourceSnapshotId);
    if (!source) {
      throw new Error(`Cannot fork from missing snapshot ${opts.sourceSnapshotId}`);
    }
    const rootSnap: ILenskiFossilSnapshot = {
      ...source,
      snapshotId: `snap_${++this.snapshotCounter}`,
      branchId: opts.newBranchId,
      reason: 'COUNTERFACTUAL_ROOT_FORK'
    };
    const branch: ILenskiBranch = {
      branchId: opts.newBranchId,
      parentBranchId: opts.parentBranchId,
      forkGen: source.generation,
      parameterOverrides: opts.parameterOverrides ?? {},
      snapshots: [rootSnap]
    };
    this.branches.set(opts.newBranchId, branch);
    return branch;
  }

  public compareLineageDivergence(branchAId: string, branchBId: string): {
    readonly fitnessDelta: number;
    readonly classification: DivergenceClassification;
  } {
    const fitA = this.getBestBranchFitness(branchAId);
    const fitB = this.getBestBranchFitness(branchBId);
    const fitnessDelta = Math.abs(fitA - fitB);
    return {
      fitnessDelta,
      classification: fitnessDelta < 0.05 ? 'CONVERGENT_PARALLEL' : 'DIVERGENT_CONTINGENT'
    };
  }

  private getBestBranchFitness(branchId: string): number {
    const branch = this.branches.get(branchId);
    if (!branch || branch.snapshots.length === 0) return 0;
    let best = 0;
    for (const s of branch.snapshots) {
      if (s.fitness > best) best = s.fitness;
    }
    return best;
  }
}
