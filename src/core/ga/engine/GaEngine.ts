/**
 * BooleanGA v3.2.0 (GaEngine v2.0.0) Synced Evolutionary Simulation Engine.
 * Enforces deterministic Mulberry32 PRNG, 25% founder quota seeding, Wright island demes,
 * adaptive stress physiology, demographic flush-crash cycles, sequential unrolling verification,
 * and Tier-2 pleiotropic live module co-evolution.
 */

import { BitvectorEnv, BitvectorValue } from '../ast/GaAstEvaluator.js';
import { ISequentialStep, SequentialUnrollVerifier } from '../fitness/SequentialUnrollVerifier.js';
import { GaRngFn } from '../operators/GaPrng.js';
import { MutationOperators } from '../operators/MutationOperators.js';
import { IMintermFrequencyTable, SelectionOperators } from '../operators/SelectionOperators.js';
import { GaDemeBreeder } from './GaDemeBreeder.js';
import { GaEngineConfigResolver, IResolvedGaConfig } from './GaEngineConfigResolver.js';
import { GaIndividual, IModuleRegistryAdapter } from './GaIndividual.js';
import { IPhysiologySnapshot, StressPhysiology } from './StressPhysiology.js';

export interface IPleiotropicMutableRegistry extends IModuleRegistryAdapter {
  mutatePleiotropicModules?(mutationRate: number, rng: GaRngFn): number;
}

export interface IGaEngineConfig {
  readonly populationSize?: number;
  readonly genomeLength?: number;
  readonly minGenomeLength?: number;
  readonly maxGenomeLength?: number;
  readonly mutationRate?: number;
  readonly crossoverRate?: number;
  readonly parsimonyWeight?: number;
  readonly geneDuplicationRate?: number;
  readonly indelRate?: number;
  readonly enableDynamicGrowth?: boolean;
  readonly unequalCrossover?: boolean;
  readonly numDemes?: number;
  readonly migrationInterval?: number;
  readonly elitismCount?: number;
  readonly seed?: number | string | null;
  readonly targetBitvector?: BitvectorValue;
  readonly targetBitvectors?: readonly BitvectorValue[];
  readonly envBitvectors?: BitvectorEnv | null;
  readonly numVars: number;
  readonly dontCareMask?: readonly boolean[] | null;
  readonly dontCareMasks?: readonly (readonly boolean[] | null)[] | null;
  readonly sequentialSequence?: readonly ISequentialStep[] | null;
  readonly qPrevVar?: string;
  readonly seeds?: readonly string[];
  readonly isCustomSeeded?: boolean;
  readonly moduleRegistry?: IPleiotropicMutableRegistry | null;
}

export interface IGaStepTelemetry {
  readonly generation: number;
  readonly bestFitness: number;
  readonly bestExactMatchRatio: number;
  readonly bestRawRowMatchRatio: number;
  readonly meanFitness: number;
  readonly populationSize: number;
  readonly stagnationGens: number;
  readonly isSolved: boolean;
  readonly isStagnant: boolean;
  readonly physiology: IPhysiologySnapshot;
  readonly bestIndividual: GaIndividual;
}

export class GaEngine {
  private readonly cfg: IResolvedGaConfig;
  private population: GaIndividual[] = [];
  private generation: number = 0;
  private stagnationGens: number = 0;
  private isStagnant: boolean = false;
  private isSolved: boolean = false;
  private prevBestExact: number = 0;
  private prevBestRow: number = 0;
  private prevBestFitness: number = 0;
  private cachedMintermFreqs: IMintermFrequencyTable | null = null;
  private bestIndividual: GaIndividual | null = null;

  constructor(config: IGaEngineConfig) {
    this.cfg = GaEngineConfigResolver.resolve(config);
    this.initPopulation(config.seeds ?? [], Boolean(config.isCustomSeeded));
  }

  public getGeneration(): number { return this.generation; }
  public getPopulation(): readonly GaIndividual[] { return this.population; }
  public getBestIndividual(): GaIndividual | null { return this.bestIndividual; }
  public getIsSolved(): boolean { return this.isSolved; }
  public getIsStagnant(): boolean { return this.isStagnant; }
  public getStagnationGens(): number { return this.stagnationGens; }

