/**
 * BooleanGA-Synced Codon Translator & DNA Triplet Bijection.
 * Supports Phase II Promoter Slot interception (MOD0..MOD3) via IModuleSlotLookup.
 */

import { GaCodonTable, GaCodonTokenType } from './GaCodonTable.js';

export interface ICallableSlotInfo {
  readonly id: string;
  readonly name: string;
  readonly outputName: string;
  readonly arity: number;
}

export interface IModuleSlotLookup {
  getSlot(slotIndex: number): ICallableSlotInfo | null;
}

export interface IGaToken {
  readonly type: GaCodonTokenType;
  readonly value: string;
  readonly codon: string;
  readonly index: number;
  readonly slotIndex?: number;
  readonly moduleId?: string;
  readonly moduleName?: string;
  readonly outputName?: string;
  readonly arity?: number;
}

const BIT_TO_BASE: Readonly<Record<string, string>> = Object.freeze({
  '00': 'A',
  '01': 'C',
  '10': 'G',
  '11': 'T'
});

const BASE_TO_BIT: Readonly<Record<string, string>> = Object.freeze({
  A: '00',
  C: '01',
  G: '10',
  T: '11',
  U: '11'
});

export class GaCodonTranslator {
  public static readonly MOD_SLOT_CODONS: Readonly<Record<string, number>> = Object.freeze({
    '111010': 0,
    '111011': 1,
    '111100': 2,
    '111101': 3
  });

  public static bitsToDna(bitstring: string): string {
    const clean = bitstring.replace(/[^01]/g, '');
    const rem = clean.length % 6;
    const padded = rem === 0 ? clean : clean + '1'.repeat(6 - rem);
    let dna = '';
    for (let i = 0; i < padded.length; i += 2) {
      dna += BIT_TO_BASE[padded.slice(i, i + 2)] ?? 'T';
    }
    return dna;
  }

  public static dnaToBits(dna: string): string {
    const upper = dna.toUpperCase();
    let bits = '';
    for (let i = 0; i < upper.length; i++) {
      const pair = BASE_TO_BIT[upper[i]];
      if (pair !== undefined) bits += pair;
    }
    const rem = bits.length % 6;
    return rem === 0 ? bits : bits + '1'.repeat(6 - rem);
  }

  public static translateCodon(
    codon: string,
    index: number,
    moduleRegistry?: IModuleSlotLookup | null
  ): IGaToken {
    const slotIdx = GaCodonTranslator.MOD_SLOT_CODONS[codon];
    if (slotIdx !== undefined && moduleRegistry) {
      const mod = moduleRegistry.getSlot(slotIdx);
      if (mod) {
        return {
          type: 'MOD',
          value: mod.id,
          slotIndex: slotIdx,
          moduleId: mod.id,
          moduleName: mod.name,
          outputName: mod.outputName,
          arity: mod.arity,
          codon,
          index
        };
      }
    }
    const entry = GaCodonTable.getEntryByBits(codon);
    return {
      type: entry.type,
      value: entry.value,
      codon,
      index
    };
  }

  public static translateBitstring(
    bitstring: string,
    moduleRegistry?: IModuleSlotLookup | null
  ): readonly IGaToken[] {
    const tokens: IGaToken[] = [];
    const codonCount = Math.floor(bitstring.length / 6);
    for (let i = 0; i < codonCount; i++) {
      const codon = bitstring.slice(i * 6, (i + 1) * 6);
      tokens.push(GaCodonTranslator.translateCodon(codon, i, moduleRegistry));
    }
    return tokens;
  }
}
