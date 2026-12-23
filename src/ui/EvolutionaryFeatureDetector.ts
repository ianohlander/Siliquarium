/**
 * Siliquarium Evolutionary Feature Detector.
 * Inspects any Silicoid 1D genome bitstring using the BooleanGA-synced prefix parser
 * to detect newly evolvable structural and functional features for the Safari and Video Scrubber guides.
 */

import { GaAstFormatter } from '../core/ga/ast/GaAstFormatter.js';
import { GaAstNode } from '../core/ga/ast/GaAstNode.js';
import { GaPrefixParser } from '../core/ga/ast/GaPrefixParser.js';
import { GaCodonTranslator } from '../core/ga/codons/GaCodonTranslator.js';
import { BioModuleRegistry } from '../core/ga/modules/BioModuleRegistry.js';

export type NovelEvolutionaryFeature =
  | 'OPERON_DAG_SHARING'
  | 'MULTI_OUTPUT_COORDINATION'
  | 'CALLABLE_TOOLKIT_PROMOTER'
  | 'OHNO_TANDEM_DUPLICATION'
  | 'DEEP_COMPOSITE_AST'
  | 'HIGH_DIM_SENSORY_CONNECTOME';

export interface IGenomeFeatureProfile {
  readonly features: readonly NovelEvolutionaryFeature[];
  readonly fragmentCount: number;
  readonly nonTrivialFragmentCount: number;
  readonly maxAstDepth: number;
  readonly maxAstNodes: number;
  readonly operonChannelsReferenced: readonly string[];
  readonly distinctSensoryInputs: readonly string[];
  readonly toolkitPromoterCount: number;
  readonly hasTandemRepeat: boolean;
  readonly codonCount: number;
}

const PROMOTER_CODONS = new Set(['111010', '111011', '111100', '111101']);

export class EvolutionaryFeatureDetector {
  public static analyze(
    tapeBitstring: string,
    moduleRegistry?: BioModuleRegistry | null
  ): IGenomeFeatureProfile {
    const clean = (tapeBitstring ?? '').replace(/[^01]/g, '');
    const codonCount = Math.floor(clean.length / 6);
    if (codonCount === 0) return EvolutionaryFeatureDetector.emptyProfile();

    const tokens = GaCodonTranslator.translateBitstring(clean, moduleRegistry);
    const parsed = GaPrefixParser.parseAll(tokens);
    const stats = EvolutionaryFeatureDetector.collectAstStats(parsed.fragments);
    const toolkitPromoterCount = EvolutionaryFeatureDetector.countPromoterCodons(clean, codonCount);
    const hasTandemRepeat = EvolutionaryFeatureDetector.hasTandemCassetteRepeat(clean, codonCount);

    const features = EvolutionaryFeatureDetector.classifyFeatures({
      stats,
      toolkitPromoterCount,
      hasTandemRepeat,
      codonCount
    });

    return {
      features,
      fragmentCount: parsed.fragments.length,
      nonTrivialFragmentCount: stats.nonTrivialCount,
      maxAstDepth: stats.maxDepth,
      maxAstNodes: stats.maxNodes,
      operonChannelsReferenced: Array.from(stats.operonRefs),
      distinctSensoryInputs: Array.from(stats.sensoryInputs),
      toolkitPromoterCount,
      hasTandemRepeat,
      codonCount
    };
  }

  private static emptyProfile(): IGenomeFeatureProfile {
    return {
      features: [],
      fragmentCount: 0,
      nonTrivialFragmentCount: 0,
      maxAstDepth: 0,
      maxAstNodes: 0,
      operonChannelsReferenced: [],
      distinctSensoryInputs: [],
      toolkitPromoterCount: 0,
      hasTandemRepeat: false,
      codonCount: 0
    };
  }

  private static collectAstStats(fragments: readonly GaAstNode[]): {
    readonly nonTrivialCount: number;
    readonly maxDepth: number;
    readonly maxNodes: number;
    readonly operonRefs: Set<string>;
    readonly sensoryInputs: Set<string>;
  } {
    let nonTrivialCount = 0;
    let maxDepth = 0;
    let maxNodes = 0;
    const operonRefs = new Set<string>();
    const sensoryInputs = new Set<string>();

    for (const frag of fragments) {
      if (frag.nodeCount >= 3) nonTrivialCount++;
      if (frag.depth > maxDepth) maxDepth = frag.depth;
      if (frag.nodeCount > maxNodes) maxNodes = frag.nodeCount;
      EvolutionaryFeatureDetector.bucketVariables(frag, operonRefs, sensoryInputs);
    }
    return { nonTrivialCount, maxDepth, maxNodes, operonRefs, sensoryInputs };
  }

  private static bucketVariables(
    frag: GaAstNode,
    operonRefs: Set<string>,
    sensoryInputs: Set<string>
  ): void {
    for (const v of GaAstFormatter.collectVariables(frag)) {
      if (v.startsWith('T') || v.startsWith('W')) operonRefs.add(v);
      else if (v.startsWith('IN')) sensoryInputs.add(v);
    }
  }

  private static countPromoterCodons(clean: string, codonCount: number): number {
    let count = 0;
    for (let i = 0; i < codonCount; i++) {
      if (PROMOTER_CODONS.has(clean.slice(i * 6, (i + 1) * 6))) count++;
    }
    return count;
  }

  private static hasTandemCassetteRepeat(clean: string, codonCount: number): boolean {
    if (codonCount < 16) return false;
    for (let i = 0; i <= codonCount - 4; i++) {
      const a = clean.slice(i * 6, (i + 2) * 6);
      const b = clean.slice((i + 2) * 6, (i + 4) * 6);
      if (a === b && a !== '111111111111' && a !== '000000000000') return true;
    }
    return false;
  }

  private static classifyFeatures(ctx: {
    readonly stats: {
      readonly nonTrivialCount: number;
      readonly maxDepth: number;
      readonly maxNodes: number;
      readonly operonRefs: Set<string>;
      readonly sensoryInputs: Set<string>;
    };
    readonly toolkitPromoterCount: number;
    readonly hasTandemRepeat: boolean;
    readonly codonCount: number;
  }): NovelEvolutionaryFeature[] {
    const out: NovelEvolutionaryFeature[] = [];
    if (ctx.stats.operonRefs.size > 0 && ctx.stats.nonTrivialCount >= 2) out.push('OPERON_DAG_SHARING');
    if (ctx.stats.nonTrivialCount >= 3) out.push('MULTI_OUTPUT_COORDINATION');
    if (ctx.toolkitPromoterCount > 0 && ctx.stats.nonTrivialCount >= 1) out.push('CALLABLE_TOOLKIT_PROMOTER');
    if (ctx.hasTandemRepeat && ctx.codonCount >= 20) out.push('OHNO_TANDEM_DUPLICATION');
    if (ctx.stats.maxDepth >= 4 && ctx.stats.maxNodes >= 7) out.push('DEEP_COMPOSITE_AST');
    if (ctx.stats.sensoryInputs.size >= 4) out.push('HIGH_DIM_SENSORY_CONNECTOME');
    return out;
  }
}
