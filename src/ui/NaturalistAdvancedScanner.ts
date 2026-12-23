/**
 * Siliquarium Naturalist Safari Advanced Scanner.
 * Discovers organisms exhibiting newly evolvable BooleanGA-synced features
 * (operon DAG sharing, multi-output coordination, callable toolkit promoters,
 * Ohno tandem duplications, deep composite ASTs, and high-dimensional sensory connectomes).
 */

import { IPoreTelemetry } from '../engine/SimulationTelemetry.js';
import {
  EvolutionaryFeatureDetector,
  IGenomeFeatureProfile,
  NovelEvolutionaryFeature
} from './EvolutionaryFeatureDetector.js';
import type { INaturalistExemplar } from './NaturalistAssistant.js';

interface IFeatureExemplarDescriptor {
  readonly id: string;
  readonly category: 'super' | 'trophic' | 'circuit';
  readonly badge: string;
  readonly badgeColor: string;
  readonly title: string;
  readonly subtitle: string;
  readonly naturalFunction: string;
  readonly ecologicalRole: string;
  readonly citation: string;
  readonly fieldMarks: readonly string[];
}

const FEATURE_DESCRIPTORS: Readonly<Record<NovelEvolutionaryFeature, IFeatureExemplarDescriptor>> = Object.freeze({
  OPERON_DAG_SHARING: {
    id: 'ga_operon_dag_sharing',
    category: 'circuit',
    badge: 'OPERON DAG',
    badgeColor: '#06b6d4',
    title: 'Shared-Pathway Operon Network',
    subtitle: 'Branched Cytoplasmic Signaling • T0–T5 Intermediate Reuse',
    naturalFunction: 'Computes an intermediate biochemical signal in one gene cluster and reuses it across downstream pathways, forming a branched metabolic network rather than a single linear chain.',
    ecologicalRole: 'Shared Intermediate Metabolism & Branched Signal Reuse',
    citation: 'Jacob, F., & Monod, J. (1961). J. Mol. Biol. 3(3), 318-356.',
    fieldMarks: ['Active T0–T5 cytoplasmic operon channel references', 'Branched DAG internal topology', 'Reduced physical gate redundancy']
  },
  MULTI_OUTPUT_COORDINATION: {
    id: 'ga_multi_output_coordinator',
    category: 'super',
    badge: 'MULTI-ORGAN',
    badgeColor: '#10b981',
    title: 'Multi-Output Coordinated Organism',
    subtitle: 'Parallel Organ Expression • Coordinated Metabolic & Behavioral Channels',
    naturalFunction: 'Expresses three or more distinct composite gene fragments concurrently, coordinating metabolism, division timing, and defensive responses from a single unified chromosome.',
    ecologicalRole: 'Multi-Function Physiological Coordination',
    citation: 'Wagner, G. P., Pavlicev, M., & Cheverud, J. M. (2007). Nat. Rev. Genet. 8, 921-931.',
    fieldMarks: ['3+ concurrent non-trivial AST fragments', 'Parallel behavioral output channels', 'Balanced multi-trait viability']
  },
  CALLABLE_TOOLKIT_PROMOTER: {
    id: 'ga_callable_toolkit',
    category: 'circuit',
    badge: 'TOOLKIT GENE',
    badgeColor: '#a855f7',
    title: 'Modular Toolkit Promoter Lineage',
    subtitle: 'Conserved Developmental Subroutine • MOD0–MOD3 Promoter Architecture',
    naturalFunction: 'Carries conserved promoter codons (MOD0–MOD3) capable of invoking previously evolved circuit modules as reusable subroutines—analogous to developmental toolkit genes in multicellular lineages.',
    ecologicalRole: 'Hierarchical Modular Reuse & Accelerated Evo-Devo',
    citation: 'Carroll, S. B. (2008). Cell 134(1), 25-36.',
    fieldMarks: ['MOD0–MOD3 promoter codon motifs detected', 'Hierarchical subroutine call capacity', 'Honest physical gate accounting']
  },
  OHNO_TANDEM_DUPLICATION: {
    id: 'ga_ohno_paralog',
    category: 'super',
    badge: 'OHNO PARALOG',
    badgeColor: '#f59e0b',
    title: 'Tandem-Duplicated Paralogue Lineage',
    subtitle: 'Expanded Chromosome • Gene Duplication & Subfunctionalization',
    naturalFunction: 'Exhibits tandemly duplicated multi-codon cassettes on an expanded genome, allowing one copy to preserve essential ancestral function while the duplicate diverges into a novel role.',
    ecologicalRole: 'Genomic Expansion & Neofunctionalization Reservoir',
    citation: 'Ohno, S. (1970). Evolution by Gene Duplication. Springer-Verlag.',
    fieldMarks: ['Expanded genome (>= 20 codons)', 'Tandem multi-codon cassette repeats', 'Active paralogue divergence capacity']
  },
  DEEP_COMPOSITE_AST: {
    id: 'ga_deep_composite',
    category: 'circuit',
    badge: 'DEEP LOGIC',
    badgeColor: '#3b82f6',
    title: 'Deep Non-Linear Decision Architecture',
    subtitle: 'Multi-Layer Boolean Tree • Composite Signal Integration',
    naturalFunction: 'Folds primitive AND, OR, and NOT enzymes into a deep multi-layer decision tree capable of non-linear parity discrimination, conditional routing, and threshold gating.',
    ecologicalRole: 'Complex Environmental Discrimination & Signal Integration',
    citation: 'Alon, U. (2007). Nature Reviews Genetics 8(6), 450-461.',
    fieldMarks: ['AST depth >= 4 layers', '>= 7 connected catalytic nodes', 'Non-linear multi-gate integration']
  },
  HIGH_DIM_SENSORY_CONNECTOME: {
    id: 'ga_sensory_connectome',
    category: 'super',
    badge: 'PROTO-BRAIN',
    badgeColor: '#ec4899',
    title: 'High-Dimensional Sensory Connectome',
    subtitle: 'Multi-Modal Integration • 4+ Concurrent Sensory Channels',
    naturalFunction: 'Integrates four or more distinct environmental channels (chemical gradients, toxin precursors, thermal IR, acoustic tremors, or quorum cues) simultaneously to coordinate adaptive responses.',
    ecologicalRole: 'Multi-Modal Sensory-Motor Integration & Proto-Cognition',
    citation: 'White, J. G., et al. (1986). Phil. Trans. R. Soc. B 314, 1-340.',
    fieldMarks: ['4+ distinct IN0–IN7 sensory channels wired', 'Cross-modal environmental filtering', 'Emergent reflex connectome topology']
  }
});

