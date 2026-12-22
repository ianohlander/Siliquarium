/**
 * BooleanGA-Synced Track 3: BioHDL Recursive Nested Composite Hierarchy Engine.
 * Supports 3-color DFS graph validation, recursive tree construction,
 * de novo leaf synthesis via GaEngine, and topological evaluation with traceByPath.
 */

import { GaAstFormatter } from '../ast/GaAstFormatter.js';
import { GaAstEvaluator } from '../ast/GaAstEvaluator.js';
import { GaAstNode } from '../ast/GaAstNode.js';
import { GaEngine } from '../engine/GaEngine.js';
import { BioHdlCompiler, ICompiledOrganelle } from './BioHdlCompiler.js';
import {
  BioHdlDembskiLinter,
  IBioHdlCompositeModuleSpec,
  IBioHdlInstanceSpec,
  IBioHdlSpec
} from './BioHdlDembskiLinter.js';

export interface IHierarchyTreeNode {
  readonly id: string;
  readonly kind: 'MODULE' | 'ORGANELLE';
  readonly depth: number;
  readonly children: readonly IHierarchyTreeNode[];
}

export interface IGraphValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
}

export interface IEvolvedLeafEvaluator {
  readonly id: string;
  readonly inputs: readonly string[];
  readonly outputs: readonly string[];
  readonly outputAsts: readonly GaAstNode[];
}

export interface IHierarchyEvalResult {
  readonly outputs: Readonly<Record<string, boolean>>;
  readonly traceByPath: Readonly<Record<string, Readonly<Record<string, boolean>>>>;
}

export class BioHdlHierarchyEngine {
  public static validateGraph(spec: IBioHdlSpec): IGraphValidationResult {
    const errors: string[] = [];
    const lint = BioHdlDembskiLinter.audit(spec);
    for (const v of lint.violations) errors.push(`${v.code}: ${v.message}`);

    const orgIds = new Set(spec.organelles.map(o => o.id));
    const modMap = new Map<string, IBioHdlCompositeModuleSpec>();
    for (const m of spec.modules ?? []) modMap.set(m.id, m);

    BioHdlHierarchyEngine.checkUnresolvedTargets(spec, orgIds, modMap, errors);
    BioHdlHierarchyEngine.detectGraphCycles(modMap, errors);
    return { valid: errors.length === 0, errors };
  }

  private static checkUnresolvedTargets(
    spec: IBioHdlSpec,
    orgIds: ReadonlySet<string>,
    modMap: ReadonlyMap<string, IBioHdlCompositeModuleSpec>,
    errors: string[]
  ): void {
    if (!orgIds.has(spec.top_level) && !modMap.has(spec.top_level)) {
      errors.push(`Unresolved top_level target: ${spec.top_level}`);
    }
    for (const m of spec.modules ?? []) {
      for (const inst of m.instances) {
        if (!orgIds.has(inst.targetId) && !modMap.has(inst.targetId)) {
          errors.push(`Unresolved instance target "${inst.targetId}" in module "${m.id}"`);
        }
      }
    }
  }

  private static detectGraphCycles(
    modMap: ReadonlyMap<string, IBioHdlCompositeModuleSpec>,
    errors: string[]
  ): void {
    const color = new Map<string, number>();
    for (const id of modMap.keys()) {
      if ((color.get(id) ?? 0) === 0 && BioHdlHierarchyEngine.dfsHasCycle(id, modMap, color)) {
        errors.push(`Cycle detected in composite module graph involving "${id}"`);
      }
    }
  }

  private static dfsHasCycle(
    id: string,
    modMap: ReadonlyMap<string, IBioHdlCompositeModuleSpec>,
    color: Map<string, number>
  ): boolean {
    color.set(id, 1);
    const mod = modMap.get(id);
    for (const inst of mod?.instances ?? []) {
      const c = color.get(inst.targetId) ?? 0;
      if (c === 1 || (c === 0 && BioHdlHierarchyEngine.dfsHasCycle(inst.targetId, modMap, color))) {
        return true;
      }
    }
    color.set(id, 2);
    return false;
  }

  public static buildTree(spec: IBioHdlSpec): {
    readonly tree: IHierarchyTreeNode;
    readonly maxDepth: number;
    readonly isNestedHierarchy: boolean;
  } {
    const modMap = new Map<string, IBioHdlCompositeModuleSpec>();
    for (const m of spec.modules ?? []) modMap.set(m.id, m);

    const buildNode = (id: string, depth: number): IHierarchyTreeNode => {
      const mod = modMap.get(id);
      if (!mod) return { id, kind: 'ORGANELLE', depth, children: [] };
      const children = mod.instances.map(inst => buildNode(inst.targetId, depth + 1));
      return { id, kind: 'MODULE', depth, children };
    };

    const tree = buildNode(spec.top_level, 1);
    const maxDepth = BioHdlHierarchyEngine.computeMaxDepth(tree);
    const isNestedHierarchy = (spec.modules?.length ?? 0) > 0 && maxDepth >= 3;
    return { tree, maxDepth, isNestedHierarchy };
  }

