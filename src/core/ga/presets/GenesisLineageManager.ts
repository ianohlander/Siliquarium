/**
 * BooleanGA-Synced Track 1: 12-Epoch Genesis Lineage Manager.
 * Implements UNBROKEN, GRANTED, COLD_SOUP, and CUSTOM execution modes,
 * Susumu Ohno tandem duplication (G + G), Walter Gilbert chimeric fusion (G1 + G2),
 * and strict epistemic victory gating (exactMatchRatio === 1.0).
 */

import { GaAstNode } from '../ast/GaAstNode.js';

export type LineageMode = 'UNBROKEN' | 'GRANTED' | 'COLD_SOUP' | 'CUSTOM';

export interface IEpochDefinition {
  readonly epoch: number;
  readonly presetKey: string;
  readonly genomeBits: number;
  readonly lineageType: 'DE_NOVO' | 'OHNO_DUPLICATION' | 'GILBERT_FUSION' | 'CAPSTONE';
  readonly parentEpochs: readonly number[];
}

export interface IEvolvedFossilRecord {
  readonly epoch: number;
  readonly presetKey: string;
  readonly genotype: string;
  readonly exactMatchRatio: number;
  readonly evolvedAtGen: number;
  readonly asts: readonly (GaAstNode | null)[];
}

export const GENESIS_EPOCHS: readonly IEpochDefinition[] = Object.freeze([
  { epoch: 1, presetKey: 'XOR', genomeBits: 128, lineageType: 'DE_NOVO', parentEpochs: [] },
  { epoch: 2, presetKey: 'HALF_ADDER', genomeBits: 256, lineageType: 'OHNO_DUPLICATION', parentEpochs: [1] },
  { epoch: 3, presetKey: 'FULL_ADDER', genomeBits: 512, lineageType: 'OHNO_DUPLICATION', parentEpochs: [2] },
  { epoch: 4, presetKey: 'MUX_2TO1', genomeBits: 384, lineageType: 'DE_NOVO', parentEpochs: [] },
  { epoch: 5, presetKey: 'ALU_1BIT', genomeBits: 768, lineageType: 'GILBERT_FUSION', parentEpochs: [3, 4] },
  { epoch: 6, presetKey: 'CLOCK_OSCILLATOR', genomeBits: 384, lineageType: 'DE_NOVO', parentEpochs: [] },
  { epoch: 7, presetKey: 'D_LATCH', genomeBits: 384, lineageType: 'DE_NOVO', parentEpochs: [] },
  { epoch: 8, presetKey: 'REGISTER_1BIT', genomeBits: 512, lineageType: 'OHNO_DUPLICATION', parentEpochs: [7] },
  { epoch: 9, presetKey: 'RAM_ADDRESS_DECODER', genomeBits: 512, lineageType: 'DE_NOVO', parentEpochs: [] },
  { epoch: 10, presetKey: 'JUMP_LOGIC', genomeBits: 512, lineageType: 'DE_NOVO', parentEpochs: [] },
  { epoch: 11, presetKey: 'PROGRAM_COUNTER', genomeBits: 512, lineageType: 'DE_NOVO', parentEpochs: [] },
  { epoch: 12, presetKey: 'HACK_ALU', genomeBits: 768, lineageType: 'CAPSTONE', parentEpochs: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] }
]);

export class GenesisLineageManager {
  private readonly fossils = new Map<number, IEvolvedFossilRecord>();
  private readonly grantedSeeds = new Map<number, string>();
  private mode: LineageMode;

  constructor(mode: LineageMode = 'UNBROKEN') {
    this.mode = mode;
  }

  public getMode(): LineageMode { return this.mode; }
  public setMode(mode: LineageMode): void { this.mode = mode; }

  public registerGrantedSeed(epoch: number, genotype: string): void {
    this.grantedSeeds.set(epoch, genotype);
  }

  public getEpochDefinition(epoch: number): IEpochDefinition | null {
    return GENESIS_EPOCHS.find(e => e.epoch === epoch) ?? null;
  }

  public getFossil(epoch: number): IEvolvedFossilRecord | null {
    return this.fossils.get(epoch) ?? null;
  }

  public onEpochVictory(record: IEvolvedFossilRecord): boolean {
    if (record.exactMatchRatio < 1.0) {
      return false;
    }
    this.fossils.set(record.epoch, record);
    return true;
  }

  public resolveSeedsForEpoch(epoch: number, customSeeds: readonly string[] = []): readonly string[] {
    if (this.mode === 'COLD_SOUP') return [];
    if (this.mode === 'CUSTOM') return customSeeds;
    const def = this.getEpochDefinition(epoch);
    if (!def) return [];
    if (def.lineageType === 'OHNO_DUPLICATION') return this.resolveOhnoSeeds(epoch, def);
    if (def.lineageType === 'GILBERT_FUSION') return this.resolveGilbertSeeds(def);
    return [];
  }

  private resolveOhnoSeeds(epoch: number, def: IEpochDefinition): readonly string[] {
    if (this.mode === 'GRANTED' && epoch === 8) {
      const dLatch = this.resolveParentGenotype(7);
      const mux = this.resolveParentGenotype(4);
      return dLatch && mux ? [dLatch + mux] : [];
    }
    const parent = this.resolveParentGenotype(def.parentEpochs[0]);
    return parent ? [parent + parent] : [];
  }

  private resolveGilbertSeeds(def: IEpochDefinition): readonly string[] {
    const g1 = this.resolveParentGenotype(def.parentEpochs[0]);
    const g2 = this.resolveParentGenotype(def.parentEpochs[1]);
    return g1 && g2 ? [g1 + g2] : [];
  }

  private resolveParentGenotype(epoch: number): string | null {
    if (this.mode === 'UNBROKEN') {
      return this.fossils.get(epoch)?.genotype ?? null;
    }
    if (this.mode === 'GRANTED') {
      return this.grantedSeeds.get(epoch) ?? this.fossils.get(epoch)?.genotype ?? null;
    }
    return null;
  }
}
