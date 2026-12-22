/**
 * BooleanGA-Synced Biomimetic Ablation Laboratory Runner.
 * Runs simultaneous dual-engine comparative experiments (Run A Ablated vs Run B Full Biomimetic)
 * with 5 biological ablation toggles and empirical lethality metric.
 */

import { GaEngine, IGaEngineConfig, IGaStepTelemetry } from '../engine/GaEngine.js';
import { GaIndividual } from '../engine/GaIndividual.js';
import { IGaCircuitPreset } from '../presets/GaCircuitPresets.js';

export interface IAblationToggles {
  readonly intronsOff?: boolean;
  readonly dynamicGrowthOff?: boolean;
  readonly ohnoDuplicationOff?: boolean;
  readonly operonChannelsOff?: boolean;
  readonly wrightDemesOff?: boolean;
}

export interface IAblationRunnerOptions {
  readonly preset: IGaCircuitPreset;
  readonly toggles: IAblationToggles;
  readonly sharedSeed: number;
  readonly populationSize?: number;
  readonly numDemes?: number;
  readonly migrationInterval?: number;
  readonly maxGenerations?: number;
}

export interface IAblationComparisonResult {
  readonly ablated: IGaStepTelemetry;
  readonly control: IGaStepTelemetry;
  readonly ablatedLethalityPct: number;
  readonly controlLethalityPct: number;
}

export class BiomimeticAblationRunner {
  public static computeEmpiricalLethality(population: readonly GaIndividual[], bestFitness: number): number {
    if (population.length === 0) return 0;
    let lethal = 0;
    for (const ind of population) {
      if (ind.getFitness() < bestFitness * 0.65 || ind.getExactMatchRatio() <= 0.25) {
        lethal++;
      }
    }
    return (lethal / population.length) * 100;
  }

  public static runExperiment(opts: IAblationRunnerOptions): IAblationComparisonResult {
    const popSize = opts.populationSize ?? 100;
    const controlDemes = Math.max(2, Math.min(10, opts.numDemes ?? 5));
    const migrationInterval = Math.max(5, Math.min(50, opts.migrationInterval ?? 20));
    const maxGens = opts.maxGenerations ?? 600;

    const controlConfig: IGaEngineConfig = {
      populationSize: popSize,
      genomeLength: opts.preset.genomeLength,
      mutationRate: 0.02,
      parsimonyWeight: 0.002,
      enableDynamicGrowth: true,
      numDemes: controlDemes,
      migrationInterval,
      seed: opts.sharedSeed,
      targetBitvectors: opts.preset.targetBitvectors,
      envBitvectors: opts.preset.envBitvectors,
      numVars: opts.preset.numVars,
      sequentialSequence: opts.preset.sequentialSequence,
      qPrevVar: opts.preset.qPrevVar
    };

    const ablatedConfig = BiomimeticAblationRunner.buildAblatedConfig(controlConfig, opts);
    const ablatedEngine = new GaEngine(ablatedConfig);
    const controlEngine = new GaEngine(controlConfig);

    const ablated = ablatedEngine.run(maxGens, true);
    const control = controlEngine.run(maxGens, true);

    return {
      ablated,
      control,
      ablatedLethalityPct: BiomimeticAblationRunner.computeEmpiricalLethality(
        ablatedEngine.getPopulation(),
        ablated.bestFitness
      ),
      controlLethalityPct: BiomimeticAblationRunner.computeEmpiricalLethality(
        controlEngine.getPopulation(),
        control.bestFitness
      )
    };
  }

  private static buildAblatedConfig(
    base: IGaEngineConfig,
    opts: IAblationRunnerOptions
  ): IGaEngineConfig {
    const t = opts.toggles;
    return {
      ...base,
      seed: opts.sharedSeed + 1,
      mutationRate: t.intronsOff ? 0.07 : base.mutationRate,
      parsimonyWeight: t.intronsOff ? 0.025 : base.parsimonyWeight,
      genomeLength: t.dynamicGrowthOff ? 96 : base.genomeLength,
      maxGenomeLength: t.dynamicGrowthOff ? 96 : base.maxGenomeLength,
      indelRate: t.dynamicGrowthOff ? 0 : 0.01,
      unequalCrossover: t.dynamicGrowthOff ? false : true,
      enableDynamicGrowth: t.dynamicGrowthOff ? false : true,
      geneDuplicationRate: t.ohnoDuplicationOff ? 0 : 0.05,
      envBitvectors: t.operonChannelsOff ? null : base.envBitvectors,
      numDemes: t.wrightDemesOff ? 1 : base.numDemes
    };
  }
}