  public static evolveOrganelleReal(opts: {
    readonly compiled: ICompiledOrganelle;
    readonly seed?: number | string;
    readonly maxGens?: number;
  }): IEvolvedLeafEvaluator {
    const outputAsts: GaAstNode[] = [];
    const maxGens = opts.maxGens ?? 2000;

    for (let o = 0; o < opts.compiled.outputs.length; o++) {
      const engine = new GaEngine({
        populationSize: 140,
        genomeLength: 144,
        mutationRate: 0.035,
        crossoverRate: 0.75,
        numDemes: 4,
        seed: opts.seed !== undefined ? `${opts.seed}_${o}` : undefined,
        targetBitvector: opts.compiled.targetBitvectors[o],
        envBitvectors: opts.compiled.envBitvectors,
        numVars: opts.compiled.numVars,
        dontCareMask: opts.compiled.dontCareMasks[o]
      });
      engine.run(maxGens, true);
      const best = engine.getBestIndividual();
      const rawAst = best?.getPrimaryAst();
      if (!best || !rawAst || !engine.getIsSolved()) {
        throw new Error(`De novo leaf synthesis failed for ${opts.compiled.id}.${opts.compiled.outputs[o]}`);
      }
      outputAsts.push(GaAstFormatter.expandOperonChannels(rawAst, best.getChannelAstMap()));
    }

    return {
      id: opts.compiled.id,
      inputs: opts.compiled.expandedInputs,
      outputs: opts.compiled.outputs,
      outputAsts
    };
  }

  public static evaluate(opts: {
    readonly spec: IBioHdlSpec;
    readonly leafEvaluators: ReadonlyMap<string, IEvolvedLeafEvaluator>;
    readonly inputs: Readonly<Record<string, boolean>>;
  }): IHierarchyEvalResult {
    const modMap = new Map<string, IBioHdlCompositeModuleSpec>();
    for (const m of opts.spec.modules ?? []) modMap.set(m.id, m);
    const traceByPath: Record<string, Readonly<Record<string, boolean>>> = {};

    const evalTarget = (
      targetId: string,
      inputValues: Readonly<Record<string, boolean>>,
      path: string
    ): Record<string, boolean> => {
      const leaf = opts.leafEvaluators.get(targetId);
      if (leaf) {
        const res = BioHdlHierarchyEngine.evalLeaf(leaf, inputValues);
        traceByPath[path] = { ...inputValues, ...res };
        return res;
      }
      const mod = modMap.get(targetId);
      if (!mod) throw new Error(`Missing target evaluator for "${targetId}"`);
      const nets: Record<string, boolean> = { ...inputValues };
      const ordered = BioHdlHierarchyEngine.orderInstancesTopologically(mod.instances, mod.inputs);
      for (const inst of ordered) {
        const childIn: Record<string, boolean> = {};
        for (const [port, net] of Object.entries(inst.inputMap)) {
          childIn[port] = Boolean(nets[net]);
        }
        const childOut = evalTarget(inst.targetId, childIn, `${path}/${inst.instanceId}`);
        for (const [port, net] of Object.entries(inst.outputMap)) {
          nets[net] = Boolean(childOut[port]);
        }
      }
      traceByPath[path] = { ...nets };
      const out: Record<string, boolean> = {};
      for (const o of mod.outputs) out[o] = Boolean(nets[o]);
      return out;
    };

    const outputs = evalTarget(opts.spec.top_level, opts.inputs, opts.spec.top_level);
    return { outputs, traceByPath };
  }

  private static evalLeaf(
    leaf: IEvolvedLeafEvaluator,
    inputValues: Readonly<Record<string, boolean>>
  ): Record<string, boolean> {
    const env: Record<string, boolean> = {};
    for (let i = 0; i < leaf.inputs.length; i++) {
      env[`IN${i}`] = Boolean(inputValues[leaf.inputs[i]]);
    }
    const out: Record<string, boolean> = {};
    for (let o = 0; o < leaf.outputs.length; o++) {
      out[leaf.outputs[o]] = GaAstEvaluator.evaluate(leaf.outputAsts[o], env);
    }
    return out;
  }

  private static orderInstancesTopologically(
    instances: readonly IBioHdlInstanceSpec[],
    moduleInputs: readonly string[]
  ): readonly IBioHdlInstanceSpec[] {
    const available = new Set<string>(moduleInputs);
    const remaining = [...instances];
    const ordered: IBioHdlInstanceSpec[] = [];

    while (remaining.length > 0) {
      const readyIdx = remaining.findIndex(inst =>
        Object.values(inst.inputMap).every(net => available.has(net))
      );
      const pickIdx = readyIdx >= 0 ? readyIdx : 0;
      const [inst] = remaining.splice(pickIdx, 1);
      ordered.push(inst);
      for (const net of Object.values(inst.outputMap)) available.add(net);
    }
    return ordered;
  }

  private static computeMaxDepth(node: IHierarchyTreeNode): number {
    if (node.children.length === 0) return node.depth;
    let maxD = node.depth;
    for (const c of node.children) {
      const d = BioHdlHierarchyEngine.computeMaxDepth(c);
      if (d > maxD) maxD = d;
    }
    return maxD;
  }
}

export { BioHdlCompiler };