interface IScoredHost {
  readonly pore: IPoreTelemetry;
  readonly profile: IGenomeFeatureProfile;
  readonly score: number;
}

export class NaturalistAdvancedScanner {
  public static scanNovelGaExemplars(occupied: readonly IPoreTelemetry[]): INaturalistExemplar[] {
    if (occupied.length === 0) return [];
    const bestByFeature = new Map<NovelEvolutionaryFeature, IScoredHost>();

    for (const pore of occupied) {
      if (!pore.tapeBitstring) continue;
      const profile = EvolutionaryFeatureDetector.analyze(pore.tapeBitstring);
      if (profile.features.length === 0) continue;
      const score = profile.maxAstNodes + profile.nonTrivialFragmentCount * 3 + pore.energy * 0.05;
      NaturalistAdvancedScanner.recordBestHosts(bestByFeature, { pore, profile, score });
    }

    const exemplars: INaturalistExemplar[] = [];
    for (const [feature, hit] of bestByFeature.entries()) {
      exemplars.push(NaturalistAdvancedScanner.buildExemplar(feature, hit));
    }
    return exemplars;
  }

  private static recordBestHosts(
    bestByFeature: Map<NovelEvolutionaryFeature, IScoredHost>,
    candidate: IScoredHost
  ): void {
    for (const f of candidate.profile.features) {
      const existing = bestByFeature.get(f);
      if (!existing || candidate.score > existing.score) {
        bestByFeature.set(f, candidate);
      }
    }
  }

  private static buildExemplar(
    feature: NovelEvolutionaryFeature,
    hit: IScoredHost
  ): INaturalistExemplar {
    const desc = FEATURE_DESCRIPTORS[feature];
    const p = hit.pore;
    return {
      id: desc.id,
      category: desc.category,
      badge: desc.badge,
      badgeColor: desc.badgeColor,
      title: desc.title,
      subtitle: `${desc.subtitle} • Gen ${p.generation} (${hit.profile.codonCount} codons)`,
      coord: p.coord,
      naturalFunction: desc.naturalFunction,
      ecologicalRole: desc.ecologicalRole,
      battery: p.energy,
      matter: p.matter,
      generation: p.generation,
      age: p.age,
      catalyticYield: p.catalyticYield,
      landauerCost: p.toggleCount,
      dossierUrl: 'docs/CIRCUIT_PALEONTOLOGY_FIELD_GUIDE.html',
      citation: desc.citation,
      fieldMarks: desc.fieldMarks
    };
  }
}
