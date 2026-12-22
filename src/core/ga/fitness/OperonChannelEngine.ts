/**
 * BooleanGA-Synced Cytoplasmic Operon Channels (T0..T5 / W0..W5).
 * Enables DAG/shared-logic emergence via 2-pass priming/refinement
 * and 6-pass fixed-point synchronization.
 */

import { GaAstFormatter } from '../ast/GaAstFormatter.js';
import {
  BitvectorEnv,
  BitvectorValue,
  GaAstEvaluator,
  IModuleEvaluator
} from '../ast/GaAstEvaluator.js';
import { GaAstNode } from '../ast/GaAstNode.js';
import { OPERON_CHANNEL_COUNT, OperonCycleGuard } from './OperonCycleGuard.js';

export interface IOperonBuildOptions {
  readonly fragments: readonly GaAstNode[];
  readonly envBitvectors: BitvectorEnv;
  readonly numVars: number;
  readonly moduleRegistry?: IModuleEvaluator | null;
}

export interface IOperonPoolResult {
  readonly operonEnv: Record<string, BitvectorValue>;
  readonly operonAnalogEnv: Record<string, Float64Array>;
  readonly channelAstMap: Record<string, GaAstNode>;
  readonly tapsNoise: readonly boolean[];
}

interface IOperonState {
  readonly operonEnv: Record<string, BitvectorValue>;
  readonly operonAnalogEnv: Record<string, Float64Array>;
  readonly affinities: number[];
  readonly sourceFrags: number[];
  readonly tapsNoise: boolean[];
  readonly fragVars: readonly ReadonlySet<string>[];
  readonly mask: BitvectorValue;
  cursor: number;
}

export class OperonChannelEngine {
  public static countActiveDimensions(bv: number, numVars: number, mask: number): number {
    return OperonCycleGuard.countActiveDimensions(bv, numVars, mask);
  }

  public static isFragmentNoisy(
    vars: ReadonlySet<string>,
    numVars: number,
    tapsNoise: readonly boolean[]
  ): boolean {
    return OperonCycleGuard.isFragmentNoisy(vars, numVars, tapsNoise);
  }

  public static computeFragmentAffinity(opts: {
    readonly ast: GaAstNode;
    readonly bv: BitvectorValue;
    readonly isFragNoisy: boolean;
    readonly numVars: number;
    readonly mask: BitvectorValue;
  }): number {
    if (opts.isFragNoisy || opts.ast.nodeCount < 3) return 0;
    const zero = typeof opts.mask === 'bigint' ? 0n : 0;
    if (opts.bv === zero || opts.bv === opts.mask) return 0;
    if (opts.numVars <= 5) {
      const dims = OperonCycleGuard.countActiveDimensions(opts.bv as number, opts.numVars, opts.mask as number);
      if (dims <= 1) return 0;
    }
    return 64.0 / (1.0 + 0.05 * opts.ast.nodeCount);
  }

  public static primeAndRefine(opts: IOperonBuildOptions): IOperonPoolResult {
    const state: IOperonState = {
      operonEnv: { ...opts.envBitvectors },
      operonAnalogEnv: {},
      affinities: new Array<number>(OPERON_CHANNEL_COUNT).fill(0),
      sourceFrags: new Array<number>(OPERON_CHANNEL_COUNT).fill(-1),
      tapsNoise: new Array<boolean>(OPERON_CHANNEL_COUNT).fill(true),
      fragVars: opts.fragments.map(f => GaAstFormatter.collectVariables(f)),
      mask: GaAstEvaluator.computeMask(opts.numVars),
      cursor: 0
    };

    for (let k = 0; k < opts.fragments.length; k++) OperonChannelEngine.primeFragment(opts, state, k);
    for (let k = 0; k < opts.fragments.length; k++) OperonChannelEngine.refineFragment(opts, state, k);
    for (let pass = 0; pass < 6; pass++) OperonChannelEngine.syncSinglePass(opts, state);

    const channelAstMap: Record<string, GaAstNode> = {};
    for (let c = 0; c < OPERON_CHANNEL_COUNT; c++) {
      const src = state.sourceFrags[c];
      if (src >= 0 && src < opts.fragments.length) {
        channelAstMap[`T${c}`] = opts.fragments[src];
        channelAstMap[`W${c}`] = opts.fragments[src];
      }
    }
    return { operonEnv: state.operonEnv, operonAnalogEnv: state.operonAnalogEnv, channelAstMap, tapsNoise: state.tapsNoise };
  }

