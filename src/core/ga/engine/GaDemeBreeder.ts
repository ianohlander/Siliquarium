/**
 * BooleanGA-Synced Breeding Pair Pipeline & Sewall Wright Island Deme Topology.
 * Implements niche pinning, 15%/35% global Boltzmann outcrossing, codon-aligned crossover,
 * point/dynamic/chromosomal mutations, HGT conjugation, and stepping-stone ring migration.
 */

import { IModuleSlotLookup } from '../codons/GaCodonTranslator.js';
import { CrossoverOperators } from '../operators/CrossoverOperators.js';
import { GaRngFn } from '../operators/GaPrng.js';
import { MutationOperators } from '../operators/MutationOperators.js';
import {
  IMintermFrequencyTable,
  NicheMode,
  SelectionOperators
} from '../operators/SelectionOperators.js';
import { GaIndividual } from './GaIndividual.js';
import { IPhysiologySnapshot } from './StressPhysiology.js';

export interface IBreedingConfig {
  readonly crossoverRate: number;
  readonly enableDynamicGrowth: boolean;
  readonly unequalCrossover: boolean;
  readonly indelRate: number;
  readonly minGenomeLength: number;
  readonly maxGenomeLength: number;
  readonly numDemes: number;
  readonly elitismCount: number;
  readonly migrationInterval: number;
}

export interface IDemeStepContext {
  readonly population: readonly GaIndividual[];
  readonly generation: number;
  readonly isStagnant: boolean;
  readonly physiology: IPhysiologySnapshot;
  readonly mintermFreqs: IMintermFrequencyTable;
  readonly config: IBreedingConfig;
  readonly rng: GaRngFn;
  readonly moduleRegistry?: IModuleSlotLookup | null;
}

export class GaDemeBreeder {
  public static resolveDemeNiche(demeIndex: number): NicheMode {
    if (demeIndex === 1) return 'output0';
    if (demeIndex === 2) return 'novelty';
    if (demeIndex === 3) return 'output1';
    return null;
  }

  public static breedNextGeneration(ctx: IDemeStepContext): GaIndividual[] {
    if (ctx.config.numDemes <= 1) {
      return GaDemeBreeder.breedPanmictic(ctx);
    }
    const demes = GaDemeBreeder.partitionDemes(ctx.population, ctx.config.numDemes);
    const nextDemes = demes.map((demePop, dIdx) => GaDemeBreeder.breedSingleDeme(ctx, demePop, dIdx));

    if (ctx.generation > 0 && ctx.generation % ctx.config.migrationInterval === 0) {
      GaDemeBreeder.applyRingMigration(nextDemes, ctx.moduleRegistry);
    }
    return GaDemeBreeder.interleaveDemes(nextDemes, ctx.population.length);
  }

  private static breedPanmictic(ctx: IDemeStepContext): GaIndividual[] {
    const elites = SelectionOperators.extractElites({
      population: ctx.population,
      eliteCount: ctx.config.elitismCount,
      nicheMode: null,
      mintermFreqs: ctx.mintermFreqs
    });
    const nextPop = elites.map(e => GaDemeBreeder.cloneEliteWithDrift(e, ctx));
    while (nextPop.length < ctx.population.length) {
      const pair = GaDemeBreeder.breedOffspringPair(ctx, ctx.population, elites, null);
      nextPop.push(pair[0]);
      if (nextPop.length < ctx.population.length) nextPop.push(pair[1]);
    }
    return nextPop;
  }

  private static breedSingleDeme(
    ctx: IDemeStepContext,
    demePop: readonly GaIndividual[],
    demeIndex: number
  ): GaIndividual[] {
    if (demePop.length === 0) return [];
    const nichePin = GaDemeBreeder.resolveDemeNiche(demeIndex);
    const elites = SelectionOperators.extractElites({
      population: demePop,
      eliteCount: 1,
      nicheMode: nichePin,
      mintermFreqs: ctx.mintermFreqs
    });
    const nextDeme = elites.map(e => GaDemeBreeder.cloneEliteWithDrift(e, ctx));
    while (nextDeme.length < demePop.length) {
      const pair = GaDemeBreeder.breedOffspringPair(ctx, demePop, elites, nichePin);
      nextDeme.push(pair[0]);
      if (nextDeme.length < demePop.length) nextDeme.push(pair[1]);
    }
    return nextDeme;
  }

  private static cloneEliteWithDrift(elite: GaIndividual, ctx: IDemeStepContext): GaIndividual {
    if (ctx.isStagnant && ctx.rng() < 0.60) {
      const drifted = MutationOperators.pointMutate(elite.getGenotype(), 0.004, ctx.rng);
      return new GaIndividual(drifted, ctx.moduleRegistry);
    }
    return elite.clone(ctx.moduleRegistry);
  }

