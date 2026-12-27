/**
 * Siliquarium Video Scrubber & Historical Tour Advanced Feature Curator.
 * Scans recorded kinematics frames to:
 * 1. Curate Expedition Tour stops for newly evolvable BooleanGA-synced features
 * 2. Emit clickable timeline event pips on the ChroniclePlaybackBar scrubber
 */

import {
  IKinematicCellSnapshot,
  IKinematicFrame
} from '../engine/kinematics/ColonyKinematicsRecorder.js';
import type { IChronicleTourStop, TourStopCategory } from './ChronicleTourGuide.js';
import { EmergentOrganismRecognizer } from './EmergentOrganismRecognizer.js';
import {
  EvolutionaryFeatureDetector,
  IGenomeFeatureProfile,
  NovelEvolutionaryFeature
} from './EvolutionaryFeatureDetector.js';

export interface IScrubberPipItem {
  readonly frameIndex: number;
  readonly pct: number;
  readonly tip: string;
  readonly icon: string;
  readonly track: 'logic' | 'trophic' | 'symbiosis' | 'chelation' | 'shock';
}

interface IStopTemplate {
  readonly category: TourStopCategory;
  readonly badge: string;
  readonly badgeColor: string;
  readonly icon: string;
  readonly title: string;
  readonly subtitle: string;
  readonly narrative: string;
}

