/**
 * BooleanGA-Synced Phase II Evo-Devo Callable Gene-Module Vault (BioModuleRegistry).
 * Enforces the Two Dembski Red Lines, Tiers 1-3 mutability, and physical gate accounting.
 */

import { BitvectorValue, GaAstEvaluator } from '../ast/GaAstEvaluator.js';
import { BinaryOpNode, CallModuleNode, GaAstNode, UnaryOpNode } from '../ast/GaAstNode.js';
import { GaPrefixParser } from '../ast/GaPrefixParser.js';
import { GaCodonTranslator, ICallableSlotInfo } from '../codons/GaCodonTranslator.js';
import { IPleiotropicMutableRegistry } from '../engine/GaEngine.js';
import { GaRngFn } from '../operators/GaPrng.js';
import { BioModuleProvenanceGuard } from './BioModuleProvenanceGuard.js';

export type ModuleMutabilityTier = 'immutable_vault' | 'pleiotropic_live' | 'ohno_paralog';

export interface IBioModuleSpec {
  readonly id: string;
  readonly name: string;
  readonly outputName?: string;
  readonly arity: number;
  readonly evolvedAtGen: number;
  readonly exactMatchRatio: number;
  readonly genotype: string;
  readonly ast: GaAstNode;
  readonly tier?: ModuleMutabilityTier;
  readonly paralogParentId?: string | null;
}

export interface IRegisteredBioModule {
  readonly id: string;
  readonly name: string;
  readonly outputName: string;
  readonly arity: number;
  readonly evolvedAtGen: number;
  readonly exactMatchRatio: number;
  readonly tier: ModuleMutabilityTier;
  readonly paralogParentId: string | null;
  genotype: string;
  ast: GaAstNode;
  mutationCount: number;
  physicalGateCount: number;
}

const MAX_EVAL_DEPTH = 8;
const MAX_INLINE_DEPTH = 8;
const MAX_NODE_COUNT_DEPTH = 12;

export class BioModuleRegistry implements IPleiotropicMutableRegistry {
  public static readonly MAX_SLOTS = 4;

  private readonly modules = new Map<string, IRegisteredBioModule>();
  private readonly slots: IRegisteredBioModule[] = [];

  public register(spec: IBioModuleSpec): IRegisteredBioModule {
    BioModuleProvenanceGuard.validateRegistration(spec, this);
    const record: IRegisteredBioModule = {
      id: spec.id,
      name: spec.name,
      outputName: spec.outputName ?? 'OUT',
      arity: Math.max(1, Math.min(4, spec.arity)),
      evolvedAtGen: spec.evolvedAtGen,
      exactMatchRatio: spec.exactMatchRatio,
      tier: spec.tier ?? 'immutable_vault',
      paralogParentId: spec.paralogParentId ?? null,
      genotype: spec.genotype,
      ast: spec.ast,
      mutationCount: 0,
      physicalGateCount: this.countPhysicalGates(spec.ast)
    };
    this.modules.set(record.id, record);
    this.bindSlotIfAvailable(record);
    return record;
  }

  public getSlot(slotIndex: number): ICallableSlotInfo | null {
    const mod = this.slots[slotIndex];
    if (!mod) return null;
    return { id: mod.id, name: mod.name, outputName: mod.outputName, arity: mod.arity };
  }

  public getModule(moduleId: string): IRegisteredBioModule | null {
    return this.modules.get(moduleId) ?? null;
  }

  public getAllModules(): readonly IRegisteredBioModule[] {
    return Array.from(this.modules.values());
  }

  public evaluateBoolean(moduleId: string, argValues: readonly boolean[], depth: number): boolean {
    const mod = this.modules.get(moduleId);
    if (!mod || depth > MAX_EVAL_DEPTH) return false;
    const env: Record<string, boolean> = {};
    for (let i = 0; i < argValues.length; i++) env[`IN${i}`] = Boolean(argValues[i]);
    return GaAstEvaluator.evaluate(mod.ast, env, this, depth);
  }

  public evaluateBitvector(opts: {
    readonly moduleId: string;
    readonly argVectors: readonly BitvectorValue[];
    readonly numVars: number;
    readonly mask: BitvectorValue;
    readonly depth: number;
  }): BitvectorValue {
    const mod = this.modules.get(opts.moduleId);
    if (!mod || opts.depth > MAX_EVAL_DEPTH) return typeof opts.mask === 'bigint' ? 0n : 0;
    const env: Record<string, BitvectorValue> = {};
    for (let i = 0; i < opts.argVectors.length; i++) env[`IN${i}`] = opts.argVectors[i];
    return GaAstEvaluator.evaluateBitvector({
      ast: mod.ast, envBitvectors: env, numVars: opts.numVars, moduleRegistry: this, depth: opts.depth
    });
  }

  public evaluateAnalog(opts: {
    readonly moduleId: string;
    readonly argVoltages: readonly Float64Array[];
    readonly numRows: number;
    readonly depth: number;
  }): Float64Array {
    const mod = this.modules.get(opts.moduleId);
    if (!mod || opts.depth > MAX_EVAL_DEPTH) return new Float64Array(opts.numRows);
    const analogEnv: Record<string, Float64Array> = {};
    for (let i = 0; i < opts.argVoltages.length; i++) analogEnv[`IN${i}`] = opts.argVoltages[i];
    const numVars = Math.max(1, Math.round(Math.log2(opts.numRows)));
    return GaAstEvaluator.evaluateAnalogVector({
      ast: mod.ast, envBitvectors: {}, numVars, operonAnalogEnv: analogEnv, moduleRegistry: this, depth: opts.depth
    });
  }

