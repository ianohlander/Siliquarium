/**
 * Siliquarium Deep-Vent Ecosystem Coordinator.
 * Unifies Phase 1 (Biomes, Local Chemistry Field, Causal Precursor Chains),
 * Phase 2 (Redox Waste Cascade, Delta-pH PMF, Trace Metals, Micro-Weather, Tidal Harmonics, Acoustics),
 * and Phase 3 (Mineral Crusting, Micro-Porosity, Vent Lifecycles, Bioluminescence, Marine Snow, Phage Rain)
 * behind a single deterministic, Zero-Smuggling (I_+ = 0, DeltaE = 0, DeltaM = 0) facade.
 */

import { HexCoord3D } from '../../core/spatial/HexCoord3D.js';
import {
  BiomeProfileRegistry,
  BiomeType,
  IScalarMicroEnvironment
} from '../../core/physics/BiomeProfile.js';
import { CausalPrecursorChain, ICausalCascadeSignal } from '../../core/physics/CausalPrecursorChain.js';
import { LocalChemistryField } from './LocalChemistryField.js';
import { RedoxWasteCascade, IPhBatterySample, IMetalCatalysisSample } from './RedoxWasteCascade.js';
import { HydrothermalWeatherField, IWeatherSample } from './HydrothermalWeatherField.js';
import { DynamicVentGeology, IPoreGeologySample, IVentLifecycleState } from './DynamicVentGeology.js';
import { AbyssalEcologicalChannels, IEcologicalChannelSample } from './AbyssalEcologicalChannels.js';

export interface IDeepVentCoordinatorConfig {
  readonly primaryBiome?: BiomeType;
  readonly ventCoord?: HexCoord3D;
  readonly basinRadius?: number;
  readonly ventLifespanTicks?: number;
}

export interface IEnrichedPoreEnvironment {
  readonly micro: IScalarMicroEnvironment;
  readonly weather: IWeatherSample;
  readonly geology: IPoreGeologySample;
  readonly phBattery: IPhBatterySample;
  readonly metalCatalysis: IMetalCatalysisSample;
  readonly ecology: IEcologicalChannelSample;
  readonly ventLifecycle: IVentLifecycleState;
}

export interface IEcosystemConservationReport {
  readonly redoxMassDelta: number;
  readonly geothermalRemaining: number;
  readonly geothermalDrawn: number;
  readonly upperOceanMassRemaining: number;
  readonly marineSnowDeposited: number;
  readonly opticalEnergySpent: number;
  readonly isConserved: boolean;
}

export interface IDeepVentSnapshotState {
  readonly lastTick: number;
  readonly localChemistry: ReturnType<LocalChemistryField['exportState']>;
  readonly redox: ReturnType<RedoxWasteCascade['exportState']>;
  readonly weather: ReturnType<HydrothermalWeatherField['exportState']>;
  readonly geology: ReturnType<DynamicVentGeology['exportState']>;
  readonly ecology: ReturnType<AbyssalEcologicalChannels['exportState']>;
}

export class DeepVentEcosystemCoordinator {
  private readonly primaryBiome: BiomeType;
  public readonly localChemistry: LocalChemistryField;
  public readonly precursorChain: CausalPrecursorChain;
  public readonly redoxCascade: RedoxWasteCascade;
  public readonly weatherField: HydrothermalWeatherField;
  public readonly dynamicGeology: DynamicVentGeology;
  public readonly ecologicalChannels: AbyssalEcologicalChannels;
  private lastTick = 0;
  private lastCascade: ICausalCascadeSignal;

  constructor(config: IDeepVentCoordinatorConfig = {}) {
    this.primaryBiome = config.primaryBiome ?? BiomeType.ALKALINE_SERPENTINITE;
    this.localChemistry = new LocalChemistryField();
    this.precursorChain = new CausalPrecursorChain();
    this.redoxCascade = new RedoxWasteCascade();
    this.weatherField = new HydrothermalWeatherField();
    this.dynamicGeology = new DynamicVentGeology({
      initialVentCoord: config.ventCoord ?? new HexCoord3D(0, 0, 0),
      basinRadius: config.basinRadius ?? 8,
      ventLifespanTicks: config.ventLifespanTicks ?? 18_000
    });
    this.ecologicalChannels = new AbyssalEcologicalChannels();
    this.lastCascade = this.precursorChain.evaluate(0);
  }