  private static primeFragment(opts: IOperonBuildOptions, state: IOperonState, k: number): void {
    const evalInfo = OperonChannelEngine.evaluateCandidate(opts, state, k);
    if (evalInfo.affinity <= 0 || OperonChannelEngine.isDuplicateBv(state, evalInfo.bv)) return;
    if (state.cursor < OPERON_CHANNEL_COUNT) {
      OperonChannelEngine.assignSlot(opts, state, { slot: state.cursor++, fragIdx: k, ...evalInfo });
      return;
    }
    const minSlot = OperonCycleGuard.getMinAffinityChannel(opts.fragments, state, k);
    if (minSlot.idx >= 0 && evalInfo.affinity > minSlot.eff) {
      OperonChannelEngine.assignSlot(opts, state, { slot: minSlot.idx, fragIdx: k, ...evalInfo });
    }
  }

  private static refineFragment(opts: IOperonBuildOptions, state: IOperonState, k: number): void {
    const evalInfo = OperonChannelEngine.evaluateCandidate(opts, state, k);
    const existingIdx = state.sourceFrags.indexOf(k);
    if (existingIdx >= 0) {
      OperonChannelEngine.assignSlot(opts, state, { slot: existingIdx, fragIdx: k, ...evalInfo });
      return;
    }
    if (evalInfo.affinity <= 0 || OperonChannelEngine.isDuplicateBv(state, evalInfo.bv)) return;
    const minSlot = OperonCycleGuard.getMinAffinityChannel(opts.fragments, state, k);
    if (minSlot.idx >= 0 && evalInfo.affinity > minSlot.eff) {
      OperonChannelEngine.assignSlot(opts, state, { slot: minSlot.idx, fragIdx: k, ...evalInfo });
    }
  }

  private static syncSinglePass(opts: IOperonBuildOptions, state: IOperonState): void {
    for (let c = 0; c < OPERON_CHANNEL_COUNT; c++) {
      const src = state.sourceFrags[c];
      if (src < 0) continue;
      const frag = opts.fragments[src];
      state.operonEnv[`T${c}`] = GaAstEvaluator.evaluateBitvector({
        ast: frag, envBitvectors: state.operonEnv, numVars: opts.numVars, moduleRegistry: opts.moduleRegistry
      });
      state.operonAnalogEnv[`T${c}`] = GaAstEvaluator.evaluateAnalogVector({
        ast: frag, envBitvectors: state.operonEnv, numVars: opts.numVars,
        operonAnalogEnv: state.operonAnalogEnv, moduleRegistry: opts.moduleRegistry
      });
      state.tapsNoise[c] = OperonCycleGuard.isFragmentNoisy(state.fragVars[src], opts.numVars, state.tapsNoise);
    }
  }

  private static evaluateCandidate(opts: IOperonBuildOptions, state: IOperonState, k: number): {
    readonly bv: BitvectorValue;
    readonly affinity: number;
    readonly noisy: boolean;
  } {
    const frag = opts.fragments[k];
    const bv = GaAstEvaluator.evaluateBitvector({
      ast: frag, envBitvectors: state.operonEnv, numVars: opts.numVars, moduleRegistry: opts.moduleRegistry
    });
    const noisy = OperonCycleGuard.isFragmentNoisy(state.fragVars[k], opts.numVars, state.tapsNoise);
    const affinity = OperonChannelEngine.computeFragmentAffinity({
      ast: frag, bv, isFragNoisy: noisy, numVars: opts.numVars, mask: state.mask
    });
    return { bv, affinity, noisy };
  }

  private static assignSlot(
    opts: IOperonBuildOptions,
    state: IOperonState,
    entry: { readonly slot: number; readonly fragIdx: number; readonly bv: BitvectorValue; readonly affinity: number; readonly noisy: boolean }
  ): void {
    state.sourceFrags[entry.slot] = entry.fragIdx;
    state.affinities[entry.slot] = entry.affinity;
    state.tapsNoise[entry.slot] = entry.noisy;
    state.operonEnv[`T${entry.slot}`] = entry.bv;
    state.operonAnalogEnv[`T${entry.slot}`] = GaAstEvaluator.evaluateAnalogVector({
      ast: opts.fragments[entry.fragIdx], envBitvectors: state.operonEnv, numVars: opts.numVars,
      operonAnalogEnv: state.operonAnalogEnv, moduleRegistry: opts.moduleRegistry
    });
  }

  private static isDuplicateBv(state: IOperonState, bv: BitvectorValue): boolean {
    for (let c = 0; c < OPERON_CHANNEL_COUNT; c++) {
      if (state.sourceFrags[c] >= 0 && state.operonEnv[`T${c}`] === bv) return true;
    }
    return false;
  }
}
