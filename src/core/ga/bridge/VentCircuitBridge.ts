/**
 * Siliquarium Open-Ended Vent-to-GA Circuit Bridge.
 * Evaluates a Silicoid's 1D GenomeSafe bitstring as multi-fragment Prefix ASTs
 * with cytoplasmic operon channels (T0..T5) and callable toolkit modules (MOD0..MOD3),
 * driven strictly by local scalar vent micro-environments with ZERO target smuggling (I_+ = 0).
 */

import { GaAstEvaluator } from '../ast/GaAstEvaluator.js';
import { GaAstNode } from '../ast/GaAstNode.js';
import { GaPrefixParser } from '../ast/GaPrefixParser.js';
import { GaCodonTranslator } from '../codons/GaCodonTranslator.js';
import { BioModuleRegistry } from '../modules/BioModuleRegistry.js';
import { IScalarMicroEnvironment } from '../../physics/BiomeProfile.js';

export interface ISensoryThresholds {
  readonly streamA?: number;
  readonly streamB?: number;
  readonly streamC?: number;
  readonly streamD?: number;
  readonly toxin?: number;
  readonly ir?: number;
  readonly acoustic?: number;
  readonly quorumOrRedox?: number;
}

export interface IVentBridgeTickResult {
  readonly catalysisActive: boolean;
  readonly septumActive: boolean;
  readonly shieldActive: boolean;
  readonly quorumSecreteActive: boolean;
  readonly physicalGateCount: number;
  readonly toggleCount: number;
  readonly activeOperonChannels: number;
  readonly fragmentCount: number;
}

const DEFAULT_THRESHOLDS: Required<ISensoryThresholds> = Object.freeze({
  streamA: 0.25,
  streamB: 0.25,
  streamC: 0.25,
  streamD: 0.25,
  toxin: 0.35,
  ir: 0.30,
  acoustic: 0.30,
  quorumOrRedox: 0.30
});

export class VentCircuitBridge {
  private readonly fragments: readonly GaAstNode[];
  private readonly thresholds: Required<ISensoryThresholds>;
  private readonly moduleRegistry: BioModuleRegistry | null;
  private readonly lastOutputs: boolean[] = [false, false, false, false];
  private readonly physicalGateCount: number;

  constructor(opts: {
    readonly genotype: string;
    readonly moduleRegistry?: BioModuleRegistry | null;
    readonly thresholds?: ISensoryThresholds;
  }) {
    this.moduleRegistry = opts.moduleRegistry ?? null;
    this.thresholds = { ...DEFAULT_THRESHOLDS, ...(opts.thresholds ?? {}) };
    const tokens = GaCodonTranslator.translateBitstring(opts.genotype, this.moduleRegistry);
    const parsed = GaPrefixParser.parseAll(tokens);
    this.fragments = parsed.fragments;
    this.physicalGateCount = this.computeTotalPhysicalGates();
  }

  public getFragments(): readonly GaAstNode[] { return this.fragments; }
  public getPhysicalGateCount(): number { return this.physicalGateCount; }

  public stepMicroEnvironment(microEnv: IScalarMicroEnvironment): IVentBridgeTickResult {
    const env = this.buildSensoryEnv(microEnv);
    const activeOperons = this.populateOperonChannels(env);

    const nextOuts = [false, false, false, false];
    let toggles = 0;
    for (let i = 0; i < 4; i++) {
      const frag = this.fragments[i];
      const val = frag ? GaAstEvaluator.evaluate(frag, env, this.moduleRegistry) : false;
      nextOuts[i] = val;
      if (val !== this.lastOutputs[i]) {
        toggles += Math.max(1, this.countFragmentPhysicalGates(frag));
        this.lastOutputs[i] = val;
      }
    }

    return {
      catalysisActive: nextOuts[0],
      septumActive: nextOuts[1],
      shieldActive: nextOuts[2],
      quorumSecreteActive: nextOuts[3],
      physicalGateCount: this.physicalGateCount,
      toggleCount: toggles,
      activeOperonChannels: activeOperons,
      fragmentCount: this.fragments.length
    };
  }

  private buildSensoryEnv(m: IScalarMicroEnvironment): Record<string, boolean> {
    const t = this.thresholds;
    return {
      IN0: m.concentrationA >= t.streamA,
      IN1: m.concentrationB >= t.streamB,
      IN2: m.concentrationC >= t.streamC,
      IN3: m.concentrationD >= t.streamD,
      IN4: m.toxinConcentration >= t.toxin,
      IN5: m.irFlux >= t.ir,
      IN6: m.acousticIntensity >= t.acoustic,
      IN7: Math.max(m.quorumSignal, m.redoxPotential) >= t.quorumOrRedox
    };
  }

  private populateOperonChannels(env: Record<string, boolean>): number {
    let bound = 0;
    for (let c = 0; c < 6 && c < this.fragments.length; c++) {
      const frag = this.fragments[c];
      if (frag.nodeCount < 2) continue;
      const val = GaAstEvaluator.evaluate(frag, env, this.moduleRegistry);
      env[`T${c}`] = val;
      env[`W${c}`] = val;
      bound++;
    }
    return bound;
  }

  private computeTotalPhysicalGates(): number {
    let total = 0;
    for (let i = 0; i < 4 && i < this.fragments.length; i++) {
      total += this.countFragmentPhysicalGates(this.fragments[i]);
    }
    return total;
  }

  private countFragmentPhysicalGates(ast: GaAstNode | undefined): number {
    if (!ast) return 0;
    if (this.moduleRegistry) return this.moduleRegistry.countPhysicalGates(ast);
    if (ast.kind === 'VAR' || ast.kind === 'CONST') return 0;
    if (ast.kind === 'UNARY_OP') return 1 + this.countFragmentPhysicalGates(ast.child);
    if (ast.kind === 'BINARY_OP') {
      return 1 + this.countFragmentPhysicalGates(ast.left) + this.countFragmentPhysicalGates(ast.right);
    }
    return 1;
  }
}