  public stepEcosystem(tick: number, surfaceCoords: readonly HexCoord3D[] = []): void {
    this.lastTick = tick;
    this.lastCascade = this.precursorChain.evaluate(tick);
    this.localChemistry.stepField();
    this.dynamicGeology.stepVentLifecycle();
    this.weatherField.pruneExpiredVibrations(tick);
    this.ecologicalChannels.pruneExpired(tick);
    if (surfaceCoords.length > 0) {
      this.ecologicalChannels.stepMarineSnow(tick, surfaceCoords);
    }
  }

  public sampleEnrichedEnvironment(
    coord: HexCoord3D,
    chelatorLevel = 0,
    localCladeDensity = 0
  ): IEnrichedPoreEnvironment {
    const ventLifecycle = this.dynamicGeology.getVentState();
    const biome = this.resolveRegionalBiome(coord, ventLifecycle.activeVentCoord);
    const profile = BiomeProfileRegistry.getProfile(biome);
    const weather = this.weatherField.sampleLocalWeather(coord, this.lastTick);
    const localDep = this.localChemistry.getState(coord);
    const tidal = this.weatherField.evaluateTidalHarmonics(this.lastTick);

    const micro = BiomeProfileRegistry.sampleMicroEnvironment({
      profile,
      coord,
      ventCoord: ventLifecycle.activeVentCoord,
      advectionDir: tidal.currentDir,
      cascadeBoost: {
        acoustic: Math.min(1, this.lastCascade.acousticBoost + weather.acousticPulse),
        ir: this.lastCascade.irBoost,
        toxin: this.lastCascade.toxinBoost
      },
      localDepletion: {
        a: localDep.depletionA,
        b: localDep.depletionB,
        c: localDep.depletionC,
        d: localDep.depletionD,
        quorum: localDep.quorumSignal
      }
    });

    const geology = this.dynamicGeology.samplePoreGeology(coord);
    const phBattery = this.redoxCascade.evaluateNaturalPhBattery(micro.pH, 7.8);
    const pool = this.redoxCascade.getPool(coord);
    const metalCatalysis = this.redoxCascade.evaluateMetalCatalysis(pool.traceMetal, chelatorLevel);
    const ecology = this.ecologicalChannels.sampleAt(coord, this.lastTick, localCladeDensity);

    return { micro, weather, geology, phBattery, metalCatalysis, ecology, ventLifecycle };
  }

  public verifyConservation(): IEcosystemConservationReport {
    const redoxMassDelta = this.redoxCascade.getMassConservationDelta();
    const energy = this.redoxCascade.getEnergyReservoirBalance();
    const eco = this.ecologicalChannels.getConservationAudit();
    return {
      redoxMassDelta,
      geothermalRemaining: energy.remaining,
      geothermalDrawn: energy.drawn,
      upperOceanMassRemaining: eco.upperOceanRemaining,
      marineSnowDeposited: eco.cumulativeSnowDeposited,
      opticalEnergySpent: eco.opticalEnergySpent,
      isConserved: redoxMassDelta < 1e-9 && energy.remaining >= 0 && eco.upperOceanRemaining >= 0
    };
  }

  public exportState(): IDeepVentSnapshotState {
    return {
      lastTick: this.lastTick,
      localChemistry: this.localChemistry.exportState(),
      redox: this.redoxCascade.exportState(),
      weather: this.weatherField.exportState(),
      geology: this.dynamicGeology.exportState(),
      ecology: this.ecologicalChannels.exportState()
    };
  }

  public importState(state: IDeepVentSnapshotState): void {
    this.lastTick = state.lastTick;
    this.lastCascade = this.precursorChain.evaluate(state.lastTick);
    this.localChemistry.importState(state.localChemistry);
    this.redoxCascade.importState(state.redox);
    this.weatherField.importState(state.weather);
    this.dynamicGeology.importState(state.geology);
    this.ecologicalChannels.importState(state.ecology);
  }

  private resolveRegionalBiome(coord: HexCoord3D, ventCoord: HexCoord3D): BiomeType {
    const dist = coord.distanceTo(ventCoord);
    if (dist <= 3) return this.primaryBiome;
    if (coord.z < 0) return BiomeType.ANOXIC_BASALT_TRENCH;
    if (coord.q > 3 && coord.r < 0) return BiomeType.COLD_SEEP_METHANE;
    if (coord.q < -3 && coord.r > 0) return BiomeType.ACIDIC_BLACK_SMOKER;
    return this.primaryBiome;
  }
}
