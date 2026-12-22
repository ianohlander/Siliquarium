/**
 * BooleanGA-Synced Individual Organism Entity.
 * Encapsulates genotype, codon translation, AST morphogenesis, operon priming,
 * thermal noise penalty, Soft-Liebig multi-output viability, and sigmoidal parsimony.
 */

import { GaAstFormatter } from '../ast/GaAstFormatter.js';
import {
  BitvectorEnv,
  BitvectorValue,
  GaAstEvaluator,
  IModuleEvaluator
} from '../ast/GaAstEvaluator.js';
import { GaAstNode } from '../ast/GaAstNode.js';
import { GaPrefixParser } from '../ast/GaPrefixParser.js';
import { GaCodonTranslator, IModuleSlotLookup } from '../codons/GaCodonTranslator.js';
import { HypercubeMetric, IHypercubeResult } from '../fitness/HypercubeMetric.js';
import { OperonChannelEngine } from '../fitness/OperonChannelEngine.js';

export interface IModuleRegistryAdapter extends IModuleSlotLookup, IModuleEvaluator {
  countPhysicalAstNodes(ast: GaAstNode): number;
}

export interface IIndividualEvalOptions {
  readonly targetBitvector: BitvectorValue;
  readonly envBitvectors: BitvectorEnv | null;
  readonly numVars: number;
  readonly parsimonyWeight?: number;
  readonly dontCareMask?: readonly boolean[] | null;
  readonly moduleRegistry?: IModuleRegistryAdapter | null;
}

export interface IMultiOutputEvalOptions {
  readonly targetBitvectors: readonly BitvectorValue[];
  readonly envBitvectors: BitvectorEnv | null;
  readonly numVars: number;
  readonly parsimonyWeight?: number;
  readonly dontCareMasks?: readonly (readonly boolean[] | null)[] | null;
  readonly moduleRegistry?: IModuleRegistryAdapter | null;
}

interface IEvaluatedFragment {
  readonly ast: GaAstNode;
  readonly bv: BitvectorValue;
  readonly voltages: Float64Array;
  readonly effectiveNodes: number;
  readonly isNoisy: boolean;
}

export class GaIndividual {
  private readonly genotype: string;
  private fragments: readonly GaAstNode[] = [];
  private primaryAst: GaAstNode | null = null;
  private outputAsts: readonly (GaAstNode | null)[] = [];
  private channelAstMap: Record<string, GaAstNode> = {};
  private intronFraction: number = 1.0;
  private fitness: number = 0;
  private exactMatchRatio: number = 0;
  private rawRowMatchRatio: number = 0;
  private canalizedOutputs: number = 0;
  private outputScores: number[] = [];
  private matchMasks: number[] = [];
  private evaluatedTruthTable: string = '0';

  constructor(genotype: string, moduleRegistry?: IModuleSlotLookup | null) {
    this.genotype = genotype;
    this.parseGenotype(moduleRegistry);
  }

  public getGenotype(): string { return this.genotype; }
  public getFragments(): readonly GaAstNode[] { return this.fragments; }
  public getPrimaryAst(): GaAstNode | null { return this.primaryAst; }
  public getOutputAsts(): readonly (GaAstNode | null)[] { return this.outputAsts; }
  public getChannelAstMap(): Readonly<Record<string, GaAstNode>> { return this.channelAstMap; }
  public getIntronFraction(): number { return this.intronFraction; }
  public getFitness(): number { return this.fitness; }
  public getExactMatchRatio(): number { return this.exactMatchRatio; }
  public getRawRowMatchRatio(): number { return this.rawRowMatchRatio; }
  public getCanalizedOutputs(): number { return this.canalizedOutputs; }
  public getOutputScores(): readonly number[] { return this.outputScores; }
  public getMatchMasks(): readonly number[] { return this.matchMasks; }
  public getEvaluatedTruthTable(): string { return this.evaluatedTruthTable; }

  public demoteSequentialFailure(ratio: number): void {
    this.exactMatchRatio = Math.min(this.exactMatchRatio, ratio);
    this.canalizedOutputs = 0;
    this.fitness = Math.min(this.fitness, ratio * 0.95);
  }

  public clone(moduleRegistry?: IModuleSlotLookup | null): GaIndividual {
    const copy = new GaIndividual(this.genotype, moduleRegistry);
    copy.fitness = this.fitness;
    copy.exactMatchRatio = this.exactMatchRatio;
    copy.rawRowMatchRatio = this.rawRowMatchRatio;
    copy.canalizedOutputs = this.canalizedOutputs;
    copy.outputScores = [...this.outputScores];
    copy.matchMasks = [...this.matchMasks];
    copy.evaluatedTruthTable = this.evaluatedTruthTable;
    copy.primaryAst = this.primaryAst;
    copy.outputAsts = [...this.outputAsts];
    copy.channelAstMap = { ...this.channelAstMap };
    return copy;
  }