const STOP_TEMPLATES: Readonly<Record<NovelEvolutionaryFeature, IStopTemplate>> = Object.freeze({
  OPERON_DAG_SHARING: {
    category: 'OPERON_DAG_NETWORK',
    badge: 'OPERON DAG',
    badgeColor: '#06b6d4',
    icon: '🔀',
    title: 'Branched Cytoplasmic Operon Network',
    subtitle: 'Shared Intermediate Signal Reuse Across Gene Clusters',
    narrative: 'This lineage evolved internal cytoplasmic operon channels (T0–T5), allowing an upstream gene fragment to compute an intermediate signal once and share it with downstream pathways—forming a branched metabolic DAG.'
  },
  MULTI_OUTPUT_COORDINATION: {
    category: 'MULTI_ORGAN_COORDINATOR',
    badge: 'MULTI-ORGAN',
    badgeColor: '#10b981',
    icon: '🧩',
    title: 'Multi-Output Coordinated Organism',
    subtitle: 'Parallel Expression of 3+ Composite Functional Modules',
    narrative: 'Multiple non-trivial gene fragments operate concurrently inside this cell, coordinating distinct metabolic, division, and protective behaviors from one unified genome.'
  },
  CALLABLE_TOOLKIT_PROMOTER: {
    category: 'MODULAR_TOOLKIT_PROMOTER',
    badge: 'TOOLKIT GENE',
    badgeColor: '#a855f7',
    icon: '🧬',
    title: 'Conserved Toolkit Promoter Lineage',
    subtitle: 'Modular Subroutine Invocation (MOD0–MOD3)',
    narrative: 'This specimen carries conserved promoter codons (MOD0–MOD3) capable of invoking previously evolved circuit modules as reusable developmental subroutines.'
  },
  OHNO_TANDEM_DUPLICATION: {
    category: 'OHNO_PARALOG_EXPANSION',
    badge: 'OHNO PARALOG',
    badgeColor: '#f59e0b',
    icon: '🧬',
    title: 'Ohno Tandem Duplication & Paralogue Expansion',
    subtitle: 'Duplicated Multi-Codon Cassette Architecture',
    narrative: 'Genomic expansion through tandem cassette duplication created spare genetic copies, allowing one copy to maintain vital ancestral catalysis while the paralogue diverges freely.'
  },
  DEEP_COMPOSITE_AST: {
    category: 'DEEP_COMPOSITE_LOGIC',
    badge: 'DEEP LOGIC',
    badgeColor: '#3b82f6',
    icon: '🧠',
    title: 'Deep Multi-Layer Decision Circuit',
    subtitle: 'Non-Linear Composite Boolean Tree (Depth >= 4)',
    narrative: 'Primitive AND, OR, and NOT catalytic gates have folded into a deep multi-layer decision tree capable of non-linear environmental discrimination.'
  },
  HIGH_DIM_SENSORY_CONNECTOME: {
    category: 'HIGH_DIM_SENSORY_CONNECTOME',
    badge: 'PROTO-BRAIN',
    badgeColor: '#ec4899',
    icon: '📡',
    title: 'High-Dimensional Sensory Connectome',
    subtitle: 'Cross-Modal Integration of 4+ Environmental Channels',
    narrative: 'This organism wires four or more distinct sensory input channels into its internal logic, integrating chemical, thermal, acoustic, and quorum cues into coordinated responses.'
  },
  CONDITIONAL_ROUTER_MUX: {
    category: 'CONDITIONAL_ROUTER_MUX',
    badge: 'SIGNAL ROUTER',
    badgeColor: '#0ea5e9',
    icon: '🎛️',
    title: 'Context-Switching Conditional Router',
    subtitle: 'Multiplexer-Like Sensory Routing (3+ Inputs)',
    narrative: 'This specimen uses gated AND/OR/NOT branches to switch between sensory streams based on environmental context.'
  },
  QUORUM_SOCIAL_COORDINATOR: {
    category: 'QUORUM_SOCIAL_COORDINATOR',
    badge: 'QUORUM SENSING',
    badgeColor: '#14b8a6',
    icon: '📢',
    title: 'Quorum-Sensing Social Coordinator',
    subtitle: 'Diffusible Pheromone & Density-Aware Regulation',
    narrative: 'Integrates local quorum/redox pheromone density (IN7) into multi-fragment gene expression to coordinate collective timing.'
  },
  SUBSTRATE_D_NITROGEN_CATALYST: {
    category: 'SUBSTRATE_D_NITROGEN_CATALYST',
    badge: 'SUBSTRATE D',
    badgeColor: '#84cc16',
    icon: '⚗️',
    title: 'Ammoniotrophic Nitrogen-Catalyst Specialist',
    subtitle: 'Stream D Secondary Nitrogen-Donor Metabolism',
    narrative: 'Expresses specialized Stream D porins coupled to catalytic circuits, exploiting secondary nitrogen-donor gradients.'
  },
  MULTIMODAL_PHYSICAL_SENSOR: {
    category: 'MULTIMODAL_PHYSICAL_SENSOR',
    badge: 'MULTI-SENSOR',
    badgeColor: '#f43f5e',
    icon: '👁️',
    title: 'Multi-Modal Physical Precursor Sensor',
    subtitle: 'Concurrent IR, Acoustic, Mechano & Redox Sensing',
    narrative: 'Combines two or more physical sensory porin modalities to detect multi-stage geological precursors before toxic surges arrive.'
  },
  DIRECTIONAL_NERVE_NET: {
    category: 'DIRECTIONAL_NERVE_NET',
    badge: 'NERVE NET',
    badgeColor: '#38bdf8',
    icon: '⚡',
    title: 'Directional Bioelectric Nerve Net',
    subtitle: 'Polarized 1-Tick Intercellular Action-Potential Relay',
    narrative: 'Expresses directional synaptic emitters (SYNAPSE_PULSE) or receptors (PORIN_SYNAPSE_RX), propagating 1-tick bioelectric signals across polarized syncytial bridges—a Cnidarian nerve-net analog.'
  },
  MORPHOGEN_PATTERNED_BODY: {
    category: 'MORPHOGEN_PATTERNED_BODY',
    badge: 'MORPHOGEN HOX',
    badgeColor: '#c084fc',
    icon: '🧬',
    title: 'Developmental Morphogen Gradient Patterning',
    subtitle: 'Turing-Wolpert Concentration-Gated Positional Operons',
    narrative: 'Secretes diffusible developmental morphogens that cross the M_3 operon threshold in neighboring cells, enabling positional tissue differentiation from a single shared genome.'
  },
  CONTRACTILE_MYOCYTE_MOTILITY: {
    category: 'CONTRACTILE_MYOCYTE_MOTILITY',
    badge: 'CONTRACTILE',
    badgeColor: '#f97316',
    icon: '💪',
    title: 'Contractile Myocyte Active Locomotion',
    subtitle: 'Costly Mechanical Translocation & Acoustic Ripples',
    narrative: 'Converts stored battery reserves (3T per contraction) into local mechanical translocation along its internal polarity axis, emitting detectable acoustic ripples.'
  },
  COORDINATED_NEUROMOTOR_CRAWLER: {
    category: 'COORDINATED_NEUROMOTOR_CRAWLER',
    badge: 'NEUROMOTOR',
    badgeColor: '#fb7185',
    icon: '🐛',
    title: 'Coordinated Neuromotor Crawler',
    subtitle: 'Coupled Synaptic Signaling & Contractile Propulsion',
    narrative: 'Integrates intercellular bioelectric nerve signaling with contractile myocyte actuation in one regulatory genome—an early bilaterian / acoelomorph neuromotor analog.'
  }
});

interface IFrameFeatureMatch {
  readonly frameIndex: number;
  readonly tick: number;
  readonly cell: IKinematicCellSnapshot;
  readonly bodyId: string;
  readonly cladeId: string;
  readonly profile: IGenomeFeatureProfile;
  readonly score: number;
}

