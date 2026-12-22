/**
 * BooleanGA-Synced AST Evaluation Engines:
 * 1. Crisp single-case Boolean evaluator
 * 2. Parallel 32-bit unsigned / BigInt bitvector evaluator
 * 3. Smooth algebraic hill2 voltage-margin surrogate with flat-output deflation guardrail
 */

import { GaAstNode } from './GaAstNode.js';

export type BitvectorValue = number | bigint;
export type BitvectorEnv = Readonly<Record<string, BitvectorValue>>;
export type AnalogEnv = Readonly<Record<string, Float64Array>>;

export interface IModuleEvaluator {
  evaluateBoolean(moduleId: string, argValues: readonly boolean[], depth: number): boolean;
  evaluateBitvector(opts: {
    moduleId: string;
    argVectors: readonly BitvectorValue[];
    numVars: number;
    mask: BitvectorValue;
    depth: number;
  }): BitvectorValue;
  evaluateAnalog(opts: {
    moduleId: string;
    argVoltages: readonly Float64Array[];
    numRows: number;
    depth: number;
  }): Float64Array;
}

export interface IBitvectorEvalOptions {
  readonly ast: GaAstNode;
  readonly envBitvectors: BitvectorEnv;
  readonly numVars: number;
  readonly moduleRegistry?: IModuleEvaluator | null;
  readonly depth?: number;
}

export interface IAnalogEvalOptions {
  readonly ast: GaAstNode;
  readonly envBitvectors: BitvectorEnv;
  readonly numVars: number;
  readonly operonAnalogEnv?: AnalogEnv | null;
  readonly moduleRegistry?: IModuleEvaluator | null;
  readonly depth?: number;
}

export interface IAnalogMarginOptions {
  readonly ast: GaAstNode;
  readonly voltages: Float64Array;
  readonly targetBitvector: BitvectorValue;
  readonly numVars: number;
}

const MAX_CALL_DEPTH = 8;

export class GaAstEvaluator {
  public static computeMask(numVars: number): BitvectorValue {
    if (numVars > 5) {
      return (1n << BigInt(1 << numVars)) - 1n;
    }
    return numVars === 5 ? 0xffffffff : ((1 << (1 << numVars)) - 1);
  }

  public static hill2(x: number): number {
    const x2 = x * x;
    const inv = 1.0 - x;
    const denom = x2 + inv * inv;
    return denom > 0 ? x2 / denom : 0.0;
  }

  public static evaluate(
    ast: GaAstNode,
    env: Readonly<Record<string, boolean>>,
    moduleRegistry?: IModuleEvaluator | null,
    depth: number = 0
  ): boolean {
    if (ast.kind === 'CONST') return ast.value;
    if (ast.kind === 'VAR') return Boolean(env[ast.name]);
    if (ast.kind === 'UNARY_OP') {
      return !GaAstEvaluator.evaluate(ast.child, env, moduleRegistry, depth);
    }
    if (ast.kind === 'BINARY_OP') {
      const l = GaAstEvaluator.evaluate(ast.left, env, moduleRegistry, depth);
      const r = GaAstEvaluator.evaluate(ast.right, env, moduleRegistry, depth);
      return ast.op === 'AND' ? (l && r) : (l || r);
    }
    if (!moduleRegistry || depth >= MAX_CALL_DEPTH) return false;
    const args = ast.args.map(a => GaAstEvaluator.evaluate(a, env, moduleRegistry, depth + 1));
    return moduleRegistry.evaluateBoolean(ast.meta.moduleId, args, depth + 1);
  }

  public static evaluateBitvector(opts: IBitvectorEvalOptions): BitvectorValue {
    const mask = GaAstEvaluator.computeMask(opts.numVars);
    const depth = opts.depth ?? 0;
    if (opts.numVars > 5) {
      return GaAstEvaluator.evalBigInt(opts.ast, { ...opts, mask: mask as bigint, depth });
    }
    return GaAstEvaluator.evalUint32(opts.ast, { ...opts, mask: mask as number, depth });
  }

  public static evaluateAnalogVector(opts: IAnalogEvalOptions): Float64Array {
    const numRows = 1 << opts.numVars;
    const depth = opts.depth ?? 0;
    return GaAstEvaluator.evalAnalogNode(opts, numRows, depth);
  }

  public static evaluateAnalogMargin(opts: IAnalogMarginOptions): number {
    if (opts.ast.nodeCount < 2) return 0.0;
    const n = 1 << opts.numVars;
    const v = opts.voltages;
    if (v.length < n) return 0.0;

    let mean = 0.0;
    for (let i = 0; i < n; i++) mean += v[i];
    mean /= n;

    let variance = 0.0;
    for (let i = 0; i < n; i++) {
      const d = v[i] - mean;
      variance += d * d;
    }
    variance /= n;
    if (variance < 0.002) return 0.0;

    let mse = 0.0;
    const isBig = typeof opts.targetBitvector === 'bigint';
    for (let m = 0; m < n; m++) {
      const bit = isBig
        ? Number(((opts.targetBitvector as bigint) >> BigInt(m)) & 1n)
        : (((opts.targetBitvector as number) >>> m) & 1);
      const diff = bit - v[m];
      mse += diff * diff;
    }
    return Math.max(0.0, 1.0 - mse / n);
  }

