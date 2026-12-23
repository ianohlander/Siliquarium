/**
 * Siliquarium Open-Ended Chromosomal Recombinator.
 * Applies BooleanGA's full codon-aligned recombination and chromosomal rearrangement suite
 * directly to GenomeSafe instances completely blind to environmental telemetry (I_+ = 0).
 */

import { GenomeSafe } from '../../domain/GenomeSafe.js';
import { IPrng } from '../../prng/SeedablePrng.js';
import { CrossoverOperators } from '../operators/CrossoverOperators.js';
import { MutationOperators } from '../operators/MutationOperators.js';

export interface IOpenEndedRecombConfig {
  readonly mutationRate?: number;
  readonly duplicationRate?: number;
  readonly indelRate?: number;
  readonly transpositionRate?: number;
  readonly inversionRate?: number;
  readonly unequalCrossoverProb?: number;
}

export class OpenEndedRecombinator {
  public static recombineBlind(
    parentA: GenomeSafe,
    parentB: GenomeSafe,
    prng: IPrng,
    config: IOpenEndedRecombConfig = {}
  ): GenomeSafe {
    const rng = () => prng.nextFloat();
    const minLen = GenomeSafe.MIN_BITS;
    const maxLen = GenomeSafe.SAFETY_MAX_BITS;
    const gA = parentA.getTape();
    const gB = parentB.getTape();

    const pair = OpenEndedRecombinator.selectCrossover(gA, gB, {
      minLen, maxLen, unequalProb: config.unequalCrossoverProb ?? 0.30, rng
    });
    const childBits = OpenEndedRecombinator.applyBlindChromosomalOps(pair.childA, config, rng);
    return new GenomeSafe(childBits);
  }

  public static conjugateHorizontalTransfer(
    recipient: GenomeSafe,
    donor: GenomeSafe,
    prng: IPrng
  ): GenomeSafe {
    const transferred = MutationOperators.conjugateHgt(
      recipient.getTape(),
      donor.getTape(),
      () => prng.nextFloat()
    );
    return new GenomeSafe(transferred);
  }

  private static selectCrossover(
    gA: string,
    gB: string,
    opts: { readonly minLen: number; readonly maxLen: number; readonly unequalProb: number; readonly rng: () => number }
  ): { readonly childA: string; readonly childB: string } {
    if (opts.rng() < opts.unequalProb) {
      return CrossoverOperators.unequal({
        parentA: gA, parentB: gB, minGenomeLength: opts.minLen, maxGenomeLength: opts.maxLen, rng: opts.rng
      });
    }
    if (opts.rng() < 0.50) {
      return CrossoverOperators.twoPoint(gA, gB, opts.rng);
    }
    return CrossoverOperators.singlePoint(gA, gB, opts.rng);
  }

  private static applyBlindChromosomalOps(
    bits: string,
    config: IOpenEndedRecombConfig,
    rng: () => number
  ): string {
    let g = MutationOperators.pointMutate(bits, config.mutationRate ?? 0.005, rng);
    if (rng() < (config.duplicationRate ?? 0.05)) {
      g = MutationOperators.tandemDuplicate(g, GenomeSafe.SAFETY_MAX_BITS, rng);
    }
    if (rng() < (config.indelRate ?? 0.01)) {
      g = MutationOperators.codonIndel({
        genotype: g, minGenomeLength: GenomeSafe.MIN_BITS, maxGenomeLength: GenomeSafe.SAFETY_MAX_BITS, rng
      });
    }
    if (rng() < (config.transpositionRate ?? 0.02)) {
      g = MutationOperators.mcClintockTranspose(g, rng);
    }
    if (rng() < (config.inversionRate ?? 0.015)) {
      g = MutationOperators.dobzhanskyInvert(g, rng);
    }
    return g;
  }
}
