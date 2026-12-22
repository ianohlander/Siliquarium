/**
 * BooleanGA-Synced Sequential Unrolling Verifier.
 * Expands T0..T5 operon references (max depth 12) and simulates multi-cycle
 * stateful sequences (CLOCK_OSCILLATOR, D_LATCH, REGISTER_1BIT).
 */

import { GaAstFormatter } from '../ast/GaAstFormatter.js';
import { GaAstEvaluator, IModuleEvaluator } from '../ast/GaAstEvaluator.js';
import { GaAstNode } from '../ast/GaAstNode.js';

export interface ISequentialStep {
  readonly inputs: Readonly<Record<string, boolean>>;
  readonly expectedQ: boolean;
}

export interface ISequentialVerifyOptions {
  readonly ast: GaAstNode;
  readonly channelAstMap: Readonly<Record<string, GaAstNode>>;
  readonly sequence: readonly ISequentialStep[];
  readonly qPrevVar?: string;
  readonly moduleRegistry?: IModuleEvaluator | null;
}

export interface ISequentialVerifyResult {
  readonly passed: number;
  readonly total: number;
  readonly ratio: number;
  readonly isFullyVerified: boolean;
}

export class SequentialUnrollVerifier {
  public static expandSequentialAst(
    ast: GaAstNode,
    channelAstMap: Readonly<Record<string, GaAstNode>>
  ): GaAstNode {
    return GaAstFormatter.expandOperonChannels(ast, channelAstMap, 12);
  }

  public static verify(opts: ISequentialVerifyOptions): ISequentialVerifyResult {
    const expanded = SequentialUnrollVerifier.expandSequentialAst(opts.ast, opts.channelAstMap);
    const qKey = opts.qPrevVar ?? 'IN0';
    let qState = false;
    let passed = 0;

    for (const step of opts.sequence) {
      const env: Record<string, boolean> = {
        ...step.inputs,
        Qprev: qState,
        [qKey]: qState
      };
      const out = GaAstEvaluator.evaluate(expanded, env, opts.moduleRegistry);
      if (out === Boolean(step.expectedQ)) {
        passed++;
      }
      qState = out;
    }

    const total = Math.max(1, opts.sequence.length);
    const ratio = passed / total;
    return {
      passed,
      total,
      ratio,
      isFullyVerified: ratio >= 1.0
    };
  }
}
