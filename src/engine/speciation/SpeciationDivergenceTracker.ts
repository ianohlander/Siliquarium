/**
 * Siliquarium Quantitative Speciation & Divergence Tracker.
 * Computes intra-basin vs. inter-basin genetic Hamming distances,
 * Wright's Fixation Index (F_ST), clade Jaccard overlap, and speciation stage.
 */

import { PoreState } from '../../core/domain/Pore.js';
import { TaxonomyNomenclature } from '../../core/paleontology/TaxonomyNomenclature.js';
import { SimulationWorld } from '../SimulationWorld.js';

export type SpeciationStage =
  | 'PANMICTIC'
  | 'ECOTYPE_DIVERGENCE'
  | 'PARAPATRIC_SPECIATION'
  | 'ALLOPATRIC_SPECIATION';

export interface ISpeciationDivergenceSnapshot {
  readonly alphaPopulation: number;
  readonly betaPopulation: number;
  readonly withinAlphaHamming: number;
  readonly withinBetaHamming: number;
  readonly betweenBasinHamming: number;
  readonly fstIndex: number;
  readonly cladeJaccardOverlap: number;
  readonly stage: SpeciationStage;
}

export class SpeciationDivergenceTracker {
  public static measure(alpha: SimulationWorld, beta: SimulationWorld): ISpeciationDivergenceSnapshot {
    const genomesA = SpeciationDivergenceTracker.sampleGenomes(alpha, 40);
    const genomesB = SpeciationDivergenceTracker.sampleGenomes(beta, 40);

    const withinA = SpeciationDivergenceTracker.meanIntraHamming(genomesA);
    const withinB = SpeciationDivergenceTracker.meanIntraHamming(genomesB);
    const between = SpeciationDivergenceTracker.meanInterHamming(genomesA, genomesB);
    const avgWithin = (withinA + withinB) * 0.5;
    const fstIndex = between > 1e-6 ? Math.max(0, Math.min(1, (between - avgWithin) / between)) : 0;

    const cladesA = SpeciationDivergenceTracker.collectTaxaSet(alpha);
    const cladesB = SpeciationDivergenceTracker.collectTaxaSet(beta);
    const cladeJaccardOverlap = SpeciationDivergenceTracker.computeJaccard(cladesA, cladesB);

    return {
      alphaPopulation: genomesA.length,
      betaPopulation: genomesB.length,
      withinAlphaHamming: withinA,
      withinBetaHamming: withinB,
      betweenBasinHamming: between,
      fstIndex,
      cladeJaccardOverlap,
      stage: SpeciationDivergenceTracker.classifyStage(fstIndex)
    };
  }

  public static normalizedHamming(a: string, b: string): number {
    const maxLen = Math.max(a.length, b.length, 1);
    const minLen = Math.min(a.length, b.length);
    let diffs = Math.abs(a.length - b.length);
    for (let i = 0; i < minLen; i++) {
      if (a[i] !== b[i]) diffs++;
    }
    return diffs / maxLen;
  }

  private static sampleGenomes(world: SimulationWorld, maxSample: number): string[] {
    const all: string[] = [];
    for (const p of world.getAllPores()) {
      if (p.getState() === PoreState.OCCUPIED && p.getResident()) {
        all.push(p.getResident()!.getSafe().getTape());
      }
    }
    if (all.length <= maxSample) return all;
    const out: string[] = [];
    const stride = all.length / maxSample;
    for (let i = 0; i < maxSample; i++) {
      out.push(all[Math.min(all.length - 1, Math.floor(i * stride))]);
    }
    return out;
  }

  private static meanIntraHamming(genomes: readonly string[]): number {
    if (genomes.length < 2) return 0;
    let sum = 0;
    let pairs = 0;
    for (let i = 0; i < genomes.length; i++) {
      for (let j = i + 1; j < genomes.length; j++) {
        sum += SpeciationDivergenceTracker.normalizedHamming(genomes[i], genomes[j]);
        pairs++;
      }
    }
    return pairs > 0 ? sum / pairs : 0;
  }

  private static meanInterHamming(a: readonly string[], b: readonly string[]): number {
    if (a.length === 0 || b.length === 0) return 0;
    let sum = 0;
    for (const ga of a) {
      for (const gb of b) {
        sum += SpeciationDivergenceTracker.normalizedHamming(ga, gb);
      }
    }
    return sum / (a.length * b.length);
  }

  private static collectTaxaSet(world: SimulationWorld): Set<string> {
    const taxa = new Set<string>();
    for (const p of world.getAllPores()) {
      const cell = p.getResident();
      if (!cell) continue;
      const taxon = TaxonomyNomenclature.classify(
        cell.getSafe().getTape(),
        cell.getWorkshop().getBuiltGates().map(g => g.type),
        cell.getGeneration()
      );
      taxa.add(taxon.binomialName);
    }
    return taxa;
  }

  private static computeJaccard(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
    if (a.size === 0 && b.size === 0) return 1.0;
    let inter = 0;
    for (const item of a) if (b.has(item)) inter++;
    const union = a.size + b.size - inter;
    return union > 0 ? inter / union : 0;
  }

  private static classifyStage(fst: number): SpeciationStage {
    if (fst >= 0.30) return 'ALLOPATRIC_SPECIATION';
    if (fst >= 0.15) return 'PARAPATRIC_SPECIATION';
    if (fst >= 0.05) return 'ECOTYPE_DIVERGENCE';
    return 'PANMICTIC';
  }
}