  public evaluate(opts: IIndividualEvalOptions): number {
    if (this.fragments.length === 0) return this.resetZeroMetrics(1);
    const evaluated = this.prepareFragments(opts.envBitvectors, opts.numVars, opts.moduleRegistry);
    let bestScore = -1;
    let bestRes: IHypercubeResult | null = null;
    let bestFrag: IEvaluatedFragment = evaluated[0];

    for (const frag of evaluated) {
      const res = this.scoreFragment(frag, opts.targetBitvector, opts.numVars, opts.dontCareMask);
      if (res.hybridScore > bestScore) {
        bestScore = res.hybridScore;
        bestRes = res;
        bestFrag = frag;
      }
    }

    const res = bestRes!;
    this.primaryAst = bestFrag.ast;
    this.outputAsts = [bestFrag.ast];
    this.exactMatchRatio = res.exactMatchRatio;
    this.rawRowMatchRatio = res.exactMatchRatio;
    this.canalizedOutputs = res.exactMatchRatio === 1.0 ? 1 : 0;
    this.outputScores = [res.hybridScore];
    this.matchMasks = [GaIndividual.computeMatchMask32(bestFrag.bv, opts.targetBitvector, opts.numVars)];
    this.evaluatedTruthTable = bestFrag.bv.toString(16);
    this.fitness = GaIndividual.applySigmoidalParsimony(
      res.hybridScore,
      this.exactMatchRatio,
      bestFrag.effectiveNodes,
      opts.parsimonyWeight ?? 0.002
    );
    return this.fitness;
  }

  public evaluateMultiOutput(opts: IMultiOutputEvalOptions): number {
    const numOut = opts.targetBitvectors.length;
    if (numOut === 0 || this.fragments.length === 0) return this.resetZeroMetrics(numOut);
    const evaluated = this.prepareFragments(opts.envBitvectors, opts.numVars, opts.moduleRegistry);
    const picks = opts.targetBitvectors.map((target, o) => {
      const dc = opts.dontCareMasks ? opts.dontCareMasks[o] : null;
      return { target, ...this.pickBestFragmentForTarget(evaluated, target, opts.numVars, dc) };
    });
    return this.finalizeMultiOutput(picks, opts.numVars, opts.parsimonyWeight ?? 0.002);
  }

  private finalizeMultiOutput(
    picks: readonly { readonly target: BitvectorValue; readonly frag: IEvaluatedFragment; readonly res: IHypercubeResult }[],
    numVars: number,
    parsimonyWeight: number
  ): number {
    const numOut = picks.length;
    const uncanalized: number[] = [];
    let exactCount = 0;
    let rowSum = 0;
    let totalNodes = 0;
    for (const p of picks) {
      rowSum += p.res.exactMatchRatio;
      totalNodes += p.frag.effectiveNodes;
      if (p.res.exactMatchRatio === 1.0) exactCount++;
      else uncanalized.push(p.res.hybridScore);
    }
    this.primaryAst = picks[0]?.frag.ast ?? null;
    this.outputAsts = picks.map(p => p.frag.ast);
    this.canalizedOutputs = exactCount;
    this.exactMatchRatio = exactCount / numOut;
    this.rawRowMatchRatio = rowSum / numOut;
    this.outputScores = picks.map(p => p.res.hybridScore);
    this.matchMasks = picks.map(p => GaIndividual.computeMatchMask32(p.frag.bv, p.target, numVars));
    this.evaluatedTruthTable = picks.map(p => p.frag.bv.toString(16)).join(':');
    const baseScore = GaIndividual.computeSoftLiebig(exactCount, numOut, uncanalized);
    this.fitness = GaIndividual.applySigmoidalParsimony(baseScore, this.exactMatchRatio, totalNodes, parsimonyWeight);
    return this.fitness;
  }

  private parseGenotype(moduleRegistry?: IModuleSlotLookup | null): void {
    const tokens = GaCodonTranslator.translateBitstring(this.genotype, moduleRegistry);
    const parsed = GaPrefixParser.parseAll(tokens);
    this.fragments = parsed.fragments;
    this.primaryAst = parsed.primaryAst;
    this.intronFraction = tokens.length > 0 ? parsed.intronCodonIndices.length / tokens.length : 1.0;
  }

