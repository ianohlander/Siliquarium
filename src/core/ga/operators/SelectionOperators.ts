/**
 * BooleanGA-Synced Selection Operators:
 * - Endogenous Minterm Negative Frequency-Dependent Selection (NFDS)
 * - Tournament Selection (k=3) with Waddington Canalization & Wagner Neutral Drift
 * - Boltzmann Soft Selection (Gibbs / Wright-Fisher, T in [0.03, 0.30])
 * - Genotype-Diverse Elitism
 */

import { GaIndividual } from '../engine/GaIndividual.js';
import { GaRngFn } from './GaPrng.js';

export type NicheMode = 'output0' | 'output1' | 'novelty' | null;

export interface IMintermFrequencyTable {
  readonly frequencies: readonly (readonly number[])[];
  readonly totalMinterms: number;
}

export interface ITournamentOptions {
  readonly population: readonly GaIndividual[];
  readonly k?: number;
  readonly rng: GaRngFn;
  readonly nicheMode?: NicheMode;
  readonly mintermFreqs?: IMintermFrequencyTable | null;
}

export interface IBoltzmannOptions {
  readonly population: readonly GaIndividual[];
  readonly temperature: number;
  readonly rng: GaRngFn;
  readonly nicheMode?: NicheMode;
  readonly mintermFreqs?: IMintermFrequencyTable | null;
}

export class SelectionOperators {
  public static computeMintermFrequencies(
    population: readonly GaIndividual[],
    totalMinterms: number = 32
  ): IMintermFrequencyTable {
    const cappedMinterms = Math.min(32, Math.max(1, totalMinterms));
    if (population.length === 0) {
      return { frequencies: [], totalMinterms: cappedMinterms };
    }
    const numOutputs = Math.max(1, population[0].getMatchMasks().length);
    const counts: number[][] = Array.from({ length: numOutputs }, () => new Array<number>(cappedMinterms).fill(0));
    const sampleSize = Math.min(100, population.length);
    const stride = population.length / sampleSize;

    for (let s = 0; s < sampleSize; s++) {
      const ind = population[Math.min(population.length - 1, Math.floor(s * stride))];
      const masks = ind.getMatchMasks();
      for (let o = 0; o < numOutputs && o < masks.length; o++) {
        const mask = masks[o];
        for (let b = 0; b < cappedMinterms; b++) {
          if ((mask >>> b) & 1) counts[o][b]++;
        }
      }
    }

    const frequencies = counts.map(row => row.map(c => c / sampleSize));
    return { frequencies, totalMinterms: cappedMinterms };
  }

  public static computeIndividualScore(opts: {
    readonly ind: GaIndividual;
    readonly mintermFreqs?: IMintermFrequencyTable | null;
    readonly nicheMode?: NicheMode;
    readonly population: readonly GaIndividual[];
  }): number {
    const base = SelectionOperators.computeNicheBase(opts.ind, opts.nicheMode ?? null);
    const masks = opts.ind.getMatchMasks();
    if (base >= 0.40 && masks.length > 0 && opts.mintermFreqs && opts.mintermFreqs.frequencies.length > 0) {
      const rarity = SelectionOperators.computeMintermRarity(masks, opts.mintermFreqs);
      const beta = opts.nicheMode === 'novelty' ? 0.25 : 0.18;
      return base + beta * rarity;
    }
    const scalarRarity = SelectionOperators.computeScalarRarity(opts.ind, opts.population);
    const betaScalar = opts.nicheMode === 'novelty' ? 0.18 : 0.08;
    return base + betaScalar * scalarRarity;
  }

  public static tournament(opts: ITournamentOptions): GaIndividual {
    const pop = opts.population;
    const k = opts.k ?? 3;
    const freqs = opts.mintermFreqs ?? SelectionOperators.computeMintermFrequencies(pop);
    const nicheMode = opts.nicheMode ?? null;
    let best = pop[Math.floor(opts.rng() * pop.length)];
    let bestScore = SelectionOperators.computeIndividualScore({ ind: best, mintermFreqs: freqs, nicheMode, population: pop });

    for (let i = 1; i < k; i++) {
      const cand = pop[Math.floor(opts.rng() * pop.length)];
      const candScore = SelectionOperators.computeIndividualScore({ ind: cand, mintermFreqs: freqs, nicheMode, population: pop });
      if (SelectionOperators.candidateBeatsBest({ best, bestScore, cand, candScore, rng: opts.rng })) {
        best = cand;
        bestScore = candScore;
      }
    }
    return best;
  }

