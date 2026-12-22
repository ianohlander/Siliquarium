/**
 * BooleanGA-Synced Chromosomal & Point Mutation Operators:
 * - Per-bit point mutation
 * - Tandem gene / transposon duplication (40% 4..8 codons, 60% 1..3 codons)
 * - Codon insertion / deletion (50/50)
 * - McClintock transposition (2..4 codons, 50% cut-and-paste, 50% copy-overwrite)
 * - Dobzhansky chromosomal inversion (2..5 codons in place, codon-frame preserving)
 * - Bacterial conjugation / Horizontal Gene Transfer (HGT, 3..6 codons from elite donor)
 */

import { GaRngFn } from './GaPrng.js';

export class MutationOperators {
  public static pointMutate(genotype: string, rate: number, rng: GaRngFn): string {
    if (rate <= 0) return genotype;
    const chars = genotype.split('');
    for (let i = 0; i < chars.length; i++) {
      if (rng() < rate) {
        chars[i] = chars[i] === '1' ? '0' : '1';
      }
    }
    return chars.join('');
  }

  public static tandemDuplicate(
    genotype: string,
    maxGenomeLength: number,
    rng: GaRngFn
  ): string {
    if (genotype.length + 24 > maxGenomeLength) return genotype;
    const numCodons = Math.floor(genotype.length / 6);
    if (numCodons < 2) return genotype;

    const isTransposon = numCodons >= 4 && rng() < 0.40;
    const rawSpan = isTransposon
      ? 4 + Math.floor(rng() * 5)
      : 1 + Math.floor(rng() * 3);
    const maxInsertable = Math.floor((maxGenomeLength - genotype.length) / 6);
    const span = Math.min(rawSpan, numCodons, maxInsertable);
    if (span <= 0) return genotype;

    const srcCodon = Math.floor(rng() * (numCodons - span + 1));
    const cassette = genotype.slice(srcCodon * 6, (srcCodon + span) * 6);
    const dstCodon = Math.floor(rng() * (numCodons + 1));
    const dstBit = dstCodon * 6;
    return genotype.slice(0, dstBit) + cassette + genotype.slice(dstBit);
  }

  public static codonIndel(opts: {
    readonly genotype: string;
    readonly minGenomeLength: number;
    readonly maxGenomeLength: number;
    readonly rng: GaRngFn;
  }): string {
    const { genotype, minGenomeLength, maxGenomeLength, rng } = opts;
    const numCodons = Math.floor(genotype.length / 6);
    if (rng() < 0.50) {
      if (genotype.length + 6 > maxGenomeLength) return genotype;
      let randomCodon = '';
      for (let b = 0; b < 6; b++) randomCodon += rng() < 0.5 ? '0' : '1';
      const insBit = Math.floor(rng() * (numCodons + 1)) * 6;
      return genotype.slice(0, insBit) + randomCodon + genotype.slice(insBit);
    }
    if (genotype.length - 6 < minGenomeLength || numCodons <= 1) return genotype;
    const delBit = Math.floor(rng() * numCodons) * 6;
    return genotype.slice(0, delBit) + genotype.slice(delBit + 6);
  }

  public static mcClintockTranspose(genotype: string, rng: GaRngFn): string {
    const numCodons = Math.floor(genotype.length / 6);
    if (numCodons < 4) return genotype;
    const span = Math.min(2 + Math.floor(rng() * 3), numCodons - 1);
    const maxStart = numCodons - span;
    const srcCodon = Math.floor(rng() * (maxStart + 1));
    let dstCodon = Math.floor(rng() * (maxStart + 1));
    if (dstCodon === srcCodon) dstCodon = (srcCodon + 1) % (maxStart + 1);

    const cassette = genotype.slice(srcCodon * 6, (srcCodon + span) * 6);
    if (rng() < 0.50) {
      // Cut-and-paste
      const removed = genotype.slice(0, srcCodon * 6) + genotype.slice((srcCodon + span) * 6);
      const remCodons = Math.floor(removed.length / 6);
      const insBit = Math.min(dstCodon, remCodons) * 6;
      return removed.slice(0, insBit) + cassette + removed.slice(insBit);
    }
    // Copy-overwrite
    const dstBit = dstCodon * 6;
    return genotype.slice(0, dstBit) + cassette + genotype.slice(dstBit + span * 6);
  }

  public static dobzhanskyInvert(genotype: string, rng: GaRngFn): string {
    const numCodons = Math.floor(genotype.length / 6);
    if (numCodons < 3) return genotype;
    const span = Math.min(2 + Math.floor(rng() * 4), numCodons);
    const startCodon = Math.floor(rng() * (numCodons - span + 1));
    const codons: string[] = [];
    for (let i = 0; i < span; i++) {
      const idx = (startCodon + i) * 6;
      codons.push(genotype.slice(idx, idx + 6));
    }
    codons.reverse();
    const startBit = startCodon * 6;
    return genotype.slice(0, startBit) + codons.join('') + genotype.slice(startBit + span * 6);
  }

  public static conjugateHgt(recipient: string, donor: string, rng: GaRngFn): string {
    const recCodons = Math.floor(recipient.length / 6);
    const donCodons = Math.floor(donor.length / 6);
    const maxSpan = Math.min(recCodons, donCodons);
    if (maxSpan < 3) return recipient;
    const span = Math.min(3 + Math.floor(rng() * 4), maxSpan);
    const srcCodon = Math.floor(rng() * (donCodons - span + 1));
    const dstCodon = Math.floor(rng() * (recCodons - span + 1));
    const cassette = donor.slice(srcCodon * 6, (srcCodon + span) * 6);
    const dstBit = dstCodon * 6;
    return recipient.slice(0, dstBit) + cassette + recipient.slice(dstBit + span * 6);
  }
}