  public countPhysicalAstNodes(ast: GaAstNode, depth: number = 0): number {
    if (depth >= MAX_NODE_COUNT_DEPTH) return ast.nodeCount;
    if (ast.kind === 'VAR' || ast.kind === 'CONST') return 1;
    if (ast.kind === 'UNARY_OP') return 1 + this.countPhysicalAstNodes(ast.child, depth + 1);
    if (ast.kind === 'BINARY_OP') {
      return 1 + this.countPhysicalAstNodes(ast.left, depth + 1) + this.countPhysicalAstNodes(ast.right, depth + 1);
    }
    const mod = this.modules.get(ast.meta.moduleId);
    const argNodes = ast.args.reduce((sum, a) => sum + this.countPhysicalAstNodes(a, depth + 1), 0);
    return (mod ? this.countPhysicalAstNodes(mod.ast, depth + 1) : 1) + argNodes;
  }

  public countPhysicalGates(ast: GaAstNode, depth: number = 0): number {
    if (depth >= MAX_NODE_COUNT_DEPTH) return 0;
    if (ast.kind === 'VAR' || ast.kind === 'CONST') return 0;
    if (ast.kind === 'UNARY_OP') return 1 + this.countPhysicalGates(ast.child, depth + 1);
    if (ast.kind === 'BINARY_OP') {
      return 1 + this.countPhysicalGates(ast.left, depth + 1) + this.countPhysicalGates(ast.right, depth + 1);
    }
    const mod = this.modules.get(ast.meta.moduleId);
    const argGates = ast.args.reduce((sum, a) => sum + this.countPhysicalGates(a, depth + 1), 0);
    return (mod ? this.countPhysicalGates(mod.ast, depth + 1) : 0) + argGates;
  }

  public inlineCallModules(ast: GaAstNode, depth: number = 0): GaAstNode {
    if (depth >= MAX_INLINE_DEPTH || ast.kind === 'VAR' || ast.kind === 'CONST') return ast;
    if (ast.kind === 'UNARY_OP') return new UnaryOpNode(this.inlineCallModules(ast.child, depth + 1), ast.span);
    if (ast.kind === 'BINARY_OP') {
      return new BinaryOpNode(ast.op, this.inlineCallModules(ast.left, depth + 1), this.inlineCallModules(ast.right, depth + 1), ast.span);
    }
    const mod = this.modules.get(ast.meta.moduleId);
    if (!mod) return ast;
    const inlinedArgs = ast.args.map(a => this.inlineCallModules(a, depth + 1));
    return this.inlineCallModules(this.substituteVars(mod.ast, inlinedArgs), depth + 1);
  }

  public mutatePleiotropicModules(mutationRate: number, rng: GaRngFn): number {
    const prob = Math.min(0.05, mutationRate * 0.1);
    let mutatedCount = 0;
    for (const mod of this.modules.values()) {
      if (mod.tier === 'pleiotropic_live' && rng() < prob && this.tryFlipSingleBit(mod, rng)) {
        mutatedCount++;
      }
    }
    return mutatedCount;
  }

  private bindSlotIfAvailable(record: IRegisteredBioModule): void {
    if (this.slots.length >= BioModuleRegistry.MAX_SLOTS) return;
    if (!this.slots.some(s => s.id === record.id)) this.slots.push(record);
  }

  private tryFlipSingleBit(mod: IRegisteredBioModule, rng: GaRngFn): boolean {
    const bitIdx = Math.floor(rng() * mod.genotype.length);
    const flipped = mod.genotype[bitIdx] === '1' ? '0' : '1';
    const nextGeno = mod.genotype.slice(0, bitIdx) + flipped + mod.genotype.slice(bitIdx + 1);
    const parsed = GaPrefixParser.parseAll(GaCodonTranslator.translateBitstring(nextGeno, this));
    if (!parsed.primaryAst || BioModuleProvenanceGuard.hasDependencyCycle(mod.id, parsed.primaryAst, this)) return false;
    mod.genotype = nextGeno;
    mod.ast = parsed.primaryAst;
    mod.mutationCount++;
    mod.physicalGateCount = this.countPhysicalGates(parsed.primaryAst);
    return true;
  }

  private substituteVars(node: GaAstNode, args: readonly GaAstNode[]): GaAstNode {
    switch (node.kind) {
      case 'VAR': return this.resolveVarSub(node, args);
      case 'CONST': return node;
      case 'UNARY_OP': return new UnaryOpNode(this.substituteVars(node.child, args), node.span);
      case 'BINARY_OP': return new BinaryOpNode(node.op, this.substituteVars(node.left, args), this.substituteVars(node.right, args), node.span);
      case 'CALL_MOD': return new CallModuleNode(node.meta, node.args.map(a => this.substituteVars(a, args)), node.span);
    }
  }

  private resolveVarSub(node: GaAstNode & { readonly kind: 'VAR' }, args: readonly GaAstNode[]): GaAstNode {
    if (!node.name.startsWith('IN')) return node;
    const idx = parseInt(node.name.slice(2), 10);
    return idx >= 0 && idx < args.length ? args[idx] : node;
  }
}