export class ChronicleAdvancedStopCurator {
  public static curateNovelStops(frames: readonly IKinematicFrame[]): IChronicleTourStop[] {
    if (frames.length === 0) return [];
    const bestByFeature = new Map<NovelEvolutionaryFeature, IFrameFeatureMatch>();
    const stride = Math.max(1, Math.floor(frames.length / 200));

    for (let i = 0; i < frames.length; i += stride) {
      ChronicleAdvancedStopCurator.scanFrameForMatches(frames[i], i, bestByFeature);
    }

    const stops: IChronicleTourStop[] = [];
    for (const [feature, match] of bestByFeature.entries()) {
      stops.push(ChronicleAdvancedStopCurator.buildStop(feature, match, frames));
    }
    stops.push(...EmergentOrganismRecognizer.curateEmergentStops(frames));
    return stops;
  }

  public static detectNovelTimelinePip(
    frame: IKinematicFrame,
    frameIndex: number,
    pct: number
  ): IScrubberPipItem | null {
    const emergentPip = EmergentOrganismRecognizer.detectEmergentTimelinePip(frame, frameIndex, pct);
    if (emergentPip) return emergentPip;
    for (const body of frame.bodies) {
      for (const cell of body.cells) {
        if (!cell.tapeBitstring) continue;
        const profile = EvolutionaryFeatureDetector.analyze(cell.tapeBitstring);
        if (profile.features.length === 0) continue;
        const primary = profile.features[0];
        const tpl = STOP_TEMPLATES[primary];
        return {
          frameIndex,
          pct,
          tip: `${tpl.badge}: ${tpl.title} (${profile.codonCount} codons, depth ${profile.maxAstDepth})`,
          icon: tpl.icon,
          track: 'logic'
        };
      }
    }
    return null;
  }

  private static scanFrameForMatches(
    frame: IKinematicFrame,
    frameIndex: number,
    bestByFeature: Map<NovelEvolutionaryFeature, IFrameFeatureMatch>
  ): void {
    for (const body of frame.bodies) {
      for (const cell of body.cells) {
        if (!cell.tapeBitstring) continue;
        const profile = EvolutionaryFeatureDetector.analyze(cell.tapeBitstring);
        if (profile.features.length === 0) continue;
        const score = profile.maxAstNodes + profile.nonTrivialFragmentCount * 3 + cell.energy * 0.05;
        ChronicleAdvancedStopCurator.recordMatch(bestByFeature, {
          frameIndex, tick: frame.tick, cell, bodyId: body.bodyId, cladeId: body.cladeId, profile, score
        });
      }
    }
  }

  private static recordMatch(
    bestByFeature: Map<NovelEvolutionaryFeature, IFrameFeatureMatch>,
    cand: IFrameFeatureMatch
  ): void {
    for (const f of cand.profile.features) {
      const prev = bestByFeature.get(f);
      if (!prev || cand.score > prev.score) bestByFeature.set(f, cand);
    }
  }

  private static buildStop(
    feature: NovelEvolutionaryFeature,
    match: IFrameFeatureMatch,
    frames: readonly IKinematicFrame[]
  ): IChronicleTourStop {
    const tpl = STOP_TEMPLATES[feature];
    const startIdx = Math.max(0, match.frameIndex - 15);
    const endIdx = Math.min(frames.length - 1, match.frameIndex + 25);
    return {
      id: `novel_ga_${feature.toLowerCase()}_${match.frameIndex}`,
      category: tpl.category,
      badge: tpl.badge,
      badgeColor: tpl.badgeColor,
      icon: tpl.icon,
      title: tpl.title,
      subtitle: `${tpl.subtitle} • Tick ${match.tick} (${match.profile.codonCount} codons)`,
      narrative: tpl.narrative,
      targetCoord: match.cell.coord,
      cameraDistance: 5.5,
      startTick: frames[startIdx].tick,
      endTick: frames[endIdx].tick,
      startFrameIndex: startIdx,
      endFrameIndex: endIdx,
      focalFrameIndex: match.frameIndex,
      recommendedStain: 'grn',
      recommendedLens: 'lattice',
      aspectOptions: [
        {
          id: `${feature.toLowerCase()}-operon`,
          label: 'GRN Operon Expression',
          icon: '🧬',
          lens: 'lattice',
          stain: 'grn',
          description: 'Highlights active gene expression and operon network structure.'
        },
        {
          id: `${feature.toLowerCase()}-battery`,
          label: 'Bioenergetic Margin',
          icon: '🔋',
          lens: 'plasmodium',
          stain: 'battery',
          description: 'Displays real-time Landauer switching efficiency and battery reserves.'
        }
      ],
      recommendedOverlays: { speciesBadges: true, trophicRays: true, ghostTrails: false },
      pinnedBodyId: match.bodyId,
      pinnedCladeId: match.cladeId
    };
  }
}