  private static breedOffspringPair(
    ctx: IDemeStepContext,
    parentPool: readonly GaIndividual[],
    demeElites: readonly GaIndividual[],
    nichePin: NicheMode
  ): readonly [GaIndividual, GaIndividual] {
    const parentA = SelectionOperators.tournament({
      population: parentPool,
      k: 3,
      rng: ctx.rng,
      nicheMode: nichePin,
      mintermFreqs: ctx.mintermFreqs
    });
    const outcrossRate = ctx.isStagnant ? 0.35 : 0.15;
    const poolB = ctx.config.numDemes > 1 && ctx.rng() < outcrossRate ? ctx.population : parentPool;
    const parentB = SelectionOperators.boltzmann({
      population: poolB,
      temperature: ctx.physiology.effectiveTemperature,
      rng: ctx.rng,
      nicheMode: nichePin,
      mintermFreqs: ctx.mintermFreqs
    });

    const crossed = GaDemeBreeder.applyCrossover(parentA.getGenotype(), parentB.getGenotype(), ctx);
    let gA = GaDemeBreeder.applyMutations(crossed.childA, ctx);
    let gB = GaDemeBreeder.applyMutations(crossed.childB, ctx);

    const hgtProb = ctx.isStagnant ? 0.10 : 0.05;
    if (demeElites.length > 0 && ctx.rng() < hgtProb) {
      const donor = demeElites[Math.floor(ctx.rng() * demeElites.length)].getGenotype();
      gA = MutationOperators.conjugateHgt(gA, donor, ctx.rng);
      gB = MutationOperators.conjugateHgt(gB, donor, ctx.rng);
    }

    return [
      new GaIndividual(gA, ctx.moduleRegistry),
      new GaIndividual(gB, ctx.moduleRegistry)
    ];
  }

  private static applyCrossover(
    gA: string,
    gB: string,
    ctx: IDemeStepContext
  ): { readonly childA: string; readonly childB: string } {
    if (ctx.rng() >= ctx.config.crossoverRate) {
      return { childA: gA, childB: gB };
    }
    if (ctx.config.enableDynamicGrowth && ctx.config.unequalCrossover && ctx.rng() < 0.30) {
      return CrossoverOperators.unequal({
        parentA: gA,
        parentB: gB,
        minGenomeLength: ctx.config.minGenomeLength,
        maxGenomeLength: ctx.config.maxGenomeLength,
        rng: ctx.rng
      });
    }
    if (ctx.rng() < 0.50) {
      return CrossoverOperators.twoPoint(gA, gB, ctx.rng);
    }
    return CrossoverOperators.singlePoint(gA, gB, ctx.rng);
  }

  private static applyMutations(genotype: string, ctx: IDemeStepContext): string {
    let g = MutationOperators.pointMutate(genotype, ctx.physiology.effectiveMutationRate, ctx.rng);
    if (ctx.config.enableDynamicGrowth) {
      g = GaDemeBreeder.applyDynamicGrowth(g, ctx);
    }
    if (ctx.rng() < (ctx.isStagnant ? 0.08 : 0.02)) {
      g = MutationOperators.mcClintockTranspose(g, ctx.rng);
    }
    if (ctx.rng() < (ctx.isStagnant ? 0.06 : 0.015)) {
      g = MutationOperators.dobzhanskyInvert(g, ctx.rng);
    }
    return g;
  }

  private static applyDynamicGrowth(genotype: string, ctx: IDemeStepContext): string {
    let g = genotype;
    if (ctx.rng() < ctx.physiology.effectiveDuplicationRate) {
      g = MutationOperators.tandemDuplicate(g, ctx.config.maxGenomeLength, ctx.rng);
    }
    if (ctx.rng() < ctx.config.indelRate) {
      g = MutationOperators.codonIndel({
        genotype: g,
        minGenomeLength: ctx.config.minGenomeLength,
        maxGenomeLength: ctx.config.maxGenomeLength,
        rng: ctx.rng
      });
    }
    return g;
  }

  private static partitionDemes(
    population: readonly GaIndividual[],
    numDemes: number
  ): GaIndividual[][] {
    const demes: GaIndividual[][] = Array.from({ length: numDemes }, () => []);
    for (let i = 0; i < population.length; i++) {
      demes[i % numDemes].push(population[i]);
    }
    return demes;
  }

  private static applyRingMigration(
    demes: GaIndividual[][],
    moduleRegistry?: IModuleSlotLookup | null
  ): void {
    const elites = demes.map(d => (d.length > 0 ? d[0] : null));
    for (let d = 0; d < demes.length; d++) {
      const migrant = elites[d];
      const dest = demes[(d + 1) % demes.length];
      if (migrant && dest.length > 1) {
        dest[dest.length - 1] = migrant.clone(moduleRegistry);
      }
    }
  }

  private static interleaveDemes(demes: readonly GaIndividual[][], targetLen: number): GaIndividual[] {
    const result: GaIndividual[] = [];
    const maxLen = Math.max(...demes.map(d => d.length), 0);
    for (let row = 0; row < maxLen && result.length < targetLen; row++) {
      for (let d = 0; d < demes.length && result.length < targetLen; d++) {
        if (row < demes[d].length) result.push(demes[d][row]);
      }
    }
    return result;
  }
}