  private prepareFragments(
    envBitvectors: BitvectorEnv | null,
    numVars: number,
    moduleRegistry?: IModuleRegistryAdapter | null
  ): IEvaluatedFragment[] {
    const baseEnv = envBitvectors ?? {};
    const pool = envBitvectors
      ? OperonChannelEngine.primeAndRefine({ fragments: this.fragments, envBitvectors: baseEnv, numVars, moduleRegistry })
      : { operonEnv: baseEnv, operonAnalogEnv: {}, channelAstMap: {}, tapsNoise: [false, false, false, false, false, false] };
    this.channelAstMap = pool.channelAstMap;
    return this.fragments.map(ast => {
      const isNoisy = envBitvectors ? OperonChannelEngine.isFragmentNoisy(GaAstFormatter.collectVariables(ast), numVars, pool.tapsNoise) : false;
      const bv = GaAstEvaluator.evaluateBitvector({ ast, envBitvectors: pool.operonEnv, numVars, moduleRegistry });
      const voltages = GaAstEvaluator.evaluateAnalogVector({ ast, envBitvectors: pool.operonEnv, numVars, operonAnalogEnv: pool.operonAnalogEnv, moduleRegistry });
      const effectiveNodes = moduleRegistry ? moduleRegistry.countPhysicalAstNodes(ast) : ast.nodeCount;
      return { ast, bv, voltages, effectiveNodes, isNoisy };
    });
  }

  private pickBestFragmentForTarget(
    evaluated: readonly IEvaluatedFragment[],
    target: BitvectorValue,
    numVars: number,
    dontCareMask?: readonly boolean[] | null
  ): { readonly frag: IEvaluatedFragment; readonly res: IHypercubeResult } {
    let best = { frag: evaluated[0], res: this.scoreFragment(evaluated[0], target, numVars, dontCareMask) };
    for (let i = 1; i < evaluated.length; i++) {
      const res = this.scoreFragment(evaluated[i], target, numVars, dontCareMask);
      if (res.hybridScore > best.res.hybridScore) best = { frag: evaluated[i], res };
    }
    return best;
  }

  private scoreFragment(
    frag: IEvaluatedFragment,
    target: BitvectorValue,
    numVars: number,
    dontCareMask?: readonly boolean[] | null
  ): IHypercubeResult {
    const analogMargin = GaAstEvaluator.evaluateAnalogMargin({ ast: frag.ast, voltages: frag.voltages, targetBitvector: target, numVars });
    const raw = HypercubeMetric.evaluate({ targetBitvector: target, candidateBitvector: frag.bv, numVars, analogMargin, dontCareMask });
    return frag.isNoisy ? GaIndividual.applyPorinNoisePenalty(raw) : raw;
  }

  private resetZeroMetrics(numOut: number): number {
    this.fitness = 0;
    this.exactMatchRatio = 0;
    this.rawRowMatchRatio = 0;
    this.canalizedOutputs = 0;
    this.outputScores = new Array<number>(numOut).fill(0);
    this.matchMasks = new Array<number>(numOut).fill(0);
    this.evaluatedTruthTable = '0';
    return 0;
  }

  private static applyPorinNoisePenalty(res: IHypercubeResult): IHypercubeResult {
    const exact = res.exactMatchRatio === 1.0
      ? Math.min(0.75, Math.max(0, res.matchingMinterms - 1) / Math.max(1, res.evaluatedMinterms))
      : res.exactMatchRatio;
    return { ...res, exactMatchRatio: exact, hybridScore: res.hybridScore * 0.70 };
  }

  private static computeSoftLiebig(exactCount: number, numOut: number, uncanalized: readonly number[]): number {
    if (exactCount === numOut) return 1.0;
    let minU = Infinity;
    let sumU = 0;
    for (const u of uncanalized) {
      if (u < minU) minU = u;
      sumU += u;
    }
    const meanU = sumU / Math.max(1, uncanalized.length);
    const softLiebig = 0.75 * minU + 0.25 * meanU;
    return (exactCount + 0.75 * softLiebig * uncanalized.length) / numOut;
  }

  private static applySigmoidalParsimony(
    baseScore: number,
    exactMatchRatio: number,
    effectiveNodes: number,
    parsimonyWeight: number
  ): number {
    const metabolicScale = 1.0 / (1.0 + Math.exp(-14.0 * (exactMatchRatio - 0.85)));
    const sizePenalty = effectiveNodes * parsimonyWeight * metabolicScale;
    if (exactMatchRatio === 1.0) {
      return Math.min(1.0, Math.max(0.991, 1.0 - sizePenalty));
    }
    return Math.min(0.99, Math.max(0.0, baseScore - sizePenalty));
  }

  private static computeMatchMask32(cand: BitvectorValue, target: BitvectorValue, numVars: number): number {
    if (typeof cand === 'bigint' || typeof target === 'bigint') {
      const c = typeof cand === 'bigint' ? cand : BigInt(cand >>> 0);
      const t = typeof target === 'bigint' ? target : BigInt(target >>> 0);
      return Number((~(c ^ t)) & 0xffffffffn) >>> 0;
    }
    const mask = numVars === 5 ? 0xffffffff : ((1 << (1 << numVars)) - 1);
    return ((~(cand ^ target)) & mask) >>> 0;
  }
}