  public initPopulation(seeds: readonly string[] = [], isCustomSeeded: boolean = false): void {
    this.generation = 0;
    this.stagnationGens = 0;
    this.isStagnant = false;
    this.isSolved = false;
    this.prevBestExact = 0;
    this.prevBestRow = 0;
    this.prevBestFitness = 0;
    this.population = GaEngineConfigResolver.buildInitialPopulation({
      populationSize: this.cfg.basePopulationSize,
      genomeLength: this.cfg.genomeLength,
      seeds,
      isCustomSeeded,
      rng: this.cfg.rng,
      moduleRegistry: this.cfg.moduleRegistry
    });
    this.evaluateAllIndividuals();
  }

  public step(): IGaStepTelemetry {
    if (this.cfg.moduleRegistry?.mutatePleiotropicModules) {
      this.cfg.moduleRegistry.mutatePleiotropicModules(this.cfg.mutationRate, this.cfg.rng);
    }
    const physiology = this.computePhysiology();
    this.population = GaDemeBreeder.breedNextGeneration({
      population: this.population,
      generation: this.generation + 1,
      isStagnant: this.isStagnant,
      physiology,
      mintermFreqs: this.getOrComputeMintermFreqs(),
      config: this.cfg.breedingConfig,
      rng: this.cfg.rng,
      moduleRegistry: this.cfg.moduleRegistry
    });
    this.generation++;
    this.evaluateAllIndividuals();
    this.updateStagnationAndDemographics(physiology);
    return this.buildTelemetry(this.computePhysiology());
  }

  public run(maxGenerations: number, stopOnSolve: boolean = true): IGaStepTelemetry {
    let last = this.buildTelemetry(this.computePhysiology());
    for (let g = 0; g < maxGenerations; g++) {
      if (stopOnSolve && this.isSolved) break;
      last = this.step();
    }
    return last;
  }

  private evaluateAllIndividuals(): void {
    this.cachedMintermFreqs = null;
    let best: GaIndividual = this.population[0];
    for (const ind of this.population) {
      this.evaluateSingle(ind);
      if (ind.getFitness() > best.getFitness()) best = ind;
    }
    this.bestIndividual = best;
    this.isSolved = best.getExactMatchRatio() >= 1.0;
  }

  private evaluateSingle(ind: GaIndividual): void {
    if (this.cfg.targetBitvectors.length > 1) {
      ind.evaluateMultiOutput({
        targetBitvectors: this.cfg.targetBitvectors,
        envBitvectors: this.cfg.envBitvectors,
        numVars: this.cfg.numVars,
        parsimonyWeight: this.cfg.parsimonyWeight,
        dontCareMasks: this.cfg.dontCareMasks,
        moduleRegistry: this.cfg.moduleRegistry
      });
    } else {
      ind.evaluate({
        targetBitvector: this.cfg.targetBitvectors[0],
        envBitvectors: this.cfg.envBitvectors,
        numVars: this.cfg.numVars,
        parsimonyWeight: this.cfg.parsimonyWeight,
        dontCareMask: this.cfg.dontCareMasks ? this.cfg.dontCareMasks[0] : null,
        moduleRegistry: this.cfg.moduleRegistry
      });
    }
    this.verifySequentialUnroll(ind);
  }

  private verifySequentialUnroll(ind: GaIndividual): void {
    if (!this.cfg.sequentialSequence || ind.getExactMatchRatio() < 1.0) return;
    const ast = ind.getPrimaryAst();
    if (!ast) return;
    const res = SequentialUnrollVerifier.verify({
      ast,
      channelAstMap: ind.getChannelAstMap(),
      sequence: this.cfg.sequentialSequence,
      qPrevVar: this.cfg.qPrevVar,
      moduleRegistry: this.cfg.moduleRegistry
    });
    if (!res.isFullyVerified) ind.demoteSequentialFailure(res.ratio);
  }

  private updateStagnationAndDemographics(physiology: IPhysiologySnapshot): void {
    const best = this.bestIndividual!;
    if (this.isOrganismImproved(best)) {
      this.recordImprovement(best);
      return;
    }
    this.stagnationGens++;
    const hitLimit = this.stagnationGens >= 150 || (this.generation >= 1500 && !this.isSolved);
    if (hitLimit) this.isStagnant = true;
    if (this.stagnationGens >= 60 && this.population.length === this.cfg.basePopulationSize) {
      this.applyDemographicFlush(physiology);
    }
  }

