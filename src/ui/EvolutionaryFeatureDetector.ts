/**
 * Siliquarium Evolutionary Feature Detector.
 * Inspects any Silicoid 1D genome bitstring using the BooleanGA-synced prefix parser
 * and prebiotic codon markers to detect all evolvable structural and functional features.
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
  | 'HIGH_DIM_SENSORY_CONNECTOME'
  | 'CONDITIONAL_ROUTER_MUX'
  | 'QUORUM_SOCIAL_COORDINATOR'
  | 'SUBSTRATE_D_NITROGEN_CATALYST'
  | 'MULTIMODAL_PHYSICAL_SENSOR'
  | 'DIRECTIONAL_NERVE_NET'
  | 'MORPHOGEN_PATTERNED_BODY'
  | 'CONTRACTILE_MYOCYTE_MOTILITY'
  | 'COORDINATED_NEUROMOTOR_CRAWLER';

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
  readonly physicalSensoryModalities: number;
  readonly codonCount: number;
}

const PROMOTER_CODONS = new Set(['111010', '111011', '111100', '111101']);
const STREAM_D_CODONS = new Set(['101010', '101011']);
const MORPHOGEN_CODONS = new Set(['001010', '001011']); // 10..11 SECRETION_MORPHOGEN
const SYNAPSE_CODONS = new Set(['010100', '010101', '101110', '101111']); // 20..21 SYNAPSE_PULSE, 46..47 PORIN_SYNAPSE_RX
const CONTRACTILE_CODONS = new Set(['011110', '011111']); // 30..31 ACTUATOR_CONTRACTILE
const SENSORY_GROUPS: readonly ReadonlySet<string>[] = [
  new Set(['000110', '000111']), // PHOTON_IR
  new Set(['010000', '010001']), // BARO_ACOUSTIC
  new Set(['011010', '011011']), // MECHANO_TOUCH
  new Set(['100100', '100101']), // ELECTRO_REDOX
  new Set(['101110', '101111'])  // SYNAPSE_RX
];

interface IAstScanStats {
  readonly nonTrivialCount: number;
  readonly maxDepth: number;
  readonly maxNodes: number;
  readonly hasRouterTopology: boolean;
  readonly operonRefs: Set<string>;
  readonly sensoryInputs: Set<string>;
}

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
    const scan = EvolutionaryFeatureDetector.scanCodonMarkers(clean, codonCount);
    const features = EvolutionaryFeatureDetector.classifyFeatures(stats, scan, codonCount);

    return {
      features,
      fragmentCount: parsed.fragments.length,
      nonTrivialFragmentCount: stats.nonTrivialCount,
      maxAstDepth: stats.maxDepth,
      maxAstNodes: stats.maxNodes,
      operonChannelsReferenced: Array.from(stats.operonRefs),
      distinctSensoryInputs: Array.from(stats.sensoryInputs),
      toolkitPromoterCount: scan.promoterCount,
      hasTandemRepeat: scan.hasTandemRepeat,
      physicalSensoryModalities: scan.sensoryModalities,
      codonCount
    };
  }

  private static emptyProfile(): IGenomeFeatureProfile {
    return {
      features: [], fragmentCount: 0, nonTrivialFragmentCount: 0, maxAstDepth: 0, maxAstNodes: 0,
      operonChannelsReferenced: [], distinctSensoryInputs: [], toolkitPromoterCount: 0,
      hasTandemRepeat: false, physicalSensoryModalities: 0, codonCount: 0
    };
  }

  private static collectAstStats(fragments: readonly GaAstNode[]): IAstScanStats {
    let nonTrivialCount = 0;
    let maxDepth = 0;
    let maxNodes = 0;
    let hasRouterTopology = false;
    const operonRefs = new Set<string>();
    const sensoryInputs = new Set<string>();

    for (const frag of fragments) {
      if (frag.nodeCount >= 3) nonTrivialCount++;
      if (frag.depth > maxDepth) maxDepth = frag.depth;
      if (frag.nodeCount > maxNodes) maxNodes = frag.nodeCount;
      if (EvolutionaryFeatureDetector.isRouterAst(frag)) hasRouterTopology = true;
      EvolutionaryFeatureDetector.bucketVariables(frag, operonRefs, sensoryInputs);
    }
    return { nonTrivialCount, maxDepth, maxNodes, hasRouterTopology, operonRefs, sensoryInputs };
  }

  private static isRouterAst(frag: GaAstNode): boolean {
    if (frag.nodeCount < 5) return false;
    const ops = new Set<string>();
    const vars = GaAstFormatter.collectVariables(frag);
    EvolutionaryFeatureDetector.collectOps(frag, ops);
    return vars.size >= 3 && ops.has('AND') && ops.has('OR') && ops.has('NOT');
  }

  private static collectOps(node: GaAstNode, ops: Set<string>): void {
    if (node.kind === 'UNARY_OP') {
      ops.add('NOT');
      EvolutionaryFeatureDetector.collectOps(node.child, ops);
    } else if (node.kind === 'BINARY_OP') {
      ops.add(node.op);
      EvolutionaryFeatureDetector.collectOps(node.left, ops);
      EvolutionaryFeatureDetector.collectOps(node.right, ops);
    }
  }

  private static bucketVariables(frag: GaAstNode, operonRefs: Set<string>, sensoryInputs: Set<string>): void {
    for (const v of GaAstFormatter.collectVariables(frag)) {
      if (v.startsWith('T') || v.startsWith('W')) operonRefs.add(v);
      else if (v.startsWith('IN')) sensoryInputs.add(v);
    }
  }

  private static scanCodonMarkers(clean: string, codonCount: number): {
    readonly promoterCount: number;
    readonly hasStreamD: boolean;
    readonly hasMorphogen: boolean;
    readonly hasSynapse: boolean;
    readonly hasContractile: boolean;
    readonly sensoryModalities: number;
    readonly hasTandemRepeat: boolean;
  } {
    let promoterCount = 0;
    let hasStreamD = false;
    let hasMorphogen = false;
    let hasSynapse = false;
    let hasContractile = false;
    const activeModalities = new Set<number>();
    for (let i = 0; i < codonCount; i++) {
      const c = clean.slice(i * 6, (i + 1) * 6);
      if (PROMOTER_CODONS.has(c)) promoterCount++;
      if (STREAM_D_CODONS.has(c)) hasStreamD = true;
      if (MORPHOGEN_CODONS.has(c)) hasMorphogen = true;
      if (SYNAPSE_CODONS.has(c)) hasSynapse = true;
      if (CONTRACTILE_CODONS.has(c)) hasContractile = true;
      EvolutionaryFeatureDetector.markSensoryModality(c, activeModalities);
    }
    return {
      promoterCount,
      hasStreamD,
      hasMorphogen,
      hasSynapse,
      hasContractile,
      sensoryModalities: activeModalities.size,
      hasTandemRepeat: EvolutionaryFeatureDetector.hasTandemCassetteRepeat(clean, codonCount)
    };
  }

  private static markSensoryModality(codon: string, active: Set<number>): void {
    for (let m = 0; m < SENSORY_GROUPS.length; m++) {
      if (SENSORY_GROUPS[m].has(codon)) active.add(m);
    }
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

  private static classifyFeatures(
    stats: IAstScanStats,
    scan: {
      readonly promoterCount: number;
      readonly hasStreamD: boolean;
      readonly hasMorphogen: boolean;
      readonly hasSynapse: boolean;
      readonly hasContractile: boolean;
      readonly sensoryModalities: number;
      readonly hasTandemRepeat: boolean;
    },
    codonCount: number
  ): NovelEvolutionaryFeature[] {
    const out: NovelEvolutionaryFeature[] = [];
    if (stats.operonRefs.size > 0 && stats.nonTrivialCount >= 2) out.push('OPERON_DAG_SHARING');
    if (stats.nonTrivialCount >= 3) out.push('MULTI_OUTPUT_COORDINATION');
    if (scan.promoterCount > 0 && stats.nonTrivialCount >= 1) out.push('CALLABLE_TOOLKIT_PROMOTER');
    if (scan.hasTandemRepeat && codonCount >= 20) out.push('OHNO_TANDEM_DUPLICATION');
    if (stats.maxDepth >= 4 && stats.maxNodes >= 7) out.push('DEEP_COMPOSITE_AST');
    if (stats.sensoryInputs.size >= 4) out.push('HIGH_DIM_SENSORY_CONNECTOME');
    if (stats.hasRouterTopology) out.push('CONDITIONAL_ROUTER_MUX');
    if (stats.sensoryInputs.has('IN7') && stats.nonTrivialCount >= 2) out.push('QUORUM_SOCIAL_COORDINATOR');
    if (scan.hasStreamD && stats.nonTrivialCount >= 1) out.push('SUBSTRATE_D_NITROGEN_CATALYST');
    if (scan.sensoryModalities >= 2) out.push('MULTIMODAL_PHYSICAL_SENSOR');
    if (scan.hasSynapse) out.push('DIRECTIONAL_NERVE_NET');
    if (scan.hasMorphogen) out.push('MORPHOGEN_PATTERNED_BODY');
    if (scan.hasContractile) out.push('CONTRACTILE_MYOCYTE_MOTILITY');
    if (scan.hasContractile && scan.hasSynapse) out.push('COORDINATED_NEUROMOTOR_CRAWLER');
    return out;
  }
}
