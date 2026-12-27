/**
 * Siliquarium Naturalist Safari Advanced Scanner.
 * Discovers organisms exhibiting newly evolvable BooleanGA-synced features
 * (operon DAG sharing, multi-output coordination, callable toolkit promoters,
 * Ohno tandem duplications, deep composite ASTs, and high-dimensional sensory connectomes).
 */

import { IPoreTelemetry } from '../engine/SimulationTelemetry.js';
import { EmergentOrganismRecognizer } from './EmergentOrganismRecognizer.js';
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
  },
  CONDITIONAL_ROUTER_MUX: {
    id: 'ga_conditional_router',
    category: 'circuit',
    badge: 'SIGNAL ROUTER',
    badgeColor: '#0ea5e9',
    title: 'Context-Switching Conditional Router',
    subtitle: 'Multiplexer-Like Gating • Control-Switched Sensory Routing',
    naturalFunction: 'Combines AND, OR, and NOT gating across three or more inputs to selectively route one sensory stream over another depending on environmental context.',
    ecologicalRole: 'Adaptive Context Switching & Conditional Pathway Selection',
    citation: 'Ptashne, M. (2004). A Genetic Switch. Cold Spring Harbor Laboratory Press.',
    fieldMarks: ['3+ inputs gated by AND/OR/NOT branches', 'Context-dependent pathway switching', 'Dynamic metabolic mode selection']
  },
  QUORUM_SOCIAL_COORDINATOR: {
    id: 'ga_quorum_coordinator',
    category: 'super',
    badge: 'QUORUM SENSING',
    badgeColor: '#14b8a6',
    title: 'Quorum-Sensing Social Coordinator',
    subtitle: 'Density-Aware Signaling • Diffusible Pheromone Channel (IN7)',
    naturalFunction: 'Couples the diffusible quorum/redox signaling channel (IN7) into multi-fragment gene regulation, allowing population-density awareness and coordinated colony timing.',
    ecologicalRole: 'Population Density Sensing & Collective Behavioral Timing',
    citation: 'Waters, C. M., & Bassler, B. L. (2005). Annu. Rev. Cell Dev. Biol. 21, 319-346.',
    fieldMarks: ['Active IN7 quorum/redox coupling', 'Multi-fragment density-responsive regulation', 'Collective biofilm or sporulation coordination']
  },
  SUBSTRATE_D_NITROGEN_CATALYST: {
    id: 'ga_substrate_d_catalyst',
    category: 'trophic',
    badge: 'SUBSTRATE D',
    badgeColor: '#84cc16',
    title: 'Ammoniotrophic Nitrogen-Catalyst Specialist',
    subtitle: 'PORIN_STREAM_D Exploiter • Secondary Nitrogen Donor Metabolism',
    naturalFunction: 'Expresses specialized Stream D nitrogen-donor porins coupled to catalytic logic, extracting additional metabolic energy from cold-seep and peripheral ammonia gradients.',
    ecologicalRole: 'Secondary Nitrogen-Donor Catabolism & Peripheral Niche Exploitation',
    citation: 'Konneke, M., et al. (2005). Nature 437, 543-546.',
    fieldMarks: ['Active PORIN_STREAM_D codon expression', 'Catalytic coupling to secondary nitrogen flux', 'Thrives in cold-seep and margin gradients']
  },
  MULTIMODAL_PHYSICAL_SENSOR: {
    id: 'ga_multimodal_sensor',
    category: 'circuit',
    badge: 'MULTI-SENSOR',
    badgeColor: '#f43f5e',
    title: 'Multi-Modal Physical Precursor Sensor',
    subtitle: 'Cross-Sensory Porins • IR, Acoustic, Mechano & Redox Coupling',
    naturalFunction: 'Simultaneously expresses two or more physical sensory porin modalities (infrared thermal flux, baro-acoustic tremors, mechanical contact, or redox dipole), enabling early precursor detection.',
    ecologicalRole: 'Multi-Modal Physical Precursor Sensing & Early-Warning Filtering',
    citation: 'Tagkopoulos, I., Liu, Y. C., & Tavazoie, S. (2008). Science 320, 1313-1317.',
    fieldMarks: ['2+ distinct physical sensory porin types', 'Seismic-thermal precursor sensitivity', 'Cross-modal environmental awareness']
  },
  DIRECTIONAL_NERVE_NET: {
    id: 'metazoan_nerve_net',
    category: 'circuit',
    badge: 'NERVE NET',
    badgeColor: '#38bdf8',
    title: 'Directional Bioelectric Nerve Net',
    subtitle: 'Neurocladus cajalii • 1-Tick Polarized Synaptic Relay',
    naturalFunction: 'Fires and receives 1-tick directional bioelectric action potentials across adjacent polarized neighbor bridges (SYNAPSE_PULSE / PORIN_SYNAPSE_RX), paying a Landauer cost per pulse.',
    ecologicalRole: 'Cnidarian-Grade Intercellular Nerve-Net Signaling',
    citation: 'Ramón y Cajal, S. (1899). Histologie du Système Nerveux.',
    fieldMarks: ['Electric cyan synaptic signaling aura', 'SYNAPSE_PULSE or PORIN_SYNAPSE_RX codons', '1-tick directional neighbor relay']
  },
  MORPHOGEN_PATTERNED_BODY: {
    id: 'metazoan_morphogen_patterner',
    category: 'super',
    badge: 'MORPHOGEN HOX',
    badgeColor: '#c084fc',
    title: 'Developmental Morphogen Patterner',
    subtitle: 'Morphocladus lewisii • Turing–Wolpert Positional Operons',
    naturalFunction: 'Secretes diffusible developmental morphogens (SECRETION_MORPHOGEN) that gate downstream M_3 regulatory operons by concentration threshold, enabling positional tissue differentiation.',
    ecologicalRole: 'Hox-Like Embryonic Axis & Organ Patterning',
    citation: 'Turing, A. M. (1952). Phil. Trans. R. Soc. B 237. / Lewis, E. B. (1978). Nature 276.',
    fieldMarks: ['Violet morphogen field gradient', 'SECRETION_MORPHOGEN codons (10–11)', 'Concentration-gated M_3 operon switching']
  },
  CONTRACTILE_MYOCYTE_MOTILITY: {
    id: 'metazoan_contractile_myocyte',
    category: 'trophic',
    badge: 'CONTRACTILE',
    badgeColor: '#f97316',
    title: 'Contractile Myocyte Crawler',
    subtitle: 'Myosilica huxleyi • Active Mechanical Translocation',
    naturalFunction: 'Converts stored battery reserves (3T mechanical cost per stroke) into local translocation along its internal polarity axis, emitting detectable acoustic ripples.',
    ecologicalRole: 'Active Myocyte Propulsion & Acoustic Wake Generation',
    citation: 'Huxley, H., & Hanson, J. (1954). Nature 173, 973-976.',
    fieldMarks: ['Amber-orange contractile propulsion vectors', 'ACTUATOR_CONTRACTILE codons (30–31)', 'Emits local acoustic ripples on contraction']
  },
  COORDINATED_NEUROMOTOR_CRAWLER: {
    id: 'metazoan_neuromotor_crawler',
    category: 'super',
    badge: 'NEUROMOTOR',
    badgeColor: '#fb7185',
    title: 'Coordinated Neuromotor Crawler',
    subtitle: 'Vermisilica brenneri • Synaptic–Contractile Coupling',
    naturalFunction: 'Couples directional synaptic signaling with contractile myocyte actuation inside one regulatory genome, coordinating multi-cell movement—an early bilaterian / acoelomorph analog.',
    ecologicalRole: 'Integrated Sensorimotor Locomotion & Active Foraging',
    citation: 'Brenner, S. (1974). Genetics 77(1), 71-94.',
    fieldMarks: ['Coral-rose neuromotor signature', 'Co-expressed SYNAPSE + CONTRACTILE codons', 'Gated mechanical crawling']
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
    exemplars.push(...EmergentOrganismRecognizer.scanLiveExemplars(occupied));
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