  public static boltzmann(opts: IBoltzmannOptions): GaIndividual {
    const pop = opts.population;
    const temp = Math.max(0.03, Math.min(0.30, opts.temperature));
    const freqs = opts.mintermFreqs ?? SelectionOperators.computeMintermFrequencies(pop);
    const { scores, maxScore } = SelectionOperators.computeBoltzmannScores(pop, freqs, opts.nicheMode ?? null);
    return SelectionOperators.sampleRoulette({ pop, scores, maxScore, temp, rng: opts.rng });
  }

  private static computeBoltzmannScores(
    pop: readonly GaIndividual[],
    freqs: IMintermFrequencyTable,
    nicheMode: NicheMode
  ): { readonly scores: Float64Array; readonly maxScore: number } {
    const scores = new Float64Array(pop.length);
    let maxScore = -Infinity;
    for (let i = 0; i < pop.length; i++) {
      const ind = pop[i];
      const base = SelectionOperators.computeIndividualScore({ ind, mintermFreqs: freqs, nicheMode, population: pop });
      const can = ind.getCanalizedOutputs();
      const s = base + (can > 0 ? 0.04 * can : 0);
      scores[i] = s;
      if (s > maxScore) maxScore = s;
    }
    return { scores, maxScore };
  }

  private static sampleRoulette(ctx: {
    readonly pop: readonly GaIndividual[];
    readonly scores: Float64Array;
    readonly maxScore: number;
    readonly temp: number;
    readonly rng: GaRngFn;
  }): GaIndividual {
    const { pop, scores, maxScore, temp, rng } = ctx;
    let totalWeight = 0;
    const weights = new Float64Array(pop.length);
    for (let i = 0; i < pop.length; i++) {
      const w = Math.exp((scores[i] - maxScore) / temp);
      weights[i] = w;
      totalWeight += w;
    }
    let r = rng() * totalWeight;
    for (let i = 0; i < pop.length; i++) {
      r -= weights[i];
      if (r <= 0) return pop[i];
    }
    return pop[pop.length - 1];
  }

  public static extractElites(opts: {
    readonly population: readonly GaIndividual[];
    readonly eliteCount: number;
    readonly nicheMode?: NicheMode;
    readonly mintermFreqs?: IMintermFrequencyTable | null;
  }): GaIndividual[] {
    const pop = opts.population;
    const freqs = opts.mintermFreqs ?? SelectionOperators.computeMintermFrequencies(pop);
    const nicheMode = opts.nicheMode ?? null;
    const scored = pop.map(ind => ({
      ind,
      can: ind.getCanalizedOutputs(),
      score: SelectionOperators.computeIndividualScore({ ind, mintermFreqs: freqs, nicheMode, population: pop })
    }));
    scored.sort((a, b) => (b.can !== a.can ? b.can - a.can : b.score - a.score));
    const elites: GaIndividual[] = [];
    const seen = new Set<string>();
    const skipped: GaIndividual[] = [];
    for (const item of scored) {
      if (elites.length >= opts.eliteCount) break;
      const g = item.ind.getGenotype();
      if (!seen.has(g)) { seen.add(g); elites.push(item.ind); }
      else skipped.push(item.ind);
    }
    for (const ind of skipped) {
      if (elites.length >= opts.eliteCount) break;
      elites.push(ind);
    }
    return elites;
  }

  private static computeNicheBase(ind: GaIndividual, nicheMode: NicheMode): number {
    const scores = ind.getOutputScores();
    if (nicheMode === 'output0' && scores.length >= 2) {
      return ind.getFitness() + 0.15 * scores[0];
    }
    if (nicheMode === 'output1' && scores.length >= 2) {
      return ind.getFitness() + 0.15 * scores[1];
    }
    return ind.getFitness();
  }

