/**
 * BooleanGA-Synced Exhaustive Organ AST Validators (ENV2..ENV5).
 * Enforces [Zero-Simulation Invariant] in strictMode instead of falling back to canonical ASTs.
 */

import { GaAstEvaluator, IModuleEvaluator } from '../ast/GaAstEvaluator.js';
import { GaAstNode } from '../ast/GaAstNode.js';
import { GaCircuitPresets } from './GaCircuitPresets.js';

export interface IOrganValidationResult {
  readonly presetKey: string;
  readonly valid: boolean;
  readonly matchedOutputs: number;
  readonly totalOutputs: number;
}

export class EvolvedOrganValidators {
  public static validateOrgan(opts: {
    readonly presetKey: string;
    readonly outputAsts: readonly (GaAstNode | null)[];
    readonly strictMode?: boolean;
    readonly moduleRegistry?: IModuleEvaluator | null;
  }): IOrganValidationResult {
    const preset = GaCircuitPresets.get(opts.presetKey);
    if (!preset) {
      if (opts.strictMode) {
        throw new Error(`[Zero-Simulation Invariant] Unknown organ preset: ${opts.presetKey}`);
      }
      return { presetKey: opts.presetKey, valid: false, matchedOutputs: 0, totalOutputs: 0 };
    }

    let matchedOutputs = 0;
    for (let o = 0; o < preset.targetBitvectors.length; o++) {
      const ast = opts.outputAsts[o];
      if (!ast) continue;
      const bv = GaAstEvaluator.evaluateBitvector({
        ast,
        envBitvectors: preset.envBitvectors,
        numVars: preset.numVars,
        moduleRegistry: opts.moduleRegistry
      });
      if (bv === preset.targetBitvectors[o]) matchedOutputs++;
    }

    const valid = matchedOutputs === preset.targetBitvectors.length;
    if (!valid && opts.strictMode) {
      throw new Error(
        `[Zero-Simulation Invariant] Organ ${opts.presetKey} failed exhaustive validation (${matchedOutputs}/${preset.targetBitvectors.length})`
      );
    }

    return {
      presetKey: opts.presetKey,
      valid,
      matchedOutputs,
      totalOutputs: preset.targetBitvectors.length
    };
  }
}
