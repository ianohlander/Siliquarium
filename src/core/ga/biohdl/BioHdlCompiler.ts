/**
 * BooleanGA-Synced Track 3: BioHDL Leaf Organelle Compiler.
 * Expands bus syntax (e.g., Pixel_A[1..0]) up to 8 inputs and compiles
 * truth tables into bitvector targets, dontCareMasks, and envBitvectors.
 */

import { BitvectorEnv, BitvectorValue } from '../ast/GaAstEvaluator.js';
import { PorinNoiseGenerator } from '../fitness/PorinNoiseGenerator.js';
import { IBioHdlOrganelleSpec } from './BioHdlDembskiLinter.js';

export interface ICompiledOrganelle {
  readonly id: string;
  readonly expandedInputs: readonly string[];
  readonly outputs: readonly string[];
  readonly numVars: number;
  readonly targetBitvectors: readonly BitvectorValue[];
  readonly dontCareMasks: readonly (readonly boolean[])[];
  readonly envBitvectors: BitvectorEnv;
}

export class BioHdlCompiler {
  public static expandBusList(signals: readonly string[]): string[] {
    const out: string[] = [];
    for (const sig of signals) {
      const match = /^([A-Za-z0-9_]+)\[(\d+)\.\.(\d+)\]$/.exec(sig.trim());
      if (!match) {
        out.push(sig.trim());
        continue;
      }
      const prefix = match[1];
      const hi = parseInt(match[2], 10);
      const lo = parseInt(match[3], 10);
      const step = hi >= lo ? -1 : 1;
      for (let i = hi; step < 0 ? i >= lo : i <= lo; i += step) {
        out.push(`${prefix}[${i}]`);
      }
    }
    return out;
  }

  public static compileOrganelle(spec: IBioHdlOrganelleSpec): ICompiledOrganelle {
    const expandedInputs = BioHdlCompiler.expandBusList(spec.inputs);
    const numVars = expandedInputs.length;
    if (numVars < 1 || numVars > 8) {
      throw new Error(`Organelle "${spec.id}" must have 1..8 expanded inputs (got ${numVars})`);
    }
    const numRows = 1 << numVars;
    const numOutputs = spec.outputs.length;
    const useBig = numVars > 5;

    const targetBitvectors: BitvectorValue[] = Array.from({ length: numOutputs }, () => (useBig ? 0n : 0));
    const dontCareMasks: boolean[][] = Array.from({ length: numOutputs }, () => new Array<boolean>(numRows).fill(false));

    const limit = Math.min(spec.truthTable.length, numRows);
    for (let r = 0; r < limit; r++) {
      BioHdlCompiler.applyTruthRow({ row: spec.truthTable[r], rowIdx: r, useBig, targetBitvectors, dontCareMasks });
    }

    return {
      id: spec.id,
      expandedInputs,
      outputs: spec.outputs,
      numVars,
      targetBitvectors,
      dontCareMasks,
      envBitvectors: PorinNoiseGenerator.buildInputEnvBitvectors(numVars, targetBitvectors)
    };
  }

  private static applyTruthRow(ctx: {
    readonly row: readonly (0 | 1 | 'X' | 'x' | '-' | number | string)[];
    readonly rowIdx: number;
    readonly useBig: boolean;
    readonly targetBitvectors: BitvectorValue[];
    readonly dontCareMasks: boolean[][];
  }): void {
    for (let o = 0; o < ctx.targetBitvectors.length; o++) {
      const val = ctx.row[o];
      if (val === 'X' || val === 'x' || val === '-') {
        ctx.dontCareMasks[o][ctx.rowIdx] = true;
      } else if (val === 1 || val === '1') {
        ctx.targetBitvectors[o] = ctx.useBig
          ? (ctx.targetBitvectors[o] as bigint) | (1n << BigInt(ctx.rowIdx))
          : (((ctx.targetBitvectors[o] as number) | (1 << ctx.rowIdx)) >>> 0);
      }
    }
  }
}
