/**
 * BooleanGA-Synced Configuration Resolver & Initial Population Seeder for GaEngine.
 */

import { BitvectorEnv, BitvectorValue } from '../ast/GaAstEvaluator.js';
import { IModuleSlotLookup } from '../codons/GaCodonTranslator.js';
import { PorinNoiseGenerator } from '../fitness/PorinNoiseGenerator.js';
import { ISequentialStep } from '../fitness/SequentialUnrollVerifier.js';
import { createGaPrng, GaRngFn } from '../operators/GaPrng.js';
import { IBreedingConfig } from './GaDemeBreeder.js';
import { GaIndividual } from './GaIndividual.js';
import { IGaEngineConfig, IPleiotropicMutableRegistry } from './GaEngine.js';

export interface IResolvedGaConfig {
  readonly basePopulationSize: number;
  readonly genomeLength: number;
  readonly mutationRate: number;
  readonly parsimonyWeight: number;
  readonly geneDuplicationRate: number;
  readonly breedingConfig: IBreedingConfig;
  readonly numVars: number;
  readonly targetBitvectors: readonly BitvectorValue[];
  readonly envBitvectors: BitvectorEnv | null;
  readonly dontCareMasks: readonly (readonly boolean[] | null)[] | null;
  readonly sequentialSequence: readonly ISequentialStep[] | null;
  readonly qPrevVar?: string;
  readonly moduleRegistry: IPleiotropicMutableRegistry | null;
  readonly rng: GaRngFn;
}

export class GaEngineConfigResolver {
  public static resolve(config: IGaEngineConfig): IResolvedGaConfig {
    const bounds = GaEngineConfigResolver.resolveBounds(config);
    const rates = GaEngineConfigResolver.resolveRates(config);
    const targets = GaEngineConfigResolver.resolveTargets(config);
    return {
      basePopulationSize: bounds.basePopulationSize,
      genomeLength: bounds.genomeLength,
      mutationRate: rates.mutationRate,
      parsimonyWeight: rates.parsimonyWeight,
      geneDuplicationRate: rates.geneDuplicationRate,
      numVars: config.numVars,
      targetBitvectors: targets.targetBitvectors,
      envBitvectors: targets.envBitvectors,
      dontCareMasks: targets.dontCareMasks,
      sequentialSequence: config.sequentialSequence ?? null,
      qPrevVar: config.qPrevVar,
      moduleRegistry: config.moduleRegistry ?? null,
      rng: createGaPrng(config.seed),
      breedingConfig: GaEngineConfigResolver.resolveBreeding(config, bounds)
    };
  }

  private static resolveBounds(config: IGaEngineConfig): {
    readonly basePopulationSize: number;
    readonly genomeLength: number;
    readonly minGenomeLength: number;
    readonly maxGenomeLength: number;
  } {
    const basePopulationSize = config.populationSize ?? 100;
    const genomeLength = config.genomeLength ?? 128;
    const minGenomeLength = config.minGenomeLength ?? 48;
    const seedMax = config.seeds?.length ? Math.floor(config.seeds[0].length * 2) : 0;
    const maxGenomeLength = Math.max(config.maxGenomeLength ?? Math.max(2048, genomeLength * 4), seedMax);
    return { basePopulationSize, genomeLength, minGenomeLength, maxGenomeLength };
  }

  private static resolveRates(config: IGaEngineConfig): {
    readonly mutationRate: number;
    readonly parsimonyWeight: number;
    readonly geneDuplicationRate: number;
  } {
    return {
      mutationRate: config.mutationRate ?? 0.02,
      parsimonyWeight: config.parsimonyWeight ?? 0.002,
      geneDuplicationRate: config.geneDuplicationRate ?? 0.05
    };
  }

  private static resolveTargets(config: IGaEngineConfig): {
    readonly targetBitvectors: readonly BitvectorValue[];
    readonly envBitvectors: BitvectorEnv | null;
    readonly dontCareMasks: readonly (readonly boolean[] | null)[] | null;
  } {
    const targetBitvectors = config.targetBitvectors?.length ? config.targetBitvectors : [config.targetBitvector ?? 0];
    const envBitvectors = GaEngineConfigResolver.resolveEnv(config, targetBitvectors);
    const dontCareMasks = config.dontCareMasks ?? (config.dontCareMask ? [config.dontCareMask] : null);
    return { targetBitvectors, envBitvectors, dontCareMasks };
  }

  public static buildInitialPopulation(opts: {
    readonly populationSize: number;
    readonly genomeLength: number;
    readonly seeds: readonly string[];
    readonly isCustomSeeded: boolean;
    readonly rng: GaRngFn;
    readonly moduleRegistry: IModuleSlotLookup | null;
  }): GaIndividual[] {
    const pop: GaIndividual[] = [];
    if (opts.seeds.length > 0) {
      GaEngineConfigResolver.fillSeeds(pop, opts);
    }
    while (pop.length < opts.populationSize) {
      pop.push(new GaIndividual(GaEngineConfigResolver.randomBitstring(opts.genomeLength, opts.rng), opts.moduleRegistry));
    }
    return pop;
  }

  private static fillSeeds(
    pop: GaIndividual[],
    opts: {
      readonly populationSize: number;
      readonly seeds: readonly string[];
      readonly isCustomSeeded: boolean;
      readonly moduleRegistry: IModuleSlotLookup | null;
    }
  ): void {
    if (opts.isCustomSeeded) {
      for (const s of opts.seeds) {
        if (pop.length >= opts.populationSize) break;
        pop.push(new GaIndividual(s, opts.moduleRegistry));
      }
      return;
    }
    const founderQuota = Math.max(1, Math.floor(opts.populationSize * 0.25));
    for (let i = 0; i < founderQuota && pop.length < opts.populationSize; i++) {
      pop.push(new GaIndividual(opts.seeds[0], opts.moduleRegistry));
    }
    for (let s = 1; s < opts.seeds.length && pop.length < opts.populationSize; s++) {
      pop.push(new GaIndividual(opts.seeds[s], opts.moduleRegistry));
    }
  }

  private static resolveEnv(
    config: IGaEngineConfig,
    targets: readonly BitvectorValue[]
  ): BitvectorEnv | null {
    if (config.envBitvectors === null) return null;
    return config.envBitvectors ?? PorinNoiseGenerator.buildInputEnvBitvectors(config.numVars, targets);
  }

  private static resolveBreeding(
    config: IGaEngineConfig,
    bounds: { readonly basePopulationSize: number; readonly minGenomeLength: number; readonly maxGenomeLength: number }
  ): IBreedingConfig {
    return {
      crossoverRate: config.crossoverRate ?? 0.75,
      enableDynamicGrowth: config.enableDynamicGrowth ?? true,
      unequalCrossover: config.unequalCrossover ?? true,
      indelRate: config.indelRate ?? 0.01,
      minGenomeLength: bounds.minGenomeLength,
      maxGenomeLength: bounds.maxGenomeLength,
      numDemes: config.numDemes ?? (bounds.basePopulationSize >= 40 ? 5 : 1),
      elitismCount: config.elitismCount ?? 2,
      migrationInterval: config.migrationInterval ?? 20
    };
  }

  private static randomBitstring(length: number, rng: GaRngFn): string {
    let bits = '';
    for (let i = 0; i < length; i++) bits += rng() < 0.5 ? '0' : '1';
    return bits;
  }
}
