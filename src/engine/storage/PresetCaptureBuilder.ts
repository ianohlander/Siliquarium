/**
 * Siliquarium Storage Subsystem
 * PresetCaptureBuilder: Zero-DOM builder that captures a live SimulationWorld
 * (geomorphology, vents, geodynamics, deep-vent biogeochemistry, biological
 * evolution rates, and optional living/pre-evolved founder silicoids) into a
 * portable .siliquarium environment preset, and applies biological settings
 * when loading presets.
 */

import { HexCoord3D } from '../../core/spatial/HexCoord3D.js';
import { SimulationWorld } from '../SimulationWorld.js';
import {
  IFounderStrainInoculation,
  ISiliquariumEnvironmentPreset,
  ISiliquariumBiologyConfig,
  IVentConfig
} from './EnvironmentPresetRegistry.js';

export interface IPresetCaptureOptions {
  readonly name: string;
  readonly author?: string;
  readonly description?: string;
  readonly includeLivingFounders?: boolean;
  readonly seed?: number;
}

export class PresetCaptureBuilder {
  public static captureFromWorld(
    world: SimulationWorld,
    options: IPresetCaptureOptions
  ): ISiliquariumEnvironmentPreset {
    const vents = PresetCaptureBuilder.captureVents(world);
    const basaltCoords = world.getAllPores()
      .filter(p => p.isBasalt())
      .map(p => ({ q: p.coord.q, r: p.coord.r, z: p.coord.z }));
    const trenchCoords = PresetCaptureBuilder.captureTrenches(world);
    const founderStrains = options.includeLivingFounders
      ? PresetCaptureBuilder.captureLivingFounders(world)
      : [];
    const desc = options.description
      ?? `Custom environment (${basaltCoords.length} basalt, ${vents.length} vents, ${founderStrains.length} founders).`;

    return {
      version: '1.1.0',
      id: `user_env_${Date.now()}`,
      name: options.name.trim(),
      author: options.author ?? 'Siliquarium Preset',
      createdAt: Date.now(),
      description: desc,
      isBuiltIn: false,
      grid: {
        radius: world.getRadius(),
        minZ: world.getMinZ(),
        maxZ: world.getMaxZ(),
        vents,
        basaltCoords,
        trenchCoords
      },
      environment: {
        baseTemperature: Math.round(world.getVent().getEnergyCap()),
        landauerMultiplier: 1.0,
        eventVolatility: world.getGeologicalEngine().getConfig().masterActivityRate,
        plumeWandering: world.getVent().plumeWanderingEnabled,
        regimeCycling: world.getVent().regimeCyclingEnabled,
        geodynamics: { ...world.getGeologicalEngine().getConfig() },
        deepVentEcosystem: world.getDeepVentEcosystem().exportState()
      },
      biology: {
        seed: options.seed,
        mutationRate: world.getMutationRate(),
        duplicationRate: world.getDuplicationRate(),
        deletionRate: world.getDeletionRate(),
        seedingMode: founderStrains.length > 0 ? 'founders' : 'soup'
      },
      founderStrains
    };
  }

  public static applyBiologyConfig(world: SimulationWorld, biology?: ISiliquariumBiologyConfig): void {
    if (!biology) return;
    if (biology.mutationRate !== undefined) world.setMutationRate(biology.mutationRate);
    if (biology.duplicationRate !== undefined) world.setDuplicationRate(biology.duplicationRate);
    if (biology.deletionRate !== undefined) world.setDeletionRate(biology.deletionRate);
  }

  private static captureVents(world: SimulationWorld): IVentConfig[] {
    const vent = world.getVent();
    const maxZ = world.getMaxZ();
    return [
      { q: vent.nozzleCoord.q, r: vent.nozzleCoord.r, z: 0, height: maxZ },
      ...vent.getOffshoots().map(off => ({ q: off.q, r: off.r, z: 0, height: maxZ }))
    ];
  }

  private static captureTrenches(world: SimulationWorld): { q: number; r: number; z: number }[] {
    return world.getAllPores()
      .filter(p => p.coord.z === -1 && !p.isBasalt() && world.getPore(new HexCoord3D(p.coord.q, p.coord.r, 0))?.isAqueous())
      .map(p => ({ q: p.coord.q, r: p.coord.r, z: p.coord.z }));
  }

  private static captureLivingFounders(world: SimulationWorld): IFounderStrainInoculation[] {
    const founders: IFounderStrainInoculation[] = [];
    for (const pore of world.getAllPores()) {
      const cell = pore.getResident();
      if (!cell) continue;
      const snap = cell.getBattery().getSnapshot();
      founders.push({
        strainId: cell.getCladeId(),
        name: `Captured ${cell.getCladeId()}`,
        taxonBinomial: cell.getCladeId(),
        tapeBitstring: cell.getSafe().getTape(),
        q: pore.coord.q,
        r: pore.coord.r,
        z: pore.coord.z,
        energy: snap.energy,
        matter: snap.matter
      });
    }
    return founders;
  }
}