  private recordImprovement(best: GaIndividual): void {
    this.stagnationGens = 0;
    this.isStagnant = false;
    this.prevBestExact = best.getExactMatchRatio();
    this.prevBestRow = best.getRawRowMatchRatio();
    this.prevBestFitness = best.getFitness();
    if (this.population.length > this.cfg.basePopulationSize) this.applyDemographicCrash();
  }

  private isOrganismImproved(best: GaIndividual): boolean {
    if (best.getExactMatchRatio() > this.prevBestExact) return true;
    if (best.getRawRowMatchRatio() > this.prevBestRow) return true;
    return this.prevBestExact === 0 && this.prevBestRow === 0 && best.getFitness() > this.prevBestFitness + 0.02;
  }

  private applyDemographicFlush(physiology: IPhysiologySnapshot): void {
    const expandedSize = Math.min(180, Math.floor(this.cfg.basePopulationSize * 1.5));
    const freqs = this.getOrComputeMintermFreqs();
    while (this.population.length < expandedSize) {
      const parent = SelectionOperators.boltzmann({
        population: this.population, temperature: physiology.effectiveTemperature, rng: this.cfg.rng, mintermFreqs: freqs
      });
      const mutated = MutationOperators.pointMutate(parent.getGenotype(), physiology.effectiveMutationRate, this.cfg.rng);
      this.population.push(new GaIndividual(mutated, this.cfg.moduleRegistry));
    }
    this.evaluateAllIndividuals();
  }

  private applyDemographicCrash(): void {
    const freqs = this.getOrComputeMintermFreqs();
    const elites = SelectionOperators.extractElites({ population: this.population, eliteCount: 2, mintermFreqs: freqs });
    const nextPop = elites.map(e => e.clone(this.cfg.moduleRegistry));
    while (nextPop.length < this.cfg.basePopulationSize) {
      const pick = SelectionOperators.boltzmann({ population: this.population, temperature: 0.05, rng: this.cfg.rng, mintermFreqs: freqs });
      nextPop.push(pick.clone(this.cfg.moduleRegistry));
    }
    this.population = nextPop;
    this.evaluateAllIndividuals();
  }

  private computePhysiology(): IPhysiologySnapshot {
    const best = this.bestIndividual;
    return StressPhysiology.compute({
      isSolved: this.isSolved,
      stagnationGens: this.stagnationGens,
      genomeLength: best ? best.getGenotype().length : this.cfg.genomeLength,
      baseMutationRate: this.cfg.mutationRate,
      geneDuplicationRate: this.cfg.geneDuplicationRate,
      enableDynamicGrowth: this.cfg.breedingConfig.enableDynamicGrowth,
      bestFitness: best ? best.getFitness() : 0,
      bestExactMatchRatio: best ? best.getExactMatchRatio() : 0,
      bestCanalizedOutputs: best ? best.getCanalizedOutputs() : 0,
      numOutputs: this.cfg.targetBitvectors.length,
      bestOutputScores: best ? best.getOutputScores() : []
    });
  }

  private getOrComputeMintermFreqs(): IMintermFrequencyTable {
    if (!this.cachedMintermFreqs) {
      this.cachedMintermFreqs = SelectionOperators.computeMintermFrequencies(this.population, 1 << this.cfg.numVars);
    }
    return this.cachedMintermFreqs;
  }

  private buildTelemetry(physiology: IPhysiologySnapshot): IGaStepTelemetry {
    const best = this.bestIndividual!;
    let sumFit = 0;
    for (const ind of this.population) sumFit += ind.getFitness();
    return {
      generation: this.generation,
      bestFitness: best.getFitness(),
      bestExactMatchRatio: best.getExactMatchRatio(),
      bestRawRowMatchRatio: best.getRawRowMatchRatio(),
      meanFitness: sumFit / Math.max(1, this.population.length),
      populationSize: this.population.length,
      stagnationGens: this.stagnationGens,
      isSolved: this.isSolved,
      isStagnant: this.isStagnant,
      physiology,
      bestIndividual: best
    };
  }
}
