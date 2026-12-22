/**
 * BooleanGA-Synced Dembski Red Line 1 Provenance & Cycle Guard for BioModuleRegistry.
 */

import { BitvectorEnv, GaAstEvaluator, IModuleEvaluator } from '../ast/GaAstEvaluator.js';
import { GaAstNode } from '../ast/GaAstNode.js';
import { GaPrefixParser } from '../ast/GaPrefixParser.js';
import { GaCodonTranslator, IModuleSlotLookup } from '../codons/GaCodonTranslator.js';
import { OperonChannelEngine } from '../fitness/OperonChannelEngine.js';
import { PorinNoiseGenerator } from '../fitness/PorinNoiseGenerator.js';
import { IBioModuleSpec, IRegisteredBioModule } from './BioModuleRegistry.js';

const MAX_AST_DEPTH = 24;

export interface IModuleLookupRegistry extends IModuleSlotLookup, IModuleEvaluator {
  getModule(moduleId: string): IRegisteredBioModule | null;
}

export class BioModuleProvenanceGuard {
  public static validateRegistration(spec: IBioModuleSpec, registry: IModuleLookupRegistry): void {
    BioModuleProvenanceGuard.assertProvenanceGate(spec);
    BioModuleProvenanceGuard.assertCleanAst(spec.ast, 0);
    if (BioModuleProvenanceGuard.hasDanglingCallMod(spec.ast, registry)) {
      throw new Error(`[Dembski Red Line 1] Dangling CALL_MOD reference in module ${spec.id}`);
    }
    if (BioModuleProvenanceGuard.hasDependencyCycle(spec.id, spec.ast, registry)) {
      throw new Error(`[Dembski Red Line 1] Circular CALL_MOD dependency in module ${spec.id}`);
    }
    BioModuleProvenanceGuard.assertGenotypeEncodesAst(spec, registry);
  }

  public static hasDependencyCycle(
    rootId: string,
    ast: GaAstNode,
    registry: IModuleLookupRegistry
  ): boolean {
    const visited = new Set<string>();
    const stack: string[] = [];
    BioModuleProvenanceGuard.collectCallIds(ast, stack);
    while (stack.length > 0) {
      const id = stack.pop()!;
      if (id === rootId) return true;
      if (visited.has(id)) continue;
      visited.add(id);
      const target = registry.getModule(id);
      if (target) BioModuleProvenanceGuard.collectCallIds(target.ast, stack);
    }
    return false;
  }

  private static assertProvenanceGate(spec: IBioModuleSpec): void {
    if (spec.evolvedAtGen <= 0 || spec.exactMatchRatio < 1.0) {
      throw new Error(`[Dembski Red Line 1] Module ${spec.id} requires evolvedAtGen > 0 and exactMatchRatio >= 1.0`);
    }
    if (!/^[01]+$/.test(spec.genotype) || spec.genotype.length < 6) {
      throw new Error(`[Dembski Red Line 1] Module ${spec.id} requires authentic binary chromosome (>= 6 bits)`);
    }
  }

  private static assertCleanAst(node: GaAstNode, depth: number): void {
    if (depth > MAX_AST_DEPTH) throw new Error('[Dembski Red Line 1] AST exceeds maximum depth of 24');
    if (node.kind === 'UNARY_OP') BioModuleProvenanceGuard.assertCleanAst(node.child, depth + 1);
    else if (node.kind === 'BINARY_OP') {
      BioModuleProvenanceGuard.assertCleanAst(node.left, depth + 1);
      BioModuleProvenanceGuard.assertCleanAst(node.right, depth + 1);
    } else if (node.kind === 'CALL_MOD') {
      for (const a of node.args) BioModuleProvenanceGuard.assertCleanAst(a, depth + 1);
    }
  }

  private static hasDanglingCallMod(node: GaAstNode, registry: IModuleLookupRegistry): boolean {
    if (node.kind === 'UNARY_OP') return BioModuleProvenanceGuard.hasDanglingCallMod(node.child, registry);
    if (node.kind === 'BINARY_OP') {
      return BioModuleProvenanceGuard.hasDanglingCallMod(node.left, registry) ||
        BioModuleProvenanceGuard.hasDanglingCallMod(node.right, registry);
    }
    if (node.kind === 'CALL_MOD') {
      if (!registry.getModule(node.meta.moduleId)) return true;
      return node.args.some(a => BioModuleProvenanceGuard.hasDanglingCallMod(a, registry));
    }
    return false;
  }

  private static collectCallIds(node: GaAstNode, out: string[]): void {
    if (node.kind === 'UNARY_OP') BioModuleProvenanceGuard.collectCallIds(node.child, out);
    else if (node.kind === 'BINARY_OP') {
      BioModuleProvenanceGuard.collectCallIds(node.left, out);
      BioModuleProvenanceGuard.collectCallIds(node.right, out);
    } else if (node.kind === 'CALL_MOD') {
      out.push(node.meta.moduleId);
      for (const a of node.args) BioModuleProvenanceGuard.collectCallIds(a, out);
    }
  }

  private static assertGenotypeEncodesAst(spec: IBioModuleSpec, registry: IModuleLookupRegistry): void {
    const numVars = Math.max(1, Math.min(5, spec.arity));
    const env: BitvectorEnv = PorinNoiseGenerator.buildInputEnvBitvectors(numVars);
    const targetMask = GaAstEvaluator.evaluateBitvector({ ast: spec.ast, envBitvectors: env, numVars, moduleRegistry: registry });
    const parsed = GaPrefixParser.parseAll(GaCodonTranslator.translateBitstring(spec.genotype, registry));
    const pool = OperonChannelEngine.primeAndRefine({ fragments: parsed.fragments, envBitvectors: env, numVars, moduleRegistry: registry });
    const found = parsed.fragments.some(frag =>
      GaAstEvaluator.evaluateBitvector({ ast: frag, envBitvectors: pool.operonEnv, numVars, moduleRegistry: registry }) === targetMask
    );
    if (!found) {
      throw new Error(`[Dembski Red Line 1] Genotype-to-AST encoding proof failed for module ${spec.id}`);
    }
  }
}
