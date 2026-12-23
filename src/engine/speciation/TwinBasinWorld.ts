/**
 * Siliquarium Twin-Basin Connected Archipelago World.
 * Runs two distinct, rugged, biome-differentiated SimulationWorld basins
 * linked by an AbyssalStraitCorridor to observe authentic allopatric and parapatric speciation.
 */

import { BiomeProfileRegistry, BiomeType, IScalarMicroEnvironment } from '../../core/physics/BiomeProfile.js';
import { CausalPrecursorChain } from '../../core/physics/CausalPrecursorChain.js';
import { Mulberry32Prng } from '../../core/prng/SeedablePrng.js';
import { HexCoord3D } from '../../core/spatial/HexCoord3D.js';
import { LocalChemistryField } from '../environment/LocalChemistryField.js';
import { SimulationWorld } from '../SimulationWorld.js';
import { AbyssalStraitCorridor, IStraitConfig } from './AbyssalStraitCorridor.js';
import { ISpeciationDivergenceSnapshot, SpeciationDivergenceTracker } from './SpeciationDivergenceTracker.js';

export interface ITwinBasinConfig {
  readonly radius?: number;
  readonly maxZ?: number;
  readonly terrainRoughness?: number;
  readonly seed?: number;
  readonly alphaBiome?: BiomeType;
  readonly betaBiome?: BiomeType;
  readonly straitConfig?: IStraitConfig;
}

export interface ITwinBasinStepReport {
  readonly tick: number;
  readonly alphaBiome: BiomeType;
  readonly betaBiome: BiomeType;
  readonly migrationsThisStep: number;
  readonly divergence: ISpeciationDivergenceSnapshot;
  readonly isolation: ReturnType<AbyssalStraitCorridor['getEcologicalIsolationMetrics']>;
  readonly combinedConserved: boolean;
}

export class TwinBasinWorld {
  private readonly basinAlpha: SimulationWorld;
  private readonly basinBeta: SimulationWorld;
  private readonly alphaBiome: BiomeType;
  private readonly betaBiome: BiomeType;
  private readonly alphaChain: CausalPrecursorChain;
  private readonly betaChain: CausalPrecursorChain;
  private readonly alphaChem: LocalChemistryField;
  private readonly betaChem: LocalChemistryField;
  private readonly corridor: AbyssalStraitCorridor;
  private readonly prng: Mulberry32Prng;
  private tickCount: number = 0;

  constructor(config: ITwinBasinConfig = {}) {
    const radius = config.radius ?? 8;
    const maxZ = config.maxZ ?? 4;
    const roughness = config.terrainRoughness ?? 0.55;
    const seed = config.seed ?? 2026;

    this.alphaBiome = config.alphaBiome ?? BiomeType.ALKALINE_SERPENTINITE;
    this.betaBiome = config.betaBiome ?? BiomeType.ACIDIC_BLACK_SMOKER;
    this.prng = new Mulberry32Prng(seed ^ 0x5f3759df);

    this.basinAlpha = new SimulationWorld({
      radius, maxZ, terrainRoughness: roughness, seed, basaltDensity: 0.16,
      geologicalConfig: { masterActivityRate: 0.15, toxicSpikeRate: 0.10 }
    });
    this.basinBeta = new SimulationWorld({
      radius, maxZ, terrainRoughness: roughness, seed: seed + 101, basaltDensity: 0.22,
      geologicalConfig: { masterActivityRate: 0.35, toxicSpikeRate: 0.55, earthquakeRate: 0.45 }
    });

    this.alphaChain = new CausalPrecursorChain({ cascadePeriod: 90, intensity: 0.45 });
    this.betaChain = new CausalPrecursorChain({ cascadePeriod: 50, intensity: 0.90 });
    this.alphaChem = new LocalChemistryField();
    this.betaChem = new LocalChemistryField();
    this.corridor = new AbyssalStraitCorridor(config.straitConfig);
  }

  public getBasinAlpha(): SimulationWorld { return this.basinAlpha; }
  public getBasinBeta(): SimulationWorld { return this.basinBeta; }
  public getCorridor(): AbyssalStraitCorridor { return this.corridor; }
  public getAlphaChemistry(): LocalChemistryField { return this.alphaChem; }
  public getBetaChemistry(): LocalChemistryField { return this.betaChem; }
  public getTickCount(): number { return this.tickCount; }

  public sampleBasinMicroEnv(basin: 'ALPHA' | 'BETA', coord: HexCoord3D): IScalarMicroEnvironment {
    const isAlpha = basin === 'ALPHA';
    const world = isAlpha ? this.basinAlpha : this.basinBeta;
    const biome = isAlpha ? this.alphaBiome : this.betaBiome;
    const chain = isAlpha ? this.alphaChain : this.betaChain;
    const chem = isAlpha ? this.alphaChem : this.betaChem;

    const cascade = chain.evaluate(this.tickCount);
    const local = chem.getState(coord);
    return BiomeProfileRegistry.sampleMicroEnvironment({
      profile: BiomeProfileRegistry.getProfile(biome),
      coord,
      ventCoord: world.getVent().nozzleCoord,
      advectionDir: cascade.tidalDir,
      cascadeBoost: { acoustic: cascade.acousticBoost, ir: cascade.irBoost, toxin: cascade.toxinBoost },
      localDepletion: {
        a: local.depletionA, b: local.depletionB, c: local.depletionC, d: local.depletionD, quorum: local.quorumSignal
      }
    });
  }

  public step(ticks: number = 1): ITwinBasinStepReport {
    let migrations = 0;
    for (let i = 0; i < ticks; i++) {
      this.basinAlpha.step();
      this.basinBeta.step();
      this.alphaChem.stepField();
      this.betaChem.stepField();
      this.tickCount++;
      migrations += this.corridor.stepMigration({
        alpha: this.basinAlpha,
        beta: this.basinBeta,
        tick: this.tickCount,
        prng: this.prng
      });
    }
    return this.buildReport(migrations);
  }

  public auditCombinedConservation(): {
    readonly alphaConserved: boolean;
    readonly betaConserved: boolean;
    readonly combinedConserved: boolean;
  } {
    const aAudit = this.basinAlpha.exportTelemetry().ledger;
    const bAudit = this.basinBeta.exportTelemetry().ledger;
    const alphaConserved = aAudit.isEnergyConserved && aAudit.isMatterConserved;
    const betaConserved = bAudit.isEnergyConserved && bAudit.isMatterConserved;
    return { alphaConserved, betaConserved, combinedConserved: alphaConserved && betaConserved };
  }

  private buildReport(migrationsThisStep: number): ITwinBasinStepReport {
    const conservation = this.auditCombinedConservation();
    return {
      tick: this.tickCount,
      alphaBiome: this.alphaBiome,
      betaBiome: this.betaBiome,
      migrationsThisStep,
      divergence: SpeciationDivergenceTracker.measure(this.basinAlpha, this.basinBeta),
      isolation: this.corridor.getEcologicalIsolationMetrics(),
      combinedConserved: conservation.combinedConserved
    };
  }
}