  private static computeMintermRarity(
    masks: readonly number[],
    table: IMintermFrequencyTable
  ): number {
    let maxRarity = 0;
    let rareNichesCount = 0;
    const limit = Math.min(masks.length, table.frequencies.length);
    for (let o = 0; o < limit; o++) {
      const rowStats = SelectionOperators.accumulateOutputRarity(masks[o], table.frequencies[o], table.totalMinterms);
      if (rowStats.maxRarity > maxRarity) maxRarity = rowStats.maxRarity;
      rareNichesCount += rowStats.rareNiches;
    }
    return Math.min(1.0, Math.max(maxRarity, rareNichesCount));
  }

  private static accumulateOutputRarity(
    mask: number,
    freqRow: readonly number[],
    totalMinterms: number
  ): { readonly maxRarity: number; readonly rareNiches: number } {
    let maxRarity = 0;
    let rareNiches = 0;
    for (let b = 0; b < totalMinterms; b++) {
      if (((mask >>> b) & 1) === 0) continue;
      const r = 1.0 - (freqRow[b] ?? 0);
      if (r > maxRarity) maxRarity = r;
      if (r > 0.5) rareNiches += (r - 0.5) * 2.0;
    }
    return { maxRarity, rareNiches };
  }

  private static computeScalarRarity(
    ind: GaIndividual,
    population: readonly GaIndividual[]
  ): number {
    if (population.length === 0) return 0;
    const sampleSize = Math.min(100, population.length);
    const stride = population.length / sampleSize;
    const target = ind.getEvaluatedTruthTable();
    let matches = 0;
    for (let s = 0; s < sampleSize; s++) {
      const other = population[Math.min(population.length - 1, Math.floor(s * stride))];
      if (other.getEvaluatedTruthTable() === target) matches++;
    }
    return 1.0 - matches / sampleSize;
  }

  private static candidateBeatsBest(ctx: {
    readonly best: GaIndividual;
    readonly bestScore: number;
    readonly cand: GaIndividual;
    readonly candScore: number;
    readonly rng: GaRngFn;
  }): boolean {
    const bestCan = ctx.best.getCanalizedOutputs();
    const candCan = ctx.cand.getCanalizedOutputs();
    if (candCan > bestCan) return true;
    if (candCan < bestCan) {
      return SelectionOperators.checkComplementationUpset(ctx);
    }
    const diff = ctx.candScore - ctx.bestScore;
    if (diff > 0.005) return true;
    if (candCan > 0) {
      if (Math.abs(diff) <= 1e-6 && ctx.cand.getGenotype() !== ctx.best.getGenotype()) {
        return ctx.rng() < 0.65;
      }
      if (ctx.cand.getEvaluatedTruthTable() !== ctx.best.getEvaluatedTruthTable()) {
        return ctx.rng() < 0.50;
      }
      return diff >= -0.08 && ctx.rng() < 0.25;
    }
    if (diff >= -0.005) {
      if (diff > 1e-6) return true;
      const novel = ctx.cand.getEvaluatedTruthTable() !== ctx.best.getEvaluatedTruthTable() ||
        ctx.cand.getGenotype() !== ctx.best.getGenotype();
      return novel ? ctx.rng() < 0.50 : ctx.rng() < 0.08;
    }
    return diff >= -0.125 && ctx.rng() < 0.10;
  }

  private static checkComplementationUpset(ctx: {
    readonly best: GaIndividual;
    readonly bestScore: number;
    readonly cand: GaIndividual;
    readonly candScore: number;
    readonly rng: GaRngFn;
  }): boolean {
    const candRow = ctx.cand.getRawRowMatchRatio();
    const bestRow = ctx.best.getRawRowMatchRatio();
    const cScores = ctx.cand.getOutputScores();
    const bScores = ctx.best.getOutputScores();
    let beatsAnyOutput = false;
    for (let i = 0; i < cScores.length && i < bScores.length; i++) {
      if (cScores[i] > bScores[i]) {
        beatsAnyOutput = true;
        break;
      }
    }
    const isComplementation = candRow >= bestRow - 0.07 || beatsAnyOutput;
    if (!isComplementation) return false;
    return ctx.candScore > ctx.bestScore || ctx.rng() < 0.40;
  }
}
