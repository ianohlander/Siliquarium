/**
 * Siliquarium Emergent Whole-Organism & Colony Recognizer.
 * Detects higher-order composite phenotypes across live telemetry and recorded frames:
 * - Multicellular Proto-Nervous Organisms (syncytial colonies with sensory connectomes / operon DAGs)
 * - Stimulus-Driven Motile Organisms (chemotactic advance, thermal evasion, or predatory encirclement coupled to sensory logic)
 * - Biome-Endemic Extremophiles (deep-fissure or high-chimney specialists)
 */

import {
  IKinematicBody,
  IKinematicFrame
} from '../engine/kinematics/ColonyKinematicsRecorder.js';
import { IPoreTelemetry } from '../engine/SimulationTelemetry.js';
import type { IChronicleTourStop } from './ChronicleTourGuide.js';
import { EvolutionaryFeatureDetector, IGenomeFeatureProfile } from './EvolutionaryFeatureDetector.js';
import type { INaturalistExemplar } from './NaturalistAssistant.js';
import type { IScrubberPipItem } from './ChronicleAdvancedStopCurator.js';

export type EmergentOrganismArchetype =
  | 'MULTICELLULAR_PROTO_NERVOUS'
  | 'STIMULUS_DRIVEN_MOTILITY'
  | 'BIOME_ENDEMIC_EXTREMOPHILE';

const STIMULUS_BEHAVIORS = new Set(['CHEMOTACTIC_ADVANCE', 'THERMAL_EVASION', 'PREDATORY_ENCIRCLE']);

function hasProtoNervousCircuit(profile: IGenomeFeatureProfile): boolean {
  return (
    profile.features.includes('HIGH_DIM_SENSORY_CONNECTOME') ||
    profile.features.includes('OPERON_DAG_SHARING') ||
    profile.features.includes('DEEP_COMPOSITE_AST') ||
    profile.features.includes('MULTIMODAL_PHYSICAL_SENSOR')
  );
}

export class EmergentOrganismRecognizer {
  public static scanLiveExemplars(occupied: readonly IPoreTelemetry[]): INaturalistExemplar[] {
    const out: INaturalistExemplar[] = [];
    const multiNeuro = EmergentOrganismRecognizer.findLiveMulticellularProtoNervous(occupied);
    if (multiNeuro) out.push(multiNeuro);

    const motile = EmergentOrganismRecognizer.findLiveStimulusMotile(occupied);
    if (motile) out.push(motile);

    const extremo = EmergentOrganismRecognizer.findLiveExtremophile(occupied);
    if (extremo) out.push(extremo);
    return out;
  }

  public static curateEmergentStops(frames: readonly IKinematicFrame[]): IChronicleTourStop[] {
    if (frames.length === 0) return [];
    const stops: IChronicleTourStop[] = [];
    const multiStop = EmergentOrganismRecognizer.findRecordedMulticellularProtoNervous(frames);
    if (multiStop) stops.push(multiStop);

    const motileStop = EmergentOrganismRecognizer.findRecordedStimulusMotile(frames);
    if (motileStop) stops.push(motileStop);

    const extremoStop = EmergentOrganismRecognizer.findRecordedExtremophile(frames);
    if (extremoStop) stops.push(extremoStop);
    return stops;
  }

  public static detectEmergentTimelinePip(
    frame: IKinematicFrame,
    frameIndex: number,
    pct: number
  ): IScrubberPipItem | null {
    for (const body of frame.bodies) {
      if (EmergentOrganismRecognizer.isStimulusDrivenMover(body)) {
        return {
          frameIndex, pct,
          tip: `Stimulus-Driven Motility (${body.behavior}): ${body.speciesName}`,
          icon: '🧭',
          track: 'logic'
        };
      }
      if (EmergentOrganismRecognizer.isMulticellularProtoNervousBody(body)) {
        return {
          frameIndex, pct,
          tip: `Multicellular Proto-Nervous Colony (${body.cells.length} cells): ${body.speciesName}`,
          icon: '🕸️',
          track: 'symbiosis'
        };
      }
    }
    return null;
  }

  private static isLiveProtoNervousPore(p: IPoreTelemetry): boolean {
    if (!p.isSyncytium || (p.syncytiumMemberCount ?? 0) < 2 || !p.tapeBitstring) return false;
    return hasProtoNervousCircuit(EvolutionaryFeatureDetector.analyze(p.tapeBitstring));
  }