  private static evalUint32(
    ast: GaAstNode,
    ctx: {
      readonly envBitvectors: BitvectorEnv;
      readonly numVars: number;
      readonly mask: number;
      readonly moduleRegistry?: IModuleEvaluator | null;
      readonly depth: number;
    }
  ): number {
    const { envBitvectors: env, numVars, mask, moduleRegistry: reg, depth } = ctx;
    if (ast.kind === 'CONST') return ast.value ? (mask >>> 0) : 0;
    if (ast.kind === 'VAR') {
      const val = env[ast.name];
      return typeof val === 'number' ? ((val & mask) >>> 0) : 0;
    }
    if (ast.kind === 'UNARY_OP') {
      return ((~GaAstEvaluator.evalUint32(ast.child, ctx)) & mask) >>> 0;
    }
    if (ast.kind === 'BINARY_OP') {
      const l = GaAstEvaluator.evalUint32(ast.left, ctx);
      const r = GaAstEvaluator.evalUint32(ast.right, ctx);
      return ((ast.op === 'AND' ? (l & r) : (l | r)) & mask) >>> 0;
    }
    if (!reg || depth >= MAX_CALL_DEPTH) return 0;
    const nextCtx = { ...ctx, depth: depth + 1 };
    const argVectors = ast.args.map(a => GaAstEvaluator.evalUint32(a, nextCtx));
    const res = reg.evaluateBitvector({ moduleId: ast.meta.moduleId, argVectors, numVars, mask, depth: depth + 1 });
    return typeof res === 'number' ? ((res & mask) >>> 0) : Number(res & BigInt(mask));
  }

  private static evalBigInt(
    ast: GaAstNode,
    ctx: {
      readonly envBitvectors: BitvectorEnv;
      readonly numVars: number;
      readonly mask: bigint;
      readonly moduleRegistry?: IModuleEvaluator | null;
      readonly depth: number;
    }
  ): bigint {
    const { envBitvectors: env, numVars, mask, moduleRegistry: reg, depth } = ctx;
    if (ast.kind === 'CONST') return ast.value ? mask : 0n;
    if (ast.kind === 'VAR') {
      const val = env[ast.name];
      if (typeof val === 'bigint') return val & mask;
      return typeof val === 'number' ? (BigInt(val >>> 0) & mask) : 0n;
    }
    if (ast.kind === 'UNARY_OP') {
      return (~GaAstEvaluator.evalBigInt(ast.child, ctx)) & mask;
    }
    if (ast.kind === 'BINARY_OP') {
      const l = GaAstEvaluator.evalBigInt(ast.left, ctx);
      const r = GaAstEvaluator.evalBigInt(ast.right, ctx);
      return (ast.op === 'AND' ? (l & r) : (l | r)) & mask;
    }
    if (!reg || depth >= MAX_CALL_DEPTH) return 0n;
    const nextCtx = { ...ctx, depth: depth + 1 };
    const argVectors = ast.args.map(a => GaAstEvaluator.evalBigInt(a, nextCtx));
    const res = reg.evaluateBitvector({ moduleId: ast.meta.moduleId, argVectors, numVars, mask, depth: depth + 1 });
    return typeof res === 'bigint' ? (res & mask) : (BigInt(res >>> 0) & mask);
  }

  private static evalAnalogNode(
    opts: IAnalogEvalOptions,
    numRows: number,
    depth: number
  ): Float64Array {
    const ast = opts.ast;
    if (ast.kind === 'CONST') {
      return new Float64Array(numRows).fill(ast.value ? 1.0 : 0.0);
    }
    if (ast.kind === 'VAR') {
      return GaAstEvaluator.resolveAnalogVar(ast.name, opts, numRows);
    }
    if (ast.kind === 'UNARY_OP') {
      const c = GaAstEvaluator.evalAnalogNode({ ...opts, ast: ast.child }, numRows, depth);
      const out = new Float64Array(numRows);
      for (let i = 0; i < numRows; i++) out[i] = 1.0 - c[i];
      return out;
    }
    if (ast.kind === 'BINARY_OP') {
      return GaAstEvaluator.evalAnalogBinary(ast, opts, numRows, depth);
    }
    if (!opts.moduleRegistry || depth >= MAX_CALL_DEPTH) {
      return new Float64Array(numRows);
    }
    const argVoltages = ast.args.map(a => GaAstEvaluator.evalAnalogNode({ ...opts, ast: a }, numRows, depth + 1));
    return opts.moduleRegistry.evaluateAnalog({ moduleId: ast.meta.moduleId, argVoltages, numRows, depth: depth + 1 });
  }

  private static resolveAnalogVar(
    name: string,
    opts: IAnalogEvalOptions,
    numRows: number
  ): Float64Array {
    const cached = opts.operonAnalogEnv?.[name];
    if (cached && cached.length === numRows) return cached;
    const bv = opts.envBitvectors[name];
    const out = new Float64Array(numRows);
    if (bv === undefined) return out;
    const isBig = typeof bv === 'bigint';
    for (let m = 0; m < numRows; m++) {
      const bit = isBig ? Number(((bv as bigint) >> BigInt(m)) & 1n) : (((bv as number) >>> m) & 1);
      out[m] = bit ? 1.0 : 0.0;
    }
    return out;
  }

  private static evalAnalogBinary(
    ast: { readonly op: 'AND' | 'OR'; readonly left: GaAstNode; readonly right: GaAstNode },
    opts: IAnalogEvalOptions,
    numRows: number,
    depth: number
  ): Float64Array {
    const lv = GaAstEvaluator.evalAnalogNode({ ...opts, ast: ast.left }, numRows, depth);
    const rv = GaAstEvaluator.evalAnalogNode({ ...opts, ast: ast.right }, numRows, depth);
    const out = new Float64Array(numRows);
    if (ast.op === 'AND') {
      for (let i = 0; i < numRows; i++) out[i] = GaAstEvaluator.hill2(lv[i] * rv[i]);
    } else {
      for (let i = 0; i < numRows; i++) out[i] = GaAstEvaluator.hill2(lv[i] + rv[i] - lv[i] * rv[i]);
    }
    return out;
  }
}