  private static findLiveMulticellularProtoNervous(occupied: readonly IPoreTelemetry[]): INaturalistExemplar | null {
    const hit = occupied.find(p => EmergentOrganismRecognizer.isLiveProtoNervousPore(p));
    if (!hit) return null;
    const roleLabel = hit.isDifferentiated ? 'Differentiated Sensory-Motor Roles' : 'Distributed Neural-Like Mesh';
    return {
      id: 'emergent_multicellular_proto_nervous',
      category: 'super',
      badge: 'PROTO-NERVOUS COLONY',
      badgeColor: '#ec4899',
      title: 'Multicellular Proto-Nervous Organism',
      subtitle: `${hit.syncytiumMemberCount ?? 2}-Cell Syncytium • ${roleLabel}`,
      coord: hit.coord,
      naturalFunction: 'A multicellular syncytial colony whose linked cells combine cytoplasmic conduits with multi-sensory connectome or branched operon circuitry, coordinating responses across multiple connected pores.',
      ecologicalRole: 'Distributed Multicellular Sensory Integration & Proto-Nervous Coordination',
      battery: hit.energy, matter: hit.matter, generation: hit.generation, age: hit.age,
      catalyticYield: hit.catalyticYield, landauerCost: hit.toggleCount,
      dossierUrl: 'docs/MULTICELLULAR_MORPHOLOGY_GUIDE.html',
      citation: 'White, J. G., et al. (1986). Phil. Trans. R. Soc. B 314, 1-340.',
      fieldMarks: ['Connected multicellular syncytial body', 'Multi-sensory / operon DAG wiring', 'Coordinated colony-scale signaling']
    };
  }

  private static findLiveStimulusMotile(occupied: readonly IPoreTelemetry[]): INaturalistExemplar | null {
    const hit = occupied.find(p => {
      if (!p.tapeBitstring || (!p.hasSeptum && !p.isSyncytium)) return false;
      const prof = EvolutionaryFeatureDetector.analyze(p.tapeBitstring);
      return hasProtoNervousCircuit(prof) && (prof.distinctSensoryInputs.length >= 3 || prof.physicalSensoryModalities >= 1);
    });
    if (!hit) return null;
    return {
      id: 'emergent_stimulus_driven_motile',
      category: 'super',
      badge: 'STIMULUS MOVER',
      badgeColor: '#38bdf8',
      title: 'Stimulus-Driven Motile Silicoid',
      subtitle: 'Sensory-Coupled Chemotaxis & Evasion • Active Cleavage Navigation',
      coord: hit.coord,
      naturalFunction: 'Couples multi-channel environmental sensing directly to cleavage/treadmilling actuation, steering toward nutrient plumes or away from toxic and thermal shocks.',
      ecologicalRole: 'Active Chemotactic Foraging & Directed Environmental Evasion',
      battery: hit.energy, matter: hit.matter, generation: hit.generation, age: hit.age,
      catalyticYield: hit.catalyticYield, landauerCost: hit.toggleCount,
      dossierUrl: 'docs/DEEP_SEA_PROTO_COGNITION_AND_VENT_BIOPHYSICS.html',
      citation: 'Adler, J. (1966). Science 153(3737), 708-716.',
      fieldMarks: ['Active sensory-to-septum coupling', 'Directed chemotactic or evasive treadmilling', 'Dynamic plume-tracking behavior']
    };
  }

  private static findLiveExtremophile(occupied: readonly IPoreTelemetry[]): INaturalistExemplar | null {
    const hit = occupied.find(p => (p.coord.z < 0 || p.coord.z >= 3) && p.generation >= 3 && p.energy >= 35);
    if (!hit) return null;
    const zone = hit.coord.z < 0 ? 'Hadal Subterranean Fissure' : 'Elevated Chimney Spire';
    return {
      id: 'emergent_biome_extremophile',
      category: 'trophic',
      badge: 'EXTREMOPHILE',
      badgeColor: '#f97316',
      title: `Biome-Endemic ${zone} Specialist`,
      subtitle: `Elevation z=${hit.coord.z} • Gen ${hit.generation} Local Niche Adapter`,
      coord: hit.coord,
      naturalFunction: `Thrives in an isolated extreme micro-biome (${zone}), adapting its porin expression and Landauer budget to local geochemical gradients far from the central floor.`,
      ecologicalRole: 'Allopatric Micro-Niche Colonization & Extremophile Persistence',
      battery: hit.energy, matter: hit.matter, generation: hit.generation, age: hit.age,
      catalyticYield: hit.catalyticYield, landauerCost: hit.toggleCount,
      dossierUrl: 'docs/REALITY_TO_SIMULATION_TRANSLATION_MATRIX.html',
      citation: 'Lane, N., & Martin, W. (2012). Cell 151(7), 1406-1416.',
      fieldMarks: [`Extreme elevation niche (z=${hit.coord.z})`, 'Sustained multi-generation residency', 'Localized geochemical specialization']
    };
  }

  private static isMulticellularProtoNervousBody(body: IKinematicBody): boolean {
    if (body.cells.length < 2) return false;
    return body.cells.some(c => c.tapeBitstring && hasProtoNervousCircuit(EvolutionaryFeatureDetector.analyze(c.tapeBitstring)));
  }

  private static isStimulusDrivenMover(body: IKinematicBody): boolean {
    if (!STIMULUS_BEHAVIORS.has(body.behavior) || body.speed <= 0.01) return false;
    return body.cells.some(c => c.tapeBitstring && hasProtoNervousCircuit(EvolutionaryFeatureDetector.analyze(c.tapeBitstring)));
  }

  private static findRecordedMulticellularProtoNervous(frames: readonly IKinematicFrame[]): IChronicleTourStop | null {
    for (let i = 0; i < frames.length; i++) {
      const body = frames[i].bodies.find(b => EmergentOrganismRecognizer.isMulticellularProtoNervousBody(b));
      if (!body) continue;
      return EmergentOrganismRecognizer.buildRecordedStop({
        frames, frameIndex: i, body,
        id: `emergent_multi_neuro_${i}`, category: 'MULTICELLULAR_PROTO_NERVOUS',
        badge: 'PROTO-NERVOUS COLONY', badgeColor: '#ec4899', icon: '🕸️',
        title: 'Multicellular Proto-Nervous Organism',
        subtitle: `${body.cells.length}-Cell Connected Colony • ${body.isMulticellularDifferentiated ? 'Differentiated Roles' : 'Syncytial Mesh'}`,
        narrative: 'A multicellular colony combining intercellular cytoplasmic conduits with multi-sensory connectome circuitry, enabling coordinated colony-wide signal processing.',
        follow: true
      });
    }
    return null;
  }

  private static findRecordedStimulusMotile(frames: readonly IKinematicFrame[]): IChronicleTourStop | null {
    for (let i = 0; i < frames.length; i++) {
      const body = frames[i].bodies.find(b => EmergentOrganismRecognizer.isStimulusDrivenMover(b));
      if (!body) continue;
      return EmergentOrganismRecognizer.buildRecordedStop({
        frames, frameIndex: i, body,
        id: `emergent_stimulus_mover_${i}`, category: 'STIMULUS_DRIVEN_MOTILITY',
        badge: 'STIMULUS MOVER', badgeColor: '#38bdf8', icon: '🧭',
        title: 'Stimulus-Driven Motile Silicoid',
        subtitle: `${body.behavior.replace(/_/g, ' ')} • Speed ${body.speed.toFixed(2)}`,
        narrative: 'This organism actively translates sensory-circuit outputs into directional treadmilling movement—steering toward nutrient plumes, fleeing thermal/toxic shocks, or encircling prey.',
        follow: true
      });
    }
    return null;
  }

  private static findRecordedExtremophile(frames: readonly IKinematicFrame[]): IChronicleTourStop | null {
    for (let i = 0; i < frames.length; i++) {
      const body = frames[i].bodies.find(b => b.cells.some(c => c.coord.z < 0 || c.coord.z >= 3));
      if (!body) continue;
      return EmergentOrganismRecognizer.buildRecordedStop({
        frames, frameIndex: i, body,
        id: `emergent_extremophile_${i}`, category: 'BIOME_ENDEMIC_EXTREMOPHILE',
        badge: 'EXTREMOPHILE', badgeColor: '#f97316', icon: '🏔️',
        title: 'Biome-Endemic Extremophile Lineage',
        subtitle: `Extreme Micro-Niche Colonizer • ${body.speciesName}`,
        narrative: 'This lineage colonized an extreme elevation niche (deep fissure or high chimney spire), persisting under localized geochemical gradients isolated from the central seafloor.',
        follow: false
      });
    }
    return null;
  }

  private static buildRecordedStop(opts: {
    readonly frames: readonly IKinematicFrame[];
    readonly frameIndex: number;
    readonly body: IKinematicBody;
    readonly id: string;
    readonly category: IChronicleTourStop['category'];
    readonly badge: string;
    readonly badgeColor: string;
    readonly icon: string;
    readonly title: string;
    readonly subtitle: string;
    readonly narrative: string;
    readonly follow: boolean;
  }): IChronicleTourStop {
    const startIdx = Math.max(0, opts.frameIndex - 15);
    const endIdx = Math.min(opts.frames.length - 1, opts.frameIndex + 25);
    return {
      id: opts.id, category: opts.category, badge: opts.badge, badgeColor: opts.badgeColor,
      icon: opts.icon, title: opts.title, subtitle: `${opts.subtitle} • Tick ${opts.frames[opts.frameIndex].tick}`,
      narrative: opts.narrative, targetCoord: opts.body.cells[0].coord, cameraDistance: 6.0,
      startTick: opts.frames[startIdx].tick, endTick: opts.frames[endIdx].tick,
      startFrameIndex: startIdx, endFrameIndex: endIdx, focalFrameIndex: opts.frameIndex,
      recommendedStain: 'grn', recommendedLens: 'plasmodium',
      aspectOptions: [
        { id: `${opts.id}-plasmo`, label: 'Motile Colony Hull', icon: '🧬', lens: 'plasmodium', stain: 'grn', description: 'Shows whole-body morphology and active sensory-motor expression.' },
        { id: `${opts.id}-vasc`, label: 'Vascular Conduits', icon: '⚡', lens: 'vascular', stain: 'vascular', description: 'Reveals internal nutrient and signal pipelines.' }
      ],
      recommendedOverlays: { slimeStreaming: opts.follow, ghostTrails: opts.follow, speciesBadges: true, trophicRays: true },
      pinnedBodyId: opts.body.bodyId, pinnedCladeId: opts.body.cladeId, dynamicCameraFollow: opts.follow
    };
  }
}
